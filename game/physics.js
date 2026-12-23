/* Pure game logic for "Land the drone". No DOM.
   Loads as a classic script in the browser and through require() in Node. */
var DronePhysics = (function () {
  'use strict';

  // All tuning values live here. Units are logical world pixels and seconds.
  var TUNING = {
    dt: 1 / 120,            // fixed physics step
    gravity: 130,           // px/s^2, pulls down
    thrust: 300,            // px/s^2, along the drone's up direction
    maxTilt: 25,            // degrees, full steering
    tiltRate: 6,            // 1/s, how fast the drone tilts and levels itself
    windMax: 35,            // px/s^2, sideways
    drag: 0.35,             // 1/s, light air drag
    landMaxVy: 70,          // px/s, vertical speed limit at touchdown
    landMaxVx: 45,          // px/s, horizontal speed limit at touchdown
    landMaxTilt: 12,        // degrees, tilt limit at touchdown

    // Placeholder autopilot for the ghost, one set per start side.
    ghost: {
      left:  { cruise: 38, slope: 0.5, kp: 0.6, kd: 1.4, maxAx: 45 },
      right: { cruise: 38, slope: 0.5, kp: 0.6, kd: 1.4, maxAx: 45 }
    }
  };

  var WORLD = {
    width: 480,
    height: 560,
    groundY: 520,
    padX: 240,
    padTopY: 506,
    padHalf: 58,
    legs: 12,               // distance from drone center to the bottom of its legs
    minX: 30,
    maxX: 450,
    minY: 62,               // ceiling, leaves room for the cockpit window
    startY: 90,
    startLeftX: 70,
    startRightX: 410
  };

  var RAD = Math.PI / 180;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Fixed function of round time, so every round has the same wind.
  function wind(t) {
    return TUNING.windMax * (0.65 * Math.sin(t * 0.55 + 0.8) + 0.35 * Math.sin(t * 0.23 + 2.4));
  }

  function createState(side) {
    return {
      x: side === 'right' ? WORLD.startRightX : WORLD.startLeftX,
      y: WORLD.startY,
      vx: 0,
      vy: 0,
      angle: 0,             // radians, positive leans right
      tick: 0,
      thrusting: false,
      result: null          // null, 'land', 'fast', 'tilted' or 'miss'
    };
  }

  // Result of touching down with these values.
  function judge(s) {
    if (Math.abs(s.x - WORLD.padX) > WORLD.padHalf) return 'miss';
    if (s.vy > TUNING.landMaxVy || Math.abs(s.vx) > TUNING.landMaxVx) return 'fast';
    if (Math.abs(s.angle) > TUNING.landMaxTilt * RAD) return 'tilted';
    return 'land';
  }

  function surfaceAt(x) {
    return Math.abs(x - WORLD.padX) <= WORLD.padHalf ? WORLD.padTopY : WORLD.groundY;
  }

  // Advances the state by one fixed step. input: { thrust: bool, steer: -1, 0 or 1 }
  function step(s, input) {
    if (s.result) return s;
    var dt = TUNING.dt;
    var target = clamp(input.steer || 0, -1, 1) * TUNING.maxTilt * RAD;
    s.angle += (target - s.angle) * Math.min(1, TUNING.tiltRate * dt);

    var power = input.thrust ? TUNING.thrust : 0;
    var ax = power * Math.sin(s.angle) + wind(s.tick * dt) - TUNING.drag * s.vx;
    var ay = TUNING.gravity - power * Math.cos(s.angle) - TUNING.drag * s.vy;

    s.vx += ax * dt;
    s.vy += ay * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.tick += 1;
    s.thrusting = !!input.thrust;

    // Side walls and ceiling stop the drone softly.
    if (s.x < WORLD.minX) { s.x = WORLD.minX; if (s.vx < 0) s.vx = 0; }
    if (s.x > WORLD.maxX) { s.x = WORLD.maxX; if (s.vx > 0) s.vx = 0; }
    if (s.y < WORLD.minY) { s.y = WORLD.minY; if (s.vy < 0) s.vy = 0; }

    var surface = surfaceAt(s.x);
    if (s.y + WORLD.legs >= surface) {
      s.result = judge(s);
      s.y = surface - WORLD.legs;
      s.thrusting = false;
    }
    return s;
  }

  // Simple autopilot. It only produces the same controls a player has.
  function autopilot(s, p) {
    var height = WORLD.padTopY - (s.y + WORLD.legs);
    var dx = WORLD.padX - s.x;
    var lined = Math.abs(dx) < 40 && Math.abs(s.vx) < 30;

    var targetVy = Math.min(p.cruise, 12 + height * p.slope);
    if (!lined && height < 120) targetVy = height < 90 ? -25 : 0;

    var wantAx = clamp(p.kp * dx - p.kd * s.vx, -p.maxAx, p.maxAx) - wind(s.tick * TUNING.dt);
    var maxTilt = TUNING.maxTilt * RAD;
    var wantAngle = clamp(Math.atan(wantAx / TUNING.gravity), -maxTilt, maxTilt);
    if (height < 14) wantAngle = 0;

    var diff = wantAngle - s.angle;
    return {
      thrust: s.vy > targetVy,
      steer: diff > 0.02 ? 1 : diff < -0.02 ? -1 : 0
    };
  }

  // Flies the autopilot and records every step for replay.
  function runGhost(side) {
    var p = TUNING.ghost[side];
    var s = createState(side);
    var states = [Object.assign({}, s)];
    while (!s.result && s.tick < 120 * 60) {
      step(s, autopilot(s, p));
      states.push(Object.assign({}, s));
    }
    return { states: states, result: s.result, ticks: s.tick, time: s.tick * TUNING.dt };
  }

  // Recorded controls are [steps, code] pairs. code is (steer + 1) * 2, plus 1 for thrust.
  function packInput(list, input) {
    var code = (input.steer + 1) * 2 + (input.thrust ? 1 : 0);
    var last = list[list.length - 1];
    if (last && last[1] === code) last[0] += 1;
    else list.push([1, code]);
  }

  // Flies recorded controls again. Returns null if they no longer end in a landing.
  function replay(side, list) {
    var s = createState(side);
    var states = [Object.assign({}, s)];
    list.forEach(function (part) {
      var input = { thrust: part[1] % 2 === 1, steer: Math.floor(part[1] / 2) - 1 };
      for (var i = 0; i < part[0] && !s.result; i++) {
        step(s, input);
        states.push(Object.assign({}, s));
      }
    });
    if (s.result !== 'land') return null;
    return { states: states, result: s.result, ticks: s.tick, time: s.tick * TUNING.dt };
  }

  // Zaid's run for this side, or the autopilot when there is none.
  function ghostFor(side, runs) {
    return (runs && runs[side] && replay(side, runs[side])) || runGhost(side);
  }

  return {
    TUNING: TUNING,
    WORLD: WORLD,
    wind: wind,
    createState: createState,
    judge: judge,
    step: step,
    autopilot: autopilot,
    runGhost: runGhost,
    packInput: packInput,
    replay: replay,
    ghostFor: ghostFor
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = DronePhysics;
