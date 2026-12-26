/** @typedef {{ en: string, de: string }} LocalText */
/**
 * @typedef {Object} FeaturedProject
 * @property {'life-os'|'laz-store'|'brewit'} id
 * @property {string} name
 * @property {'shipped'|'in-development'} status
 * @property {LocalText} pitch        one line, max ~12 words
 * @property {LocalText} description  1-2 short sentences
 * @property {LocalText} hard         one line, the hard part
 * @property {string[]} stack
 * @property {{ parcel: 'envelope'|'photo'|'beans', en: string[], de: string[] }} scene  phone texts: title, input label, input, result label, result
 * @property {{ github: string, lab: string, live?: string }} links  live = the real app, if public
 */

/** @type {FeaturedProject[]} */
window.FEATURED_PROJECTS = [
  {
    id: 'life-os',
    name: 'Life OS',
    status: 'shipped',
    pitch: {
      en: 'Flutter life manager that turns a messy inbox into tracked tasks.',
      de: 'Flutter-Life-Manager, der einen unübersichtlichen Posteingang in nachverfolgte Aufgaben verwandelt.',
    },
    description: {
      en: 'It reads your inbox to track job applications, tasks and subscriptions, and writes a daily brief with no model in it. Lately it also cooks with you: ask for a recipe in your own words, send the ingredients to a grocery list, then follow it one step at a time with timers. Under the hood, every model call runs server-side with spend limits, every table has row-level security, and GitHub Actions runs the tests and deploys.',
      de: 'Er verfolgt Bewerbungen, Aufgaben und Abos direkt aus deinem Posteingang und schreibt ein Tages-Briefing, das komplett ohne KI-Modell auskommt. Neu ist das Kochen: Rezept in eigenen Worten anfragen, Zutaten auf die Einkaufsliste setzen und dann Schritt für Schritt mit Timern kochen. Technisch läuft jeder Modellaufruf serverseitig mit Ausgabenlimits, jede Tabelle hat Row-Level-Security, und GitHub Actions testet und deployt.',
    },
    hard: {
      en: 'The hard part was the email itself: picking the right model, then chasing edge cases until any message that comes in, however messy, becomes the right task without the model making one up.',
      de: 'Das Schwierigste war die E-Mail selbst: das richtige Modell finden und dann Randfälle jagen, bis jede eingehende Nachricht, egal wie chaotisch, zur richtigen Aufgabe wird, ohne dass das Modell etwas erfindet.',
    },
    stack: ['Flutter', 'Riverpod', 'Supabase', 'OpenAI', 'Gmail API'],
    scene: {
      parcel: 'envelope',
      en: ['Today', 'New email', 'Interview Tuesday', 'New task', 'Prepare interview'],
      de: ['Heute', 'Neue E-Mail', 'Gespräch Dienstag', 'Neue Aufgabe', 'Vorbereiten'],
    },
    links: {
      github: 'https://github.com/zzaaid03/life-os',
      lab: 'https://lab.zaidj.tech/specimen/life-os/',
      live: 'https://lifeos.deadthrone.dev',
    },
  },
  {
    id: 'laz-store',
    name: 'LAZ Store',
    status: 'shipped',
    pitch: {
      en: 'Car parts shop I ran in Jordan, rebuilt as an Android app.',
      de: 'Autoteile-Shop, den ich in Jordanien geführt habe, jetzt als Android-App.',
    },
    description: {
      en: 'Bilingual Android storefront with separate interfaces for customers, employees and admins. A customer photographs a part they cannot name, the AI identifies it, and if I did not stock it, the request lands on my admin screen as a potential order for me to price and source. Inventory, cart and orders sync in real time, push notifications run on TypeScript Cloud Functions, and for the photo chat I benchmarked Claude against GPT-4 and shipped the better one.',
      de: 'Zweisprachiger Android-Shop mit eigenen Oberflächen für Kunden, Mitarbeiter und Admins. Wer ein Teil nicht benennen kann, fotografiert es, die KI erkennt es, und wenn ich es nicht auf Lager hatte, landet die Anfrage als mögliche Bestellung in meinem Admin-Bereich, damit ich sie kalkulieren und besorgen kann. Lager, Warenkorb und Bestellungen synchronisieren sich in Echtzeit, Push-Benachrichtigungen laufen über Cloud Functions in TypeScript, und für den Foto-Chat habe ich Claude und GPT-4 verglichen und das bessere Modell eingesetzt.',
    },
    hard: {
      en: "The hard part was keeping it secure and stable: in a load test it handled 170 users at once on Firebase's free plan.",
      de: 'Das Schwierigste war, die App sicher und stabil zu halten: Im Lasttest lief sie mit 170 gleichzeitigen Nutzern auf dem kostenlosen Firebase-Tarif.',
    },
    stack: ['Kotlin', 'Jetpack Compose', 'Firebase', 'TypeScript', 'AI'],
    scene: {
      parcel: 'photo',
      en: ['Find a part', 'Your photo', 'Unknown part', 'Identified', 'Request this part'],
      de: ['Teil finden', 'Dein Foto', 'Unbekanntes Teil', 'Erkannt', 'Teil anfragen'],
    },
    links: {
      github: 'https://github.com/zzaaid03/laz-store',
      lab: 'https://lab.zaidj.tech/specimen/laz-store/',
    },
  },
  {
    id: 'brewit',
    name: 'Brewit',
    status: 'in-development',
    pitch: {
      en: 'Describe the coffee you want, and it works backwards to a recipe.',
      de: 'Beschreib den Kaffee, den du willst, und es rechnet rückwärts zum Rezept.',
    },
    description: {
      en: 'You pick the method, roast, process and the taste you want, and it builds the full recipe with a timed pour schedule. Still in the lab: the export does not round trip yet and nothing is saved between sessions.',
      de: 'Du wählst Methode, Röstung, Aufbereitung und den Geschmack, den du willst, und es erstellt das komplette Rezept mit Zeitplan für jeden Aufguss. Noch in der Entwicklung: der Export klappt noch nicht in beide Richtungen, und zwischen Sitzungen wird nichts gespeichert.',
    },
    hard: {
      en: 'The hard part is turning a taste into numbers. "Less bitter" has to become a grind, a water temperature and a ratio I can actually defend.',
      de: 'Das Schwierigste ist, einen Geschmack in Zahlen zu übersetzen. Aus „weniger bitter“ müssen Mahlgrad, Wassertemperatur und Verhältnis werden, die ich wirklich begründen kann.',
    },
    stack: ['React', 'TypeScript'],
    scene: {
      parcel: 'beans',
      en: ['Brew', 'Your taste', 'Less bitter', 'Recipe ready', 'Timed pours'],
      de: ['Brühen', 'Dein Geschmack', 'Weniger bitter', 'Rezept fertig', 'Zeitplan'],
    },
    links: {
      github: 'https://github.com/zzaaid03/Brewit',
      lab: 'https://lab.zaidj.tech/specimen/brewit/',
    },
  },
];
