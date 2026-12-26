/* The jars in section#lab. One jar per project at lab.zaidj.tech. */
(function () {
  'use strict';

  const STATUS = {
    shipped: { en: 'Shipped', de: 'Ausgeliefert' },
    lab: { en: 'In the lab', de: 'Im Lab' },
    pending: { en: 'Pending', de: 'Ausstehend' },
  };
  const OPEN = { en: 'Open', de: 'Öffnen:' };

  const ITEMS = [
    { id: 'life-os', name: 'Life OS', status: 'shipped',
      en: 'An AI that reads your inbox and keeps your job applications up to date on its own.',
      de: 'Eine KI, die deinen Posteingang liest und deine Bewerbungen selbst aktuell hält.' },
    { id: 'uni-plan', name: 'Uni-Plan', status: 'shipped',
      en: 'Check a semester for clashes and GPA impact before you register, not after.',
      de: 'Prüft ein Semester auf Überschneidungen und Notenfolgen, bevor du dich einschreibst.' },
    { id: 'laz-store', name: 'LAZ Store', status: 'shipped',
      en: 'Tesla aftermarket parts, from a shop I actually ran to an Android app.',
      de: 'Tesla-Zubehörteile: vom Shop, den ich wirklich geführt habe, zur Android-App.' },
    { id: 'brewit', name: 'Brewit', status: 'lab',
      en: 'Tell it how you want the coffee to taste, and it works backwards to a recipe.',
      de: 'Sag, wie der Kaffee schmecken soll, und es rechnet rückwärts zum Rezept.' },
    { id: 'wo2go', name: 'wo2go', status: 'pending',
      en: 'Not "how do I get to Hamburg" but "I am standing here, where can I actually get to?"',
      de: 'Nicht „Wie komme ich nach Hamburg?“, sondern „Ich stehe hier, wohin komme ich überhaupt?“' },
  ];

  const byId = (id) => document.getElementById(id);
  const jars = byId('jars');
  const link = byId('lab-open');
  if (!jars || !link) return;
  let current = 0;

  const buttons = ITEMS.map((item, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'jar';
    const glass = document.createElement('span');
    glass.className = 'jar-glass';
    const fill = document.createElement('span');
    fill.className = 'jar-fill';
    fill.style.transitionDelay = i * 0.1 + 's';
    glass.appendChild(fill);
    button.append(glass, item.name);
    button.addEventListener('click', () => {
      // The stagger is only for the first fill.
      buttons.forEach((b) => { b.querySelector('.jar-fill').style.transitionDelay = '0s'; });
      render(i);
    });
    jars.appendChild(button);
    return button;
  });

  function render(index) {
    current = index;
    const lang = document.documentElement.lang === 'de' ? 'de' : 'en';
    const item = ITEMS[index];
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    byId('lab-status').textContent = STATUS[item.status][lang];
    byId('lab-name').textContent = item.name;
    byId('lab-text').textContent = item[lang];
    link.textContent = `${OPEN[lang]} ${item.name}`;
    link.href = `https://lab.zaidj.tech/specimen/${item.id}/`;
    link.hidden = false;
    byId('lab-panel').hidden = false;
  }

  render(0);
  new MutationObserver(() => render(current))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
