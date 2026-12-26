/* Renders the project scene and details in section#projects from window.FEATURED_PROJECTS.
   Scrolling through .work-track scrubs the delivery; reduced motion shows it finished. */
(function () {
  'use strict';

  const STRINGS = {
    en: {
      tryLab: 'Try it in the lab',
      openLive: 'Open the live app',
      sourceGithub: 'Source on GitHub',
      shipped: 'Shipped',
      inDevelopment: 'In development',
      chooseProject: 'Choose a project',
    },
    de: {
      tryLab: 'Im Lab ausprobieren',
      openLive: 'Live-App öffnen',
      sourceGithub: 'Code auf GitHub',
      shipped: 'Ausgeliefert',
      inDevelopment: 'In Entwicklung',
      chooseProject: 'Projekt auswählen',
    },
  };

  // Drawn on the parcel the drone carries (52 x 34, centered on x = 0).
  const PARCELS = {
    envelope: 'M-26 2L0 20L26 2',
    photo: 'M-26 28L-10 14L2 24L12 16L26 28M12 8h4',
    beans: 'M-8 8C2 12 -4 20 6 26M8 8C-2 12 4 20 -6 26',
  };

  const projects = window.FEATURED_PROJECTS || [];
  const byId = (id) => document.getElementById(id);
  const section = byId('projects');
  const track = byId('sc-track');
  const stage = byId('sc-stage');
  if (!projects.length || !section || !track || !stage) return;

  const el = {};
  ['tabs', 'status', 'name', 'pitch', 'desc', 'hard', 'chips', 'link-lab', 'link-live', 'link-github']
    .forEach((key) => { el[key] = byId('sc-' + key); });
  const scene = {};
  ['head', 'in', 'mark', 'in1', 'in2', 'arrow', 'out', 'out1', 'out2', 'parcel', 'parcel-art', 'drone']
    .forEach((key) => { scene[key] = byId('sn-' + key); });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const short = window.matchMedia('(max-height: 520px)');
  let current = 0;
  let progress = 0;
  let running = false;

  const lang = () => (document.documentElement.lang === 'de' ? 'de' : 'en');

  // Text

  const tabs = projects.map((project, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab';
    tab.textContent = project.name;
    tab.addEventListener('click', () => render(i));
    el.tabs.appendChild(tab);
    return tab;
  });

  function render(index) {
    current = index;
    const project = projects[index];
    const l = lang();
    const t = STRINGS[l];

    el.tabs.setAttribute('aria-label', t.chooseProject);
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    el.status.textContent = project.status === 'shipped' ? t.shipped : t.inDevelopment;
    el.name.textContent = project.name;
    el.pitch.textContent = project.pitch[l];
    el.desc.textContent = project.description[l];
    el.hard.textContent = project.hard[l];

    el['link-lab'].textContent = t.tryLab;
    el['link-lab'].href = project.links.lab;
    el['link-live'].hidden = !project.links.live;
    el['link-live'].textContent = t.openLive;
    if (project.links.live) el['link-live'].href = project.links.live;
    el['link-github'].textContent = t.sourceGithub;
    el['link-github'].href = project.links.github;

    el.chips.replaceChildren(...project.stack.map((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }));

    const words = project.scene[l];
    ['head', 'in1', 'in2', 'out1', 'out2'].forEach((key, i) => { scene[key].textContent = words[i]; });
    scene['parcel-art'].setAttribute('d', PARCELS[project.scene.parcel]);
    draw();
  }

  // Scene

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => { const c = clamp(v); return c * c * (3 - 2 * c); };
  const isStatic = () => reduced.matches || short.matches;

  function draw() {
    const p = isStatic() ? 1 : progress;
    const arrive = ease(p / 0.22);
    const leave = ease((p - 0.4) / 0.2);
    const drop = ease((p - 0.22) / 0.14);
    const done = ease((p - 0.68) / 0.1);
    // Finished scenes keep the drone in view above the phone.
    const x = isStatic() ? 180 : -90 + 270 * arrive + 290 * leave;
    const tilt = isStatic() ? 0 : 10 * (1 - arrive) + (leave < 1 ? 12 * Math.sin(leave * Math.PI) : 0);

    scene.drone.setAttribute('transform', `translate(${x} ${40 - 14 * leave}) rotate(${tilt})`);
    scene.parcel.setAttribute('transform', `translate(${drop > 0 ? 180 : x} ${58 + drop * 100})`);
    scene.parcel.setAttribute('opacity', 1 - clamp((p - 0.33) / 0.03));
    scene.in.setAttribute('opacity', clamp((p - 0.34) / 0.04));
    scene.mark.setAttribute('width', 148 * ease((p - 0.48) / 0.14));
    scene.arrow.setAttribute('opacity', clamp((p - 0.63) / 0.05));
    scene.out.setAttribute('opacity', done);
    scene.out.setAttribute('transform', `translate(0 ${(1 - done) * 22})`);
  }

  function target() {
    const box = track.getBoundingClientRect();
    const room = box.height - stage.offsetHeight;
    return room > 0 ? clamp(-box.top / room) : 1;
  }

  // Eases toward the scroll position, so a mouse wheel does not make the drone jump.
  function frame() {
    const goal = target();
    progress = Math.abs(goal - progress) < 0.0005 ? goal : progress + (goal - progress) * 0.16;
    draw();
    if (progress !== goal) requestAnimationFrame(frame);
    else running = false;
  }

  function start() {
    if (running || isStatic()) return;
    running = true;
    requestAnimationFrame(frame);
  }

  function syncMotion() {
    section.classList.toggle('is-static', isStatic());
    draw();
    start();
  }

  render(0);
  syncMotion();
  window.addEventListener('scroll', start, { passive: true });
  window.addEventListener('resize', start);
  reduced.addEventListener('change', syncMotion);
  short.addEventListener('change', syncMotion);
  new MutationObserver(() => render(current))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
