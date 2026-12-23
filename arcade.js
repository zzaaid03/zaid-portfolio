/* Small loader for the arcade section. The game files and the photo are only requested on Play. */
(function () {
  'use strict';

  var TEXT = {
    en: {
      title: 'Land the drone',
      play: 'Play',
      hint: 'Arrow keys or WASD. On a phone, hold the left or right side.',
      error: 'The game could not load. Try again.'
    },
    de: {
      title: 'Lande die Drohne',
      play: 'Spielen',
      hint: 'Pfeiltasten oder WASD. Am Handy: linke oder rechte Seite halten.',
      error: 'Das Spiel konnte nicht geladen werden. Versuch es noch mal.'
    }
  };

  // Each file with the global it has to define.
  var SCRIPTS = [
    ['game/physics.js', 'DronePhysics'],
    ['game/runs.js', 'DRONE_RUNS'],
    ['game/game.js', 'ArcadeGame']
  ];

  function byId(id) { return document.getElementById('arcade-' + id); }

  var still = byId('still');
  var game = byId('game');
  var play = byId('play');
  var errorEl = byId('error');
  if (!still || !game || !play || !errorEl) return;

  var loading = false;

  function render() {
    var t = TEXT[document.documentElement.lang === 'de' ? 'de' : 'en'];
    byId('title').textContent = t.title;
    byId('hint').textContent = t.hint;
    play.textContent = t.play;
    errorEl.textContent = t.error;
  }

  // A script that throws still fires onload, so the global is checked too.
  function loadScript(src, name) {
    if (window[name]) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      function fail() {
        script.remove();
        reject(new Error('Could not load ' + src));
      }
      script.onload = function () {
        if (window[name]) resolve();
        else fail();
      };
      script.onerror = fail;
      script.src = src;
      document.body.appendChild(script);
    });
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      image.onload = function () { resolve(image); };
      image.onerror = function () { reject(new Error('Could not load ' + src)); };
      image.src = src;
    });
  }

  function load() {
    var scripts = SCRIPTS.reduce(function (before, entry) {
      return before.then(function () { return loadScript(entry[0], entry[1]); });
    }, Promise.resolve());
    return scripts.then(function () { return loadImage('assets/preview.jpg'); });
  }

  play.addEventListener('click', function () {
    if (loading) return;
    loading = true;
    errorEl.hidden = true;
    play.setAttribute('aria-disabled', 'true');

    load().then(function (photo) {
      var hadFocus = still.contains(document.activeElement);
      still.hidden = true;
      game.hidden = false;
      // Keep focus in the card, so the keys work as soon as the round starts.
      if (hadFocus) byId('world').focus({ preventScroll: true });
      window.ArcadeGame.start(photo);
    }).catch(function (err) {
      console.error(err);
      still.hidden = false;
      game.hidden = true;
      errorEl.hidden = false;
      loading = false;
      play.removeAttribute('aria-disabled');
    });
  });

  new MutationObserver(render)
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  render();
})();
