/* Loaded in <head>, before first paint, so the page never flashes the wrong theme.
   Follows the system until the visitor picks a theme with the toggle. */
(function () {
  var root = document.documentElement;
  var system = window.matchMedia('(prefers-color-scheme: dark)');
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (err) { /* storage blocked */ }
  if (saved !== 'dark' && saved !== 'light') saved = null;

  function apply() {
    root.dataset.theme = saved || (system.matches ? 'dark' : 'light');
  }

  window.toggleTheme = function () {
    saved = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', saved); } catch (err) { /* choice just won't persist */ }
    apply();
  };

  system.addEventListener('change', apply);
  root.classList.add('js');
  apply();
})();
