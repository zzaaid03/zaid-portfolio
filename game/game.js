/* Input, drawing and game states. arcade.js loads this and calls ArcadeGame.start. */
var ArcadeGame = (function () {
  'use strict';

  var P = DronePhysics;
  var W = P.WORLD;
  var DT = P.TUNING.dt;

  var TEXT = {
    en: {
      title: 'Land the drone',
      fast: 'Too fast. Try again?',
      tilted: 'Too tilted. Try again?',
      miss: 'You missed the pad. Try again?',
      slower: function (time, diff) { return 'Landed in ' + time + '. Zaid is still ' + diff + ' ahead.'; },
      same: 'So close! Same time as Zaid.',
      win: function (time) { return 'You beat me with ' + time + '. Now we have to talk.'; },
      again: 'Play again',
      contact: 'Get in touch',
      seconds: function (time) { return time + 's'; }
    },
    de: {
      title: 'Lande die Drohne',
      fast: 'Zu schnell. Noch mal?',
      tilted: 'Zu schräg. Noch mal?',
      miss: 'Plattform verfehlt. Noch mal?',
      slower: function (time, diff) { return 'Gelandet in ' + time + '. Zaid ist noch ' + diff + ' schneller.'; },
      same: 'Knapp! Gleiche Zeit wie Zaid.',
      win: function (time) { return 'Du hast mich mit ' + time + ' geschlagen. Jetzt müssen wir reden.'; },
      again: 'Noch mal spielen',
      contact: 'Kontakt aufnehmen',
      seconds: function (time) { return time.replace('.', ',') + '\u00a0s'; }
    }
  };

  // The square cut out of the photo, and where the eyes are inside it (0 to 1).
  var CROP = { x: 240, y: 110, size: 370 };
  var EYES = [
    { x: (357 - 240) / 370, y: (290 - 110) / 370 },
    { x: (447 - 240) / 370, y: (278 - 110) / 370 }
  ];

  // Cartoon mouth center, as a spot in the 800 px photo.
  var MOUTH = { x: 408, y: 370 };
  var SHOCK_TIME = 1.2;      // seconds of shock before the crying starts
  var STILL_CLOCK = 2;       // reduced motion: glasses are on and the crying has started
  var INK = '#23140c';
  var MOUTH_RED = '#7a1f24';
  var TONGUE = '#f0697a';
  var TEAR = '#5ab8f0';
  var BIG = { width: 200, height: 170 };  // end screen face canvas

  function byId(id) { return document.getElementById('arcade-' + id); }

  var card = byId('card');
  var canvas = byId('world');
  var ctx = canvas.getContext('2d');
  var faceCanvas = byId('face');
  var faceCtx = faceCanvas.getContext('2d');
  var panel = byId('panel');
  var messageEl = byId('message');
  var button = byId('action');
  var contactLink = byId('contact');
  var timerEl = byId('timer');
  var clockEl = byId('clock');
  var targetEl = byId('target');
  var announceEl = byId('announce');

  var reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  var colors = {};
  var mode = 'ready';        // 'ready' (not started), 'race' or 'end'
  var side = 'left';
  var player = null;
  var ghost = null;
  var outcome = null;        // 'fast', 'tilted', 'miss', 'slower' or 'win'
  var raceTick = 0;          // ghost replay position
  var endClock = 0;          // seconds since the round ended
  var accumulator = 0;
  var lastFrame = null;
  var frameId = null;
  var streaks = [];
  var face = null;           // loaded by arcade.js before the first round
  var onScreen = true;
  var ready = false;

  function words() {
    return TEXT[document.documentElement.lang === 'de' ? 'de' : 'en'];
  }

  // Input

  var keys = {};
  var pointers = new Map();  // pointerId -> 'left' or 'right'

  var KEY_THRUST = ['ArrowUp', 'KeyW'];
  var KEY_LEFT = ['ArrowLeft', 'KeyA'];
  var KEY_RIGHT = ['ArrowRight', 'KeyD'];
  var SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown'];

  function held(list) {
    return list.some(function (code) { return keys[code]; });
  }

  function readInput() {
    var touchLeft = false;
    var touchRight = false;
    pointers.forEach(function (half) {
      if (half === 'left') touchLeft = true;
      else touchRight = true;
    });
    var left = held(KEY_LEFT) || touchLeft;
    var right = held(KEY_RIGHT) || touchRight;
    return {
      thrust: held(KEY_THRUST) || touchLeft || touchRight,
      steer: (right ? 1 : 0) - (left ? 1 : 0)
    };
  }

  function clearInput() {
    keys = {};
    pointers.clear();
  }

  function halfOf(e) {
    var box = canvas.getBoundingClientRect();
    return e.clientX - box.left < box.width / 2 ? 'left' : 'right';
  }

  function release(e) { pointers.delete(e.pointerId); }

  // Touch scrolling is only blocked while a round is running.
  function blockTouch(e) { if (mode === 'race') e.preventDefault(); }

  function bind() {
    // Keys are heard on the card only, so the rest of the page keeps Space and Enter.
    card.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || paused()) return;
      var startKey = e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter';
      if (startKey && mode !== 'race') {
        if (e.target === button || e.target === contactLink) return;  // they handle their own keys
        e.preventDefault();
        if (!e.repeat) startRound();
        return;
      }
      // A steering key still held after landing must not start scrolling the page.
      var stillHeld = e.repeat && keys[e.code];
      keys[e.code] = true;
      if ((mode === 'race' || stillHeld) && SCROLL_KEYS.indexOf(e.code) !== -1) e.preventDefault();
    });
    card.addEventListener('keyup', function (e) { delete keys[e.code]; });
    card.addEventListener('focusout', function (e) {
      if (!card.contains(e.relatedTarget)) clearInput();
    });
    window.addEventListener('blur', clearInput);

    canvas.addEventListener('pointerdown', function (e) {
      if (mode !== 'race' || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      pointers.set(e.pointerId, halfOf(e));
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, halfOf(e));
    });
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('touchstart', blockTouch, { passive: false });
    canvas.addEventListener('touchmove', blockTouch, { passive: false });

    button.addEventListener('click', function () { startRound(); });

    document.addEventListener('visibilitychange', pauseOrResume);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        pauseOrResume();
      }).observe(card);
    }
    new MutationObserver(function () {
      render();
      draw();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    window.addEventListener('resize', function () { draw(); });
    new MutationObserver(function () { readColors(); draw(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    reducedQuery.addEventListener('change', function () { draw(); });
  }

  // States

  function pickSide() {
    return Math.random() < 0.5 ? 'left' : 'right';
  }

  function prepare(nextSide) {
    side = nextSide;
    ghost = P.ghostFor(side, DRONE_RUNS);
    player = P.createState(side);
    raceTick = 0;
    endClock = 0;
    accumulator = 0;
    outcome = null;
  }

  function startRound() {
    if (mode === 'race') return;
    prepare(pickSide());
    var takeFocus = card.contains(document.activeElement) || document.activeElement === document.body;
    mode = 'race';
    clearInput();
    canvas.classList.add('arcade-racing');
    panel.hidden = true;
    timerEl.hidden = false;
    announceEl.textContent = '';
    render();
    if (takeFocus) canvas.focus({ preventScroll: true });
    lastFrame = null;
    draw();
    requestFrame();
  }

  function finishRound() {
    mode = 'end';
    endClock = 0;
    if (player.result === 'land') outcome = player.tick < ghost.ticks ? 'win' : 'slower';
    else outcome = player.result;
    canvas.classList.remove('arcade-racing');
    pointers.clear();
    showEnd();
    if (card.contains(document.activeElement)) button.focus({ preventScroll: true });
  }

  function endMessage() {
    var t = words();
    var time = (player.tick * DT).toFixed(1);
    if (outcome === 'win') return t.win(t.seconds(time));
    if (outcome !== 'slower') return t[outcome];
    var diff = (Number(time) - Number(ghost.time.toFixed(1))).toFixed(1);
    return diff === '0.0' ? t.same : t.slower(t.seconds(time), t.seconds(diff));
  }

  // All game text, so a language switch updates it without touching the round.
  function render() {
    var t = words();
    canvas.setAttribute('aria-label', t.title);
    button.textContent = t.again;
    contactLink.textContent = t.contact;
    if (mode === 'race') {
      clockEl.textContent = t.seconds((player.tick * DT).toFixed(1));
      targetEl.textContent = 'Zaid: ' + t.seconds(ghost.time.toFixed(1));
    }
    if (mode === 'end') messageEl.textContent = endMessage();
  }

  function showEnd() {
    contactLink.hidden = outcome !== 'win';
    panel.hidden = false;
    timerEl.hidden = true;
    render();
    announceEl.textContent = messageEl.textContent;
    sizeCanvas(faceCanvas, faceCtx, BIG.width, BIG.height, 1);
  }

  // Loop

  function paused() {
    return !onScreen || document.hidden;
  }

  function requestFrame() {
    if (frameId === null && !paused()) frameId = requestAnimationFrame(frame);
  }

  function pauseOrResume() {
    lastFrame = null;
    if (paused()) {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      clearInput();
    } else if (mode !== 'ready') {
      requestFrame();
    }
  }

  function frame(now) {
    frameId = null;
    if (paused()) { lastFrame = null; return; }
    var elapsed = lastFrame === null ? 0 : Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    accumulator += elapsed;
    while (accumulator >= DT) {
      accumulator -= DT;
      raceTick += 1;
      if (mode === 'race') {
        P.step(player, readInput());
        if (player.result) finishRound();
      } else {
        endClock += DT;
      }
    }
    if (mode === 'race') clockEl.textContent = words().seconds((player.tick * DT).toFixed(1));
    moveStreaks(elapsed);
    draw();
    if (mode !== 'ready') requestFrame();
  }

  // Sizing and theme

  function readColors() {
    var style = getComputedStyle(document.documentElement);
    ['surface', 'ink', 'muted', 'line', 'accent', 'on-accent'].forEach(function (name) {
      colors[name] = style.getPropertyValue('--' + name).trim();
    });
  }

  function sizeCanvas(el, context, logicalWidth, logicalHeight, fit) {
    var cssWidth = el.clientWidth || logicalWidth * fit;
    var dpr = window.devicePixelRatio || 1;
    var pixelWidth = Math.round(cssWidth * dpr);
    var pixelHeight = Math.round(cssWidth * logicalHeight / logicalWidth * dpr);
    if (el.width !== pixelWidth || el.height !== pixelHeight) {
      el.width = pixelWidth;
      el.height = pixelHeight;
    }
    context.setTransform(pixelWidth / logicalWidth, 0, 0, pixelHeight / logicalHeight, 0, 0);
    context.imageSmoothingQuality = 'high';
  }

  // Drawing

  function moveStreaks(elapsed) {
    if (reducedQuery.matches || mode === 'ready') return;
    var w = P.wind(raceTick * DT);
    streaks.forEach(function (s) {
      s.x = (s.x + w * 4 * s.speed * elapsed + W.width) % W.width;
    });
  }

  // With reduced motion the end screen holds still, so the wind picture freezes.
  function windShown() {
    var frozen = reducedQuery.matches && mode === 'end';
    return P.wind((frozen ? player.tick : raceTick) * DT);
  }

  function drawStreaks(c) {
    var w = windShown();
    var length = w * 1.1;
    c.save();
    c.strokeStyle = colors.muted;
    c.globalAlpha = 0.4;
    c.lineWidth = 2;
    c.lineCap = 'round';
    streaks.forEach(function (s) {
      // A small arrow head keeps the direction readable in a still picture.
      var head = w < 0 ? -1 : 1;
      var tip = s.x + length / 2;
      c.beginPath();
      c.moveTo(s.x - length / 2, s.y);
      c.lineTo(tip, s.y);
      if (Math.abs(length) > 8) {
        c.moveTo(tip - head * 4, s.y - 3);
        c.lineTo(tip, s.y);
        c.lineTo(tip - head * 4, s.y + 3);
      }
      c.stroke();
    });
    c.restore();
  }

  function drawMarker(c) {
    var size = 48;
    var x = W.padX - size / 2;
    var y = W.padTopY - size - 4;
    var cell = size / 6;
    c.fillStyle = colors.muted;
    c.fillRect(W.padX - 2, y + size, 4, 4);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 3, y - 3, size + 6, size + 6);
    c.fillStyle = '#000000';
    c.fillRect(x, y, size, size);
    c.fillStyle = '#ffffff';
    [[1, 1], [2, 1], [4, 2], [1, 3], [3, 3], [2, 4], [4, 4]].forEach(function (p) {
      c.fillRect(x + p[0] * cell, y + p[1] * cell, cell, cell);
    });
  }

  function drawScene(c) {
    c.fillStyle = colors.surface;
    c.fillRect(0, 0, W.width, W.height);
    drawStreaks(c);
    c.fillStyle = colors.line;
    c.fillRect(0, W.groundY, W.width, W.height - W.groundY);
    drawMarker(c);
    c.fillStyle = colors.accent;
    c.fillRect(W.padX - W.padHalf - 8, W.padTopY, (W.padHalf + 8) * 2, W.groundY - W.padTopY);
    c.fillStyle = colors['on-accent'];
    c.fillRect(W.padX - W.padHalf + 4, W.padTopY + 5, (W.padHalf - 4) * 2, 3);
  }

  function drawDroneBody(c, color, spinning, clock) {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = 3;
    c.lineCap = 'round';
    // Arms and legs
    c.beginPath();
    c.moveTo(-26, -2); c.lineTo(26, -2);
    c.moveTo(-10, 4); c.lineTo(-14, W.legs - 1);
    c.moveTo(10, 4); c.lineTo(14, W.legs - 1);
    c.moveTo(-26, -2); c.lineTo(-26, -8);
    c.moveTo(26, -2); c.lineTo(26, -8);
    c.stroke();
    c.beginPath();
    c.roundRect(-15, -7, 30, 13, 6);
    c.fill();
    // Propeller blur
    var wide = spinning && !reducedQuery.matches ? 14 + 3 * Math.sin(clock * 90) : 15;
    [-26, 26].forEach(function (x) {
      c.save();
      c.globalAlpha *= 0.3;
      c.beginPath();
      c.ellipse(x, -9, wide, 3.5, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.beginPath();
      c.moveTo(x - wide * 0.6, -9);
      c.lineTo(x + wide * 0.6, -9);
      c.lineWidth = 1.5;
      c.stroke();
    });
  }

  function drawFlame(c, color) {
    c.save();
    c.fillStyle = color;
    c.globalAlpha *= 0.5;
    c.beginPath();
    c.moveTo(-6, 6); c.lineTo(0, 20); c.lineTo(6, 6);
    c.fill();
    c.restore();
  }

  function drawPlayer(c, s) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.angle);
    if (s.thrusting) drawFlame(c, colors.accent);
    c.save();
    c.shadowColor = colors.surface;
    c.shadowBlur = 6;
    for (var i = 0; i < 3; i++) drawDroneBody(c, colors.ink, s.thrusting, s.tick * DT);
    c.restore();
    drawDroneBody(c, colors.ink, s.thrusting, s.tick * DT);
    c.restore();
  }

  // Goggles for each emotion. No emotion means before or during the race.
  function gogglesFor(emotion) {
    if (!emotion) return 'on';
    if (emotion === 'slower') return 'none';
    return emotion === 'win' ? 'crooked' : 'up';
  }

  /* The photo in a circle, centered at 0,0. emotion is the round's outcome, or null.
     The photo itself is only cropped; everything else is drawn over or around it. */
  function drawFace(c, diameter, emotion, clock) {
    var r = diameter / 2;
    c.save();
    // Dizzy: the whole head sways.
    if (emotion === 'tilted') c.rotate(Math.sin(clock * 3) * 0.1);
    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.clip();
    if (face.complete && face.naturalWidth) {
      // The crop numbers are for the 800 px original.
      var k = face.naturalWidth / 800;
      c.drawImage(face, CROP.x * k, CROP.y * k, CROP.size * k, CROP.size * k, -r, -r, diameter, diameter);
    }
    c.restore();

    c.beginPath();
    c.arc(0, 0, r + 1, 0, Math.PI * 2);
    c.lineWidth = Math.max(2.5, diameter * 0.045);
    c.strokeStyle = '#ffffff';
    c.stroke();
    // Thin outline so the white ring shows on a white background.
    c.beginPath();
    c.arc(0, 0, r + 1 + c.lineWidth / 2, 0, Math.PI * 2);
    c.lineWidth = 1;
    c.strokeStyle = colors.muted;
    c.stroke();

    if (emotion) drawEmotion(c, emotion, diameter, clock);
    var goggles = gogglesFor(emotion);
    if (goggles !== 'none') drawGoggles(c, diameter, goggles);
    c.restore();
  }

  // Where the eyes are on a face of this size, and how the head leans.
  function eyeLine(diameter) {
    var a = { x: (EYES[0].x - 0.5) * diameter, y: (EYES[0].y - 0.5) * diameter };
    var b = { x: (EYES[1].x - 0.5) * diameter, y: (EYES[1].y - 0.5) * diameter };
    return {
      gap: Math.hypot(b.x - a.x, b.y - a.y),
      tilt: Math.atan2(b.y - a.y, b.x - a.x),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2
    };
  }

  // Fills the current path with a flat color and gives it the dark sticker outline.
  function sticker(c, fill) {
    c.fillStyle = fill;
    c.fill();
    c.stroke();
  }

  function oval(c, x, y, rx, ry) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function dot(c, x, y, radius, color) {
    oval(c, x, y, radius, radius);
    c.fillStyle = color;
    c.fill();
  }

  function drop(c, x, y, size, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, -size * 1.6);
    c.quadraticCurveTo(size * 1.3, size * 0.1, size * 0.7, size * 0.7);
    c.quadraticCurveTo(0, size * 1.4, -size * 0.7, size * 0.7);
    c.quadraticCurveTo(-size * 1.3, size * 0.1, 0, -size * 1.6);
    sticker(c, TEAR);
    c.restore();
  }

  /* Cartoon eyes and mouth over the photo. Everything is measured in eye gaps,
     from the point between the eyes, and turned with the lean of the head.
     Small faces get eyes and mouth only. */
  function drawEmotion(c, emotion, diameter, clock) {
    var line = eyeLine(diameter);
    var small = diameter < 80;
    var mouthX = ((MOUTH.x - CROP.x) / CROP.size - 0.5) * diameter - line.midX;
    var mouthY = ((MOUTH.y - CROP.y) / CROP.size - 0.5) * diameter - line.midY;
    var cos = Math.cos(line.tilt);
    var sin = Math.sin(line.tilt);
    var mouth = {
      x: (mouthX * cos + mouthY * sin) / line.gap,
      y: (mouthY * cos - mouthX * sin) / line.gap
    };

    c.save();
    c.translate(line.midX, line.midY);
    c.rotate(line.tilt);
    c.scale(line.gap, line.gap);
    c.strokeStyle = INK;
    c.lineWidth = small ? 0.1 : 0.085;
    c.lineCap = 'round';
    c.lineJoin = 'round';

    var shock = emotion === 'win' && clock < SHOCK_TIME;
    var look = shock ? 'shock' : emotion === 'win' ? 'cry' : emotion;

    if (look === 'slower') {
      drawShades(c, clock, small);
    } else {
      [-1, 1].forEach(function (side) { drawEye(c, look, side, clock, small); });
    }

    // The smirk waits for the sunglasses to land.
    if (look !== 'slower' || clock >= 0.5) {
      c.save();
      c.translate(mouth.x, mouth.y);
      drawMouth(c, look, clock, small);
      c.restore();
    }

    if (!small && look === 'fast') drawFlyingTears(c, clock);
    if (!small && look === 'cry') drawStreams(c, clock);
    c.restore();
  }

  function drawEye(c, look, side, clock, small) {
    var x = side * 0.5;
    if (look === 'shock') {
      // Huge, but low enough that the real eyebrows still show.
      oval(c, x + side * 0.02, 0.09, 0.41, 0.34);
      sticker(c, '#ffffff');
      dot(c, x, 0.09, small ? 0.11 : 0.075, INK);
      return;
    }
    oval(c, x, 0.02, 0.36, 0.27);
    sticker(c, '#ffffff');

    if (look === 'fast') {
      c.save();
      c.lineWidth *= 1.5;
      c.beginPath();
      c.moveTo(x - 0.22, 0.09);
      c.quadraticCurveTo(x, -0.23, x + 0.22, 0.09);
      c.stroke();
      c.restore();
    } else if (look === 'tilted') {
      var turns = small ? 1.25 : 2;
      c.save();
      c.lineWidth *= 0.75;
      c.beginPath();
      for (var i = 0; i <= 60; i++) {
        var part = i / 60;
        var angle = side * (part * turns * Math.PI * 2 + clock * 4);
        var px = x + Math.cos(angle) * part * 0.29;
        var py = 0.02 + Math.sin(angle) * part * 0.21;
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
      c.restore();
    } else if (look === 'miss') {
      dot(c, x + 0.14, 0.11, 0.13, INK);
    } else {
      // Sad wet eyes: water along the bottom, big shiny pupils.
      c.save();
      oval(c, x, 0.02, 0.36, 0.27);
      c.clip();
      dot(c, x, 0.02, small ? 0.17 : 0.21, INK);
      c.fillStyle = TEAR;
      oval(c, x, 0.3, 0.42, small ? 0.2 : 0.15);
      c.fill();
      if (!small) {
        dot(c, x - 0.08, -0.07, 0.07, '#ffffff');
        dot(c, x + 0.09, 0.06, 0.035, '#ffffff');
      }
      c.restore();
      oval(c, x, 0.02, 0.36, 0.27);
      c.stroke();
    }
  }

  // Sunglasses fall onto the eyes in half a second.
  function drawShades(c, clock, small) {
    var fall = Math.min(1, clock / 0.5);
    c.save();
    c.translate(0, -1.7 * (1 - fall * fall));
    c.beginPath();
    c.moveTo(-0.15, -0.09); c.lineTo(0.15, -0.09);
    c.moveTo(-0.88, -0.1); c.lineTo(-1.3, -0.2);
    c.moveTo(0.88, -0.1); c.lineTo(1.3, -0.2);
    c.lineWidth *= 1.4;
    c.stroke();
    c.lineWidth /= 1.4;
    [-0.5, 0.5].forEach(function (x) {
      c.beginPath();
      c.moveTo(x - 0.42, -0.2);
      c.lineTo(x + 0.42, -0.2);
      c.bezierCurveTo(x + 0.44, 0.42, x - 0.44, 0.42, x - 0.42, -0.2);
      c.closePath();
      sticker(c, '#161c22');
      if (small) return;
      c.save();
      c.strokeStyle = '#ffffff';
      c.beginPath();
      c.moveTo(x - 0.24, -0.08); c.lineTo(x - 0.06, -0.08);
      c.moveTo(x - 0.25, 0.04); c.lineTo(x - 0.19, 0.04);
      c.stroke();
      c.restore();
    });
    c.restore();
  }

  // Mouths are centered at 0,0 and each one is big enough to hide the real lips.
  function drawMouth(c, look, clock, small) {
    c.beginPath();
    if (look === 'fast') {
      var open = function () {
        c.beginPath();
        c.moveTo(-0.66, -0.23);
        c.quadraticCurveTo(0, -0.31, 0.66, -0.23);
        c.bezierCurveTo(0.58, 0.82, -0.58, 0.82, -0.66, -0.23);
        c.closePath();
      };
      open();
      sticker(c, MOUTH_RED);
      if (small) return;
      c.save();
      open();
      c.clip();
      c.fillStyle = '#ffffff';
      c.fillRect(-0.7, -0.4, 1.4, 0.35);
      c.fillStyle = TONGUE;
      oval(c, 0, 0.52, 0.34, 0.24);
      c.fill();
      c.restore();
      open();
      c.stroke();
    } else if (look === 'shock') {
      oval(c, 0, 0.14, 0.53, 0.44);
      sticker(c, MOUTH_RED);
      if (small) return;
      c.fillStyle = TONGUE;
      oval(c, 0, 0.42, 0.27, 0.11);
      c.fill();
    } else if (look === 'tilted') {
      var wave = function (x) { return Math.sin(x * 11) * 0.08; };
      var i;
      c.moveTo(-0.62, wave(-0.62) - 0.18);
      for (i = 1; i <= 24; i++) {
        var top = -0.62 + i * 1.24 / 24;
        c.lineTo(top, wave(top) - 0.18);
      }
      for (i = 24; i >= 0; i--) {
        var bottom = -0.62 + i * 1.24 / 24;
        c.lineTo(bottom, wave(bottom) + 0.22);
      }
      c.closePath();
      sticker(c, MOUTH_RED);
    } else if (look === 'miss') {
      c.roundRect(-0.53, -0.21, 1.06, 0.43, 0.19);
      sticker(c, '#ffffff');
      c.beginPath();
      c.moveTo(-0.5, 0.01); c.lineTo(0.5, 0.01);
      if (!small) {
        [-0.27, 0, 0.27].forEach(function (x) { c.moveTo(x, -0.2); c.lineTo(x, 0.21); });
      }
      c.stroke();
    } else if (look === 'slower') {
      // Flat on one side, pulled up into a dimple on the other.
      c.moveTo(-0.55, -0.17);
      c.quadraticCurveTo(0.15, -0.14, 0.62, -0.37);
      c.bezierCurveTo(0.54, 0.08, 0.05, 0.27, -0.55, 0.12);
      c.quadraticCurveTo(-0.66, -0.02, -0.55, -0.17);
      c.closePath();
      sticker(c, '#ffffff');
      c.beginPath();
      c.moveTo(-0.52, -0.01);
      c.quadraticCurveTo(0.15, 0.08, 0.57, -0.29);
      c.moveTo(0.53, -0.49);
      c.quadraticCurveTo(0.72, -0.43, 0.72, -0.24);
      c.stroke();
    } else {
      // A wobbling frown.
      var shake = Math.sin(clock * 14) * 0.035;
      c.moveTo(-0.64, 0.26);
      c.bezierCurveTo(-0.45, -0.34 + shake, -0.2, -0.24 - shake, 0, -0.27 + shake);
      c.bezierCurveTo(0.2, -0.24 - shake, 0.45, -0.34 + shake, 0.64, 0.26);
      c.bezierCurveTo(0.3, 0.17 - shake, 0.15, 0.28 + shake, 0, 0.22 - shake);
      c.bezierCurveTo(-0.15, 0.28 + shake, -0.3, 0.17 - shake, -0.64, 0.26);
      c.closePath();
      sticker(c, MOUTH_RED);
    }
  }

  // Laughing so hard that tears fly off to both sides.
  function drawFlyingTears(c, clock) {
    c.save();
    c.lineWidth = 0.05;
    [-1, 1].forEach(function (side) {
      for (var i = 0; i < 3; i++) {
        var part = (clock * 1.3 + i / 3) % 1;
        var x = side * (0.98 + part * 1.1);
        var y = 0.05 - Math.sin(part * Math.PI) * 0.5 + part * 0.45;
        drop(c, x, y, 0.13 - part * 0.04, side * (1.2 + part * 1.4) + Math.PI);
      }
    });
    c.restore();
  }

  function drawStreams(c, clock) {
    c.save();
    c.lineWidth = 0.05;
    [-1, 1].forEach(function (side) {
      var x = side * 0.7;
      var ripple = Math.sin(clock * 8 + side) * 0.05;
      c.beginPath();
      c.moveTo(x - 0.13, 0.22);
      c.bezierCurveTo(x - 0.13 + ripple, 0.7, x + side * 0.16 - 0.15 - ripple, 1.05, x + side * 0.2 - 0.14, 1.55);
      c.quadraticCurveTo(x + side * 0.2, 1.78, x + side * 0.2 + 0.14, 1.55);
      c.bezierCurveTo(x + side * 0.16 + 0.15 - ripple, 1.05, x + 0.13 + ripple, 0.7, x + 0.13, 0.22);
      sticker(c, TEAR);
      var part = (clock * 1.5 + (side > 0 ? 0.5 : 0)) % 1;
      drop(c, x + side * (0.3 + part * 0.35), 0.6 + part * 0.6, 0.11, 0);
    });
    c.restore();
  }

  function drawGoggles(c, diameter, style) {
    var line = eyeLine(diameter);
    var gap = line.gap;
    var tilt = line.tilt;
    var midX = line.midX;
    var midY = line.midY;
    var lens = gap * 0.42;

    c.save();
    c.translate(midX, midY);
    if (style === 'up') c.translate(Math.sin(tilt) * diameter * 0.2, -Math.cos(tilt) * diameter * 0.2);
    if (style === 'crooked') {
      c.translate(0, -diameter * 0.235);
      tilt += 0.3;
    }
    c.rotate(tilt);

    c.lineCap = 'round';
    c.strokeStyle = '#3b2a1e';
    c.lineWidth = Math.max(1.4, diameter * 0.035);
    // Strap and bridge
    c.beginPath();
    c.moveTo(-gap / 2 - lens, 0); c.lineTo(-diameter * 0.46 - midX, -diameter * 0.04);
    c.moveTo(gap / 2 + lens, 0); c.lineTo(diameter * 0.46 - midX, -diameter * 0.04);
    c.moveTo(-gap / 2 + lens, 0); c.lineTo(gap / 2 - lens, 0);
    c.stroke();

    c.lineWidth = Math.max(1.2, diameter * 0.028);
    [-gap / 2, gap / 2].forEach(function (x) {
      c.beginPath();
      c.arc(x, 0, lens, 0, Math.PI * 2);
      c.fillStyle = 'rgba(170, 225, 255, 0.14)';
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(x, 0, lens * 0.7, Math.PI * 1.1, Math.PI * 1.4);
      c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      c.stroke();
      c.strokeStyle = '#3b2a1e';
    });
    c.restore();
  }

  // Teal scarf around the bottom of the circle; its tail blows with the wind.
  function drawScarf(c, diameter, clock) {
    var r = diameter / 2;
    var w = windShown();
    var dir = w < 0 ? -1 : 1;
    var strength = Math.min(1, Math.abs(w) / P.TUNING.windMax);
    var wave = reducedQuery.matches || mode === 'ready' ? 0 : Math.sin(clock * 9) * diameter * 0.07;
    var knotX = dir * r * 0.62;
    var knotY = r * 0.86;
    var length = diameter * (0.3 + 0.25 * strength);
    var droop = diameter * 0.12 * (1 - strength);

    c.save();
    c.fillStyle = '#0f9488';
    c.strokeStyle = '#0f9488';
    c.lineCap = 'round';
    c.lineWidth = diameter * 0.085;
    c.beginPath();
    c.arc(0, 0, r * 1.05, Math.PI * 0.22, Math.PI * 0.78);
    c.stroke();
    c.beginPath();
    c.moveTo(knotX, knotY - diameter * 0.07);
    c.quadraticCurveTo(knotX + dir * length * 0.5, knotY - diameter * 0.06 + wave,
      knotX + dir * length, knotY + droop - wave * 0.6);
    c.lineTo(knotX + dir * length * 0.85, knotY + droop + diameter * 0.13 - wave * 0.6);
    c.quadraticCurveTo(knotX + dir * length * 0.45, knotY + diameter * 0.1 + wave,
      knotX, knotY + diameter * 0.07);
    c.fill();
    c.restore();
  }

  // Time into the emotion. Reduced motion holds one still pose.
  function faceClock() {
    return reducedQuery.matches ? STILL_CLOCK : endClock;
  }

  function drawGhost(c, s, clock, parked) {
    var still = reducedQuery.matches || mode === 'ready';
    var bob = still || parked ? 0 : Math.sin(clock * 4) * 1.5;
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.angle);
    c.save();
    c.globalAlpha = 0.45;
    if (s.thrusting) drawFlame(c, colors.accent);
    drawDroneBody(c, colors.accent, s.thrusting, clock);
    c.restore();
    c.translate(0, -31 + bob);
    var emotion = mode === 'end' ? outcome : null;
    drawFace(c, 46, emotion, faceClock());
    drawScarf(c, 46, clock);
    c.restore();
  }

  function ghostNow() {
    var last = ghost.states.length - 1;
    var i = Math.min(raceTick, last);
    var s = ghost.states[i];
    var parked = i === last;
    if (parked) s = Object.assign({}, s, { thrusting: false });

    // After a win the ghost gives up and wobbles off to the right.
    if (mode === 'end' && outcome === 'win') {
      var still = reducedQuery.matches;
      var t = still ? 1.2 : endClock;
      s = {
        x: 330 + t * 40,
        y: 462 - t * 6,
        angle: still ? 0.2 : Math.sin(t * 9) * 0.3,
        thrusting: true
      };
      parked = false;
    }
    return { state: s, parked: parked };
  }

  function drawPuff(c) {
    if (reducedQuery.matches || endClock > 0.7) return;
    var k = endClock / 0.7;
    c.save();
    c.fillStyle = colors.muted;
    c.globalAlpha = 0.5 * (1 - k);
    for (var i = 0; i < 7; i++) {
      var angle = Math.PI + (i / 6) * Math.PI;
      c.beginPath();
      c.arc(player.x + Math.cos(angle) * (12 + 34 * k),
        player.y + 8 + Math.sin(angle) * (4 + 22 * k), 5 + 7 * k, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawBigFace() {
    var c = faceCtx;
    var clock = reducedQuery.matches ? 0 : endClock;
    var bounce = outcome === 'fast' && !reducedQuery.matches ? -Math.abs(Math.sin(clock * 9)) * 7 : 0;

    c.clearRect(0, 0, BIG.width, BIG.height);
    c.save();
    c.translate(BIG.width / 2, 80 + bounce);
    drawFace(c, 120, outcome, faceClock());
    drawScarf(c, 120, clock);
    c.restore();

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (outcome === 'fast') {
      c.fillStyle = colors.accent;
      c.beginPath();
      c.ellipse(170, 22, 25, 16, 0, 0, Math.PI * 2);
      c.moveTo(156, 32); c.lineTo(148, 46); c.lineTo(170, 37);
      c.fill();
      c.fillStyle = colors['on-accent'];
      c.font = '600 15px system-ui, sans-serif';
      c.fillText('haha', 170, 23);
    }
    if (outcome === 'win' && faceClock() < SHOCK_TIME) {
      c.fillStyle = colors.accent;
      c.font = '800 46px system-ui, sans-serif';
      c.fillText('!', 172, 36);
    }
  }

  function draw() {
    if (!player || !colors.surface) return;
    sizeCanvas(canvas, ctx, W.width, W.height, 1);
    drawScene(ctx);
    var g = ghostNow();
    drawGhost(ctx, g.state, raceTick * DT, g.parked);
    drawPlayer(ctx, player);
    if (mode === 'end') {
      if (outcome === 'fast' || outcome === 'tilted' || outcome === 'miss') drawPuff(ctx);
      drawBigFace();
    }
  }

  // Start

  function start(photo) {
    face = photo;
    readColors();
    if (!ready) {
      for (var i = 0; i < 14; i++) {
        streaks.push({ x: (i * 137) % W.width, y: 40 + (i * 97) % 440, speed: 0.7 + (i % 4) * 0.2 });
      }
      bind();
      ready = true;
    }
    startRound();
  }

  return { start: start };
})();
