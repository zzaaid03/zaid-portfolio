# zaidj.tech

My portfolio site: https://www.zaidj.tech/

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.
English and German, light and dark mode.

## Land the drone

There is a small game just above the contact section. You land a drone on a pad
and race a ghost with my face on it. The ghost is not scripted: it replays my own
recorded runs (6.3s and 7.0s), so you are racing me.

- The physics run in fixed steps, so a recorded run replays the same way each time.
- The game files only load after you press Play.

## Run it

Open `index.html` in a browser.

## Files

- `index.html`, `styles.css`, `script.js`: the page
- `theme.js`: light and dark mode, loaded before first paint
- `projects.js`, `showcase.js`, `showcase.css`: the scroll-driven project scene
- `lab.js`: the jars in the lab section
- `arcade.js`, `arcade.css`, `game/`: the drone game
