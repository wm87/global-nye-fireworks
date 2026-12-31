# 🎆 Global NYE Fireworks – Weltweites Silvester-Feuerwerk

[![CI & Deploy](https://github.com/wm87/global-nye-fireworks/actions/workflows/ci.yml/badge.svg)](https://github.com/wm87/global-nye-fireworks/actions/workflows/ci.yml)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-amber.svg)](LICENSE)

Silvester rund um den Globus: 24 Metropolen mit Live-Countdown in ihrer eigenen Zeitzone,
ein interaktiver 3D-Zeitzonen-Globus und für jede Stadt eine eigene Skyline, hinter der das Feuerwerk aufsteigt.

**Live:** <https://wm87.github.io/global-nye-fireworks/>

## Funktionen

- **Stadtansicht mit Skyline** – jede der 24 Städte wird prozedural mit ihren Wahrzeichen gezeichnet
  (z. B. Eiffelturm, Harbour Bridge und Opernhaus, Burj Khalifa, Spremberger Turm).
  Dazu Sternenhimmel, Mond, beleuchtete Fenster und Wasser mit Spiegelung; Reykjavík bekommt Polarlicht, San Francisco Nebel.
- **Feuerwerk hinter der Skyline** – acht Effekttypen (Päonie, Ring, Goldregen, Palme, Knistern, Glitzer, Doppelschale, Herz),
  Salven direkt von Wahrzeichen, Beleuchtung der Fassaden und Spiegelung im Wasser. Per Klick zündet man eigene Raketen.
- **Live-Countdown** – Ortszeit und Countdown pro Stadt über IANA-Zeitzonen; um Mitternacht startet automatisch das Finale.
  Die Jahreszahl passt sich von selbst an.
- **3D-Globus** – Zeitzonen-Streifen mit hervorgehobener Mitternachtszone, klickbare Stadt-Pins, Zoom per Mausrad, Pinch oder Tasten.
- **Ton** – synthetisch über die Web Audio API, ohne Audiodateien.
- **Offline-fähig nach dem Laden** – keine CDNs; Schriften, Texturen und Bibliotheken liegen im Build.

## Technik

| Bereich      | Werkzeug                                                    |
| ------------ | ----------------------------------------------------------- |
| UI           | React 19, TypeScript (strict)                               |
| Build        | Vite                                                        |
| Styling      | Tailwind CSS 3                                              |
| 3D           | Three.js (r128)                                             |
| 2D-Grafik    | Canvas 2D (Skylines, Partikel)                              |
| Qualität     | ESLint (typescript-eslint, react-hooks), Vitest             |
| CI/CD        | GitHub Actions → GitHub Pages                               |

## Loslegen

Voraussetzung: Node.js ≥ 22.12 (empfohlen: die Version aus `.nvmrc`).

```bash
npm install
npm run dev
```

| Befehl              | Zweck                                              |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Entwicklungsserver mit Hot Reload                  |
| `npm run build`     | Typprüfung und Produktions-Build nach `dist/`      |
| `npm run preview`   | Den Build lokal ansehen                            |
| `npm run lint`      | ESLint                                             |
| `npm run typecheck` | TypeScript ohne Ausgabe                            |
| `npm test`          | Unit-Tests (Vitest)                                |
| `npm run check`     | Alles, was auch die CI prüft                       |

## Projektstruktur

```text
src/
├── components/      React-Komponenten (Header, Globus, Filter, Karten, Stadtansicht)
├── data/cities.ts   Die 24 Städte mit Zeitzone, Koordinaten und Farbpalette
├── engine/
│   ├── skyline.ts   Skyline-Engine: Werkzeugkasten, Wahrzeichen, Städte, Himmel, Wasser
│   ├── fireworks.ts Feuerwerks-Show der Stadtansicht (drei Canvas-Ebenen)
│   ├── globe.ts     3D-Globus (Three.js)
│   └── thumbs.ts    Gecachte Skyline-Vorschaubilder für die Karten
├── hooks/           React-Hooks
└── lib/             Zeitlogik, Listenlogik, Ton (jeweils mit Tests, wo rein rechnerisch)
public/textures/     Erdtexturen für den Globus
```

Die Engines sind bewusst imperativ und ohne React geschrieben; die Komponenten binden sie über Refs und Effekte an.

### Eine Stadt hinzufügen

1. Eintrag in `src/data/cities.ts` ergänzen (IANA-Zeitzone, Koordinaten, Farben).
2. Optional eine Skyline in `DEFS` in `src/engine/skyline.ts` definieren. Ohne Eintrag wird eine generische Skyline verwendet.

## Deployment

Jeder Push auf `main` durchläuft die Pipeline in [`.github/workflows/ci.yml`](.github/workflows/ci.yml):
ESLint → TypeScript → Tests → Build → Veröffentlichung auf GitHub Pages. Schlägt ein Schritt fehl, wird nicht veröffentlicht.
Pull Requests werden geprüft, aber nicht veröffentlicht.

Einmalige Einrichtung im Repository: **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.

Der Build nutzt relative Pfade (`base: './'`), läuft also unter jedem Unterpfad ohne weitere Konfiguration.

## Lizenz und Quellen

Der Quellcode steht unter der [MIT-Lizenz](LICENSE).

Drittinhalte:

- Erdtexturen (`public/textures/`): NASA Blue Marble bzw. Topografie, übernommen aus den Beispieldaten von
  [three-globe](https://github.com/vasturiano/three-globe) (MIT).
- Schriften Inter und JetBrains Mono über [Fontsource](https://fontsource.org/) (SIL Open Font License 1.1).
- [Three.js](https://threejs.org/) (MIT), [React](https://react.dev/) (MIT), [Tailwind CSS](https://tailwindcss.com/) (MIT).
