// All words on the profile images, in English and German. The card generator (profile-cards.mjs)
// and the hero renderer (tools/hero/render.py) both read this object; edit text here only.
// Hero texts follow the portfolio home page (portfolio src/data/journey.js and de.json).

export const CONTENT = {
  en: {
    hero: {
      eyebrow: 'Jayesh Kakkad · Software architect & systems thinker',
      title: ['Complex systems.', 'Human impact.'],
      lede: 'I connect the shop floor, the field and the office through software that people actually use.',
      cta: 'Drill a borehole yourself ↗',
      path: 'PEOPLE → PROCESS → PLATFORM → GROUND',
    },
    system: {
      title: 'From device to software',
      stages: [
        ['Device', 'firmware · drivers'],
        ['Edge', 'video pipelines'],
        ['Platform', 'services · data'],
        ['Interface', 'web apps'],
      ],
    },
  },
  de: {
    hero: {
      eyebrow: 'Jayesh Kakkad · Softwarearchitekt mit Systemblick',
      title: ['Komplexe Systeme.', 'Für Menschen.'],
      lede: 'Ich verbinde Werkhalle, Außeneinsatz und Büro mit Software, die Menschen wirklich nutzen.',
      cta: 'Selbst eine Bohrung abteufen ↗',
      path: 'MENSCHEN → PROZESS → PLATTFORM → BAUGRUND',
    },
    system: {
      title: 'Vom Gerät zur Software',
      stages: [
        ['Gerät', 'Firmware · Treiber'],
        ['Edge', 'Videopipelines'],
        ['Plattform', 'Dienste · Daten'],
        ['Oberfläche', 'Web-Apps'],
      ],
    },
  },
};
