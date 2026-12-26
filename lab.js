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
      en: 'Reads your inbox and keeps your job applications up to date.',
      de: 'Liest deinen Posteingang und hält deine Bewerbungen aktuell.' },
    { id: 'uni-plan', name: 'Uni-Plan', status: 'shipped',
      en: 'Checks a semester for timetable clashes and GPA impact before you register.',
      de: 'Prüft vor der Anmeldung, ob sich Kurse überschneiden und wie sich dein Notenschnitt ändert.' },
    { id: 'laz-store', name: 'LAZ Store', status: 'shipped',
      en: 'An Android app for the Tesla aftermarket parts shop I ran in Jordan.',
      de: 'Eine Android-App für den Shop für Tesla-Zubehörteile, den ich in Jordanien geführt habe.' },
    { id: 'brewit', name: 'Brewit', status: 'lab',
      en: 'Tell it how you want your coffee to taste and get a full recipe.',
      de: 'Sag, wie dein Kaffee schmecken soll, und du bekommst ein komplettes Rezept.' },
    { id: 'wo2go', name: 'wo2go', status: 'pending',
      en: 'Pick a station and see everywhere you can reach without changing trains.',
      de: 'Wähl einen Bahnhof und sieh, wohin du ohne Umsteigen kommst.' },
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
