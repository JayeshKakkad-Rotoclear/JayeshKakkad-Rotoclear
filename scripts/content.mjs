// All words on the profile images and in their alt texts, in English and German. The card generator
// (profile-cards.mjs), the hero renderer (tools/hero) and the work tiles (tools/work) read this object;
// edit text here only. Hero texts and project texts follow the portfolio (src/data/journey.js, projects.js, de.json).

const SITE = 'https://www.jayesh-kakkad.de';

export const CONTENT = {
  en: {
    site: `${SITE}/en/`,
    hero: {
      eyebrow: 'Jayesh Kakkad · Software architect & systems thinker',
      title: ['Complex systems.', 'Human impact.'],
      lede: 'I connect the shop floor, the field and the office through software that people actually use.',
      cta: 'Drill a borehole yourself ↗',
      path: 'PEOPLE → PROCESS → PLATFORM → GROUND',
      alt: 'Jayesh Kakkad · Software architect & systems thinker. Complex systems. Human impact. I connect the shop floor, the field and the office through software that people actually use. A slowly moving drawing of the connected system: an isometric block of ground with boreholes, a drilling rig in the rain, a machine tool with a camera, a lab, a server and a desk, joined by data lines. The rig drills a borehole and the core travels to the core box. Links to jayesh-kakkad.de, where you can drill a borehole yourself.',
    },
    system: {
      title: 'From device to software',
      stages: [
        ['Device', 'firmware · drivers'],
        ['Edge', 'video pipelines'],
        ['Platform', 'services · data'],
        ['Interface', 'web apps'],
      ],
      motion: 'A data pulse travels from stage to stage.',
    },
    build: {
      title: 'What I build',
      motion: 'Each area is drawn as a small exploded figure that comes apart and settles in turn.',
      items: [
        ['Platform Architecture', 'Secure industrial IoT platforms, edge device orchestration, distributed services and workflow integrations.', ['IoT', 'Edge', 'Distributed systems']],
        ['Embedded Engineering', 'Embedded Linux with Yocto and PTXdist, V4L2 and GStreamer video pipelines, software for ZynqMP and ARM.', ['Yocto', 'GStreamer', 'ZynqMP']],
        ['Full-Stack Development', 'Interfaces with SvelteKit, React and TypeScript; APIs and data with FastAPI, Node.js, PostgreSQL and Prisma.', ['SvelteKit', 'FastAPI', 'Docker']],
        ['Security Engineering', 'Threat modeling, secure development and practical testing with Burp Suite, Nessus, Wireshark and Kali.', ['OWASP', 'Threat modeling', 'Testing']],
      ],
    },
    activity: {
      title: 'GitHub activity',
      period: 'Last 12 months',
      asOf: 'as of',
      kpis: ['Commits in {year}', 'Commits · last 12 months', 'Commits this month', 'Active repositories'],
      chart: 'Commits per month · all repositories',
      partial: 'so far',
      languages: 'Top languages',
      other: 'Other',
      note: 'Counted across personal and organisation repositories with GitHub commit search; refreshed several times a day.',
      locale: 'en-GB',
    },
    work: {
      catalogue: 'View the full catalogue ↗',
      repositories: 'Browse repositories ↗',
      tileAlt: '{title} ({category}): the project’s exploded figure from the portfolio. Opens the project page on jayesh-kakkad.de.',
    },
  },
  de: {
    site: `${SITE}/de/`,
    hero: {
      eyebrow: 'Jayesh Kakkad · Softwarearchitekt mit Systemblick',
      title: ['Komplexe Systeme.', 'Für Menschen.'],
      lede: 'Ich verbinde Werkhalle, Außeneinsatz und Büro mit Software, die Menschen wirklich nutzen.',
      cta: 'Selbst eine Bohrung abteufen ↗',
      path: 'MENSCHEN → PROZESS → PLATTFORM → BAUGRUND',
      alt: 'Jayesh Kakkad · Softwarearchitekt mit Systemblick. Komplexe Systeme. Für Menschen. Ich verbinde Werkhalle, Außeneinsatz und Büro mit Software, die Menschen wirklich nutzen. Eine ruhig bewegte Zeichnung des verbundenen Systems: ein isometrischer Block Baugrund mit Bohrungen, ein Bohrgerät im Regen, eine Werkzeugmaschine mit Kamera, ein Labor, ein Server und ein Schreibtisch, verbunden durch Datenlinien. Das Bohrgerät teuft eine Bohrung ab, der Kern wandert in die Kernkiste. Führt zu jayesh-kakkad.de, wo sich selbst eine Bohrung abteufen lässt.',
    },
    system: {
      title: 'Vom Gerät zur Software',
      stages: [
        ['Gerät', 'Firmware · Treiber'],
        ['Edge', 'Videopipelines'],
        ['Plattform', 'Dienste · Daten'],
        ['Oberfläche', 'Web-Apps'],
      ],
      motion: 'Ein Datenimpuls wandert von Stufe zu Stufe.',
    },
    build: {
      title: 'Was ich entwickle',
      motion: 'Jeder Bereich ist als kleine Explosionszeichnung dargestellt, die nacheinander auseinanderfährt und sich wieder setzt.',
      items: [
        ['Plattformarchitektur', 'Sichere industrielle IoT-Plattformen, Orchestrierung von Edge-Geräten, verteilte Dienste und Integrationen.', ['IoT', 'Edge', 'Verteilte Systeme']],
        ['Embedded-Entwicklung', 'Embedded Linux mit Yocto und PTXdist, Videopipelines mit V4L2 und GStreamer, Software für ZynqMP und ARM.', ['Yocto', 'GStreamer', 'ZynqMP']],
        ['Full-Stack-Entwicklung', 'Oberflächen mit SvelteKit, React und TypeScript; APIs und Daten mit FastAPI, Node.js, PostgreSQL und Prisma.', ['SvelteKit', 'FastAPI', 'Docker']],
        ['Security Engineering', 'Bedrohungsmodellierung, sichere Entwicklung und Sicherheitstests mit Burp Suite, Nessus, Wireshark und Kali.', ['OWASP', 'Bedrohungsmodell', 'Tests']],
      ],
    },
    activity: {
      title: 'GitHub-Aktivität',
      period: 'Letzte 12 Monate',
      asOf: 'Stand',
      kpis: ['Commits {year}', 'Commits · letzte 12 Monate', 'Commits diesen Monat', 'Aktive Repositories'],
      chart: 'Commits pro Monat · alle Repositories',
      partial: 'bisher',
      languages: 'Häufigste Sprachen',
      other: 'Andere',
      note: 'Gezählt über persönliche und Organisations-Repositories mit der GitHub-Commit-Suche; wird mehrmals täglich aktualisiert.',
      locale: 'de-DE',
    },
    work: {
      catalogue: 'Zum vollständigen Katalog ↗',
      repositories: 'Repositories entdecken ↗',
      tileAlt: '{title} ({category}): die Explosionszeichnung des Projekts aus dem Portfolio. Öffnet die Projektseite auf jayesh-kakkad.de.',
    },
  },
};

// Selected work: the portfolio's own figures (src/assets/figures/<figure>-750.webp) and pages.
export const WORK = [
  {
    key: 'production', figure: 'production', path: 'work/production-planning/',
    en: ['Production Planning', 'Business software', 'Production, inspection, labels and traceability connected across the web, Android and ABAS ERP.'],
    de: ['Produktionsplanung', 'Unternehmenssoftware', 'Produktion, Prüfung, Etiketten und Rückverfolgbarkeit — verbunden über Web, Android und ABAS ERP.'],
  },
  {
    key: 'camera', figure: 'camera', path: 'projects/rotoclear-gmbh--rotoclear-desktop-app/',
    en: ['Rotoclear Camera Manager', 'Web & mobile', 'A multi-camera desktop application with live views, controls, local recordings and shared-workstation access.'],
    de: ['Rotoclear Camera Manager', 'Web & Mobil', 'Eine Desktop-Anwendung für mehrere Kameras mit Liveansichten, Steuerung, lokalen Aufzeichnungen und Zugriff an gemeinsam genutzten Arbeitsplätzen.'],
  },
  {
    key: 'dsp', figure: 'dsp', path: 'projects/jayeshkakkad-rotoclear--vintage-dsp-revival-lab/',
    en: ['Vintage DSP Revival Lab', 'Embedded & systems', 'A host-based exploration of the Blackfin ADSP-BF533, fixed-point DSP and reproducible development. Hardware integration is future work.'],
    de: ['Vintage DSP Revival Lab', 'Embedded & Systeme', 'Eine hostbasierte Erkundung des Blackfin ADSP-BF533, der Festkomma-Signalverarbeitung und reproduzierbarer Entwicklung. Die Hardwareanbindung ist ein späterer Schritt.'],
  },
  {
    key: 'annotate', figure: 'vision', path: 'projects/rotoclear-gmbh--rotoannotate/',
    en: ['RotoAnnotate', 'AI & vision', 'An annotation workflow combining vision-language model proposals, human review and learning from corrections.'],
    de: ['RotoAnnotate', 'KI & Bildverarbeitung', 'Ein Annotationsablauf, der Vorschläge eines Vision-Language-Modells, menschliche Prüfung und Lernen aus Korrekturen verbindet.'],
  },
];
