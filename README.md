<div align="center">

<img src="public/favicon.svg" width="72" height="72" alt="">

# Global NYE Fireworks

**Silvester rund um den Globus: 29 Metropolen, jede mit eigener Skyline, Live-Countdown und Feuerwerk.**

[![CI & Deploy](https://github.com/wm87/global-nye-fireworks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/wm87/global-nye-fireworks/actions/workflows/ci.yml)
[![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](tsconfig.app.json)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](vite.config.ts)
[![Three.js r128](https://img.shields.io/badge/Three.js-r128-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-F59E0B)](#lizenz)

### [▶ Live-Demo öffnen](https://wm87.github.io/global-nye-fireworks/)

[![Startseite: 3D-Globus mit Zeitzonen-Streifen, Stadt-Markierungen und kleinen Feuerwerken](docs/showcase/startseite.jpg)](https://wm87.github.io/global-nye-fireworks/)

</div>

Die Seite zeigt, wo auf der Welt gerade das neue Jahr beginnt. Ein 3D-Globus hebt die Zeitzone hervor, in der es Mitternacht ist, und 29 Städte zählen in ihrer eigenen Ortszeit herunter. Ein Klick auf eine Stadt öffnet ihre Skyline bei Nacht, mit ihren Wahrzeichen, Spiegelung im Wasser und einem Feuerwerk, das dahinter aufsteigt. Die Jahreszahl passt sich von selbst an, die Seite funktioniert also jedes Jahr wieder.

> [!NOTE]
> Alle Skylines sind zur Laufzeit gezeichnet, nicht fotografiert: Es gibt keine Bilddateien der Städte, keine Audiodateien und keine Verbindung zu fremden Servern.

**Inhalt:** [Live-Demo](#live-demo) · [Funktionen](#funktionen) · [Schnellstart](#schnellstart) · [Architektur](#architektur) · [Entwicklung](#entwicklung) · [Veröffentlichung](#veröffentlichung) · [Grenzen](#grenzen) · [Lizenz](#lizenz)

## Live-Demo

**<https://wm87.github.io/global-nye-fireworks/>**

| So geht es                         | Das passiert                                                               |
| ---------------------------------- | -------------------------------------------------------------------------- |
| Stadtkarte oder Globus-Pin klicken | Die Stadtansicht öffnet sich mit Skyline und laufendem Feuerwerk           |
| In den Himmel klicken oder tippen  | Eine eigene Rakete steigt zu diesem Punkt auf                              |
| „Großes Finale!“                   | Trommelfeuer, Salven von den Wahrzeichen, Herzen, Goldregen, Silberglitzer |
| Globus ziehen, Mausrad oder Pinch  | Drehen und zoomen; „Nächste Mitternacht“ dreht zur aktuellen 00:00-Zone    |
| `Esc` oder „Zurück“                | Schließt die Stadtansicht                                                  |

Wer die Stadtansicht einer Stadt geöffnet hat, wenn dort Mitternacht schlägt, bekommt den Countdown der letzten zehn Sekunden und danach automatisch das Finale.

## Funktionen

**Stadtansicht mit Skyline**

Jede der 29 Städte hat eine eigene Szene mit ihren Wahrzeichen: Paris mit Eiffelturm, Arc de Triomphe, Invalidendom, Notre-Dame und Sacré-Cœur. Der Eiffelturm funkelt, sein Leuchtfeuer kreist, und Raketen starten auch von seinen Plattformen. Das Feuerwerk liegt auf einer eigenen Ebene hinter der Skyline, beleuchtet bei jeder Explosion die Fassaden und spiegelt sich im Wasser.

[![Paris bei Nacht: Finale über dem goldenen Eiffelturm, gespiegelt in der Seine](docs/showcase/paris.jpg)](https://wm87.github.io/global-nye-fireworks/)

<table>
<tr>
<td width="50%" valign="top">

**Sydney**

Harbour Bridge, Opernhaus und Sydney Tower. Raketen starten vom Brückenbogen und aus dem Hafen.

<img src="docs/showcase/sydney.jpg" alt="Sydney mit Harbour Bridge, Opernhaus und Feuerwerk">

</td>
<td width="50%" valign="top">

**New York**

One World Trade Center, Empire State Building, Chrysler Building, Brooklyn Bridge und Freiheitsstatue.

<img src="docs/showcase/new-york.jpg" alt="New York mit beleuchteten Wolkenkratzern und Feuerwerk">

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Reykjavík**

Hallgrímskirkja und Harpa vor dem verschneiten Esja, darüber Polarlicht.

<img src="docs/showcase/reykjavik.jpg" alt="Reykjavík mit Hallgrímskirkja unter Polarlicht">

</td>
<td width="50%" valign="top">

**Cottbus**

Oberkirche, Spremberger Turm, Staatstheater und Flutlichtmasten; am Horizont die Kühltürme der Lausitz. Statt Wasser ein Lichtermeer.

<img src="docs/showcase/cottbus.jpg" alt="Cottbus mit Oberkirche, Spremberger Turm und Staatstheater">

</td>
</tr>
</table>

**Karten mit Live-Countdown**

Jede Karte zeigt die Skyline ihrer Stadt als Vorschau, die Ortszeit und den Countdown. Städte, in denen schon gefeiert wird, tragen ein goldenes „LIVE“ und stehen vorn. Suchen, nach Region filtern und nach nächstem Feuerwerk, Ost → West oder Name sortieren.

[![Städtekarten mit Skyline-Vorschau, Ortszeit und Countdown](docs/showcase/karten.jpg)](https://wm87.github.io/global-nye-fireworks/)

- **Acht Feuerwerkseffekte:** Päonie, Doppelschale, Ring, Goldregen, Palme, Knistern, Glitzer und Herz
- **Salven von Wahrzeichen:** unter anderem Burj Khalifa, London Eye, Fernsehturm, CN Tower und Sky Tower
- **Besondere Szenen:** Polarlicht in Reykjavík, Nebel an der Golden Gate Bridge, Milchstraße über Kiritimati, Suchscheinwerfer in Las Vegas
- **3D-Globus:** Zeitzonen-Streifen je 15°, hervorgehobene Mitternachtszone, klickbare Pins, Mini-Feuerwerke
- **Ton:** Knall, Druckwelle und Knistern entstehen synthetisch über die Web Audio API, im Stereobild passend zur Position
- **Bedienung:** Karten und Schaltflächen sind per Tastatur erreichbar; bei „Bewegung reduzieren“ entfallen die Zieranimationen der Oberfläche

<details>
<summary><b>Alle 29 Städte und ihre Wahrzeichen</b></summary>

| Stadt          | Gezeichnet                                                                            |
| -------------- | ------------------------------------------------------------------------------------- |
| Kiritimati     | Atoll mit Palmen, Pfahlhütten und Versammlungshaus, Auslegerboote, Milchstraße        |
| Auckland       | Sky Tower, Harbour Bridge, Rangitoto, Segelboote                                      |
| Sydney         | Harbour Bridge, Opernhaus, Sydney Tower                                               |
| Tokio          | Tokyo Tower, Skytree, Fuji                                                            |
| Seoul          | N Seoul Tower auf dem Namsan, Lotte World Tower, Brücke über den Han                  |
| Shanghai       | Oriental Pearl Tower, Shanghai Tower, World Financial Center, Jin Mao Tower           |
| Singapur       | Marina Bay Sands, Singapore Flyer, Supertrees                                         |
| Bangkok        | Wat Arun, MahaNakhon, Tempeldächer und Chedi                                          |
| Mumbai         | Gateway of India, Taj-Mahal-Palace-Hotel, Bandra-Worli Sea Link                       |
| Dubai          | Burj Khalifa, Burj Al Arab, Dubai Frame, Riesenrad                                    |
| Moskau         | Basilius-Kathedrale, Spasski-Turm und Kremlmauer, Glockenturm Iwan der Große          |
| Istanbul       | Hagia Sophia, Blaue Moschee, Galataturm, Bosporus-Brücke                              |
| Kairo          | Pyramiden von Gizeh, Cairo Tower, Moschee mit Minaretten, Feluken auf dem Nil         |
| Kapstadt       | Tafelberg mit Wolkendecke, Lion's Head, Seilbahn, Stadion, Riesenrad                  |
| Cottbus        | Oberkirche, Spremberger Turm, Staatstheater, Branitzer Pyramide, Flutlicht, Kühltürme |
| Berlin         | Fernsehturm, Brandenburger Tor, Reichstag, Berliner Dom, Siegessäule                  |
| Rom            | Kolosseum, Petersdom, Engelsburg, Vittoriano, Pinien                                  |
| Paris          | Eiffelturm, Arc de Triomphe, Invalidendom, Notre-Dame, Sacré-Cœur                     |
| London         | Palace of Westminster mit Big Ben, London Eye, The Shard, Gherkin, Tower Bridge       |
| Reykjavík      | Hallgrímskirkja, Harpa, Esja, Polarlicht                                              |
| Rio de Janeiro | Cristo Redentor auf dem Corcovado, Zuckerhut mit Seilbahn, Feuerwerksflöße            |
| Buenos Aires   | Obelisk, Kongresspalast, Puente de la Mujer                                           |
| New York       | One WTC, Empire State Building, Chrysler Building, Brooklyn Bridge, Freiheitsstatue   |
| Toronto        | CN Tower, Rogers Centre, Toronto Islands                                              |
| Mexiko-Stadt   | Ángel de la Independencia, Torre Latinoamericana, Bellas Artes, Kathedrale, Vulkane   |
| Las Vegas      | Strat, Luxor mit Lichtstrahl, Sphere, High Roller, Eiffelturm-Nachbau                 |
| Los Angeles    | Hollywood-Schriftzug, Griffith Observatory, City Hall, Downtown, Palmen               |
| San Francisco  | Golden Gate Bridge im Nebel, Transamerica Pyramid, Salesforce Tower, Alcatraz         |
| Honolulu       | Diamond Head, Waikiki, Palmen, Feuerwerksflöße                                        |

</details>

## Schnellstart

Voraussetzung ist Node.js ab 22.12, empfohlen die Version aus [`.nvmrc`](.nvmrc).

```bash
git clone https://github.com/wm87/global-nye-fireworks.git
cd global-nye-fireworks
npm install
npm run dev
```

Danach läuft die Seite unter <http://localhost:5173>. Änderungen am Quelltext erscheinen ohne Neuladen.

> [!TIP]
> Zum Ausprobieren des Jahreswechsels reicht es, die Systemuhr kurz vor Mitternacht einer der Städte zu stellen. Die Seite rechnet ausschließlich mit der Uhr des Geräts.

## Architektur

```mermaid
flowchart LR
    subgraph React [React-Komponenten]
        direction TB
        A[App<br>Zustand, Sekundentakt] --> H[GlobeHero]
        A --> K[CityCard<br>SkylineThumb]
        A --> O[FireworkOverlay]
    end

    subgraph Engines [Engines ohne React]
        direction TB
        G[globe.ts<br>Three.js]
        T[thumbs.ts<br>Vorschau-Cache]
        F[fireworks.ts<br>Partikel, Show]
        S[skyline.ts<br>Szenen aller Städte]
    end

    subgraph Lib [Reine Logik, getestet]
        Z[time.ts<br>Zeitzonen, Countdown]
        L[cityList.ts<br>Filter, Sortierung]
    end

    H -->|Ref + Effekt| G
    K --> T --> S
    O -->|Ref + Effekt| F --> S
    F --> W[sound.ts<br>Web Audio]
    A --> Z
    A --> L
```

React hält nur den Zustand der Oberfläche. Alles, was pro Bild zeichnet, liegt in Engines ohne React: Sie bekommen ein DOM-Element, liefern ein Objekt mit Methoden zurück und räumen in `dispose()` oder `stop()` wieder auf. Die Komponenten binden sie über Refs und Effekte an. So rendert React nicht 60-mal pro Sekunde, und die Engines lassen sich unabhängig davon lesen.

Die Stadtansicht besteht aus drei übereinanderliegenden Canvas-Ebenen:

```mermaid
flowchart LR
    B[1 · Himmel<br>Sterne, Mond, Polarlicht<br>einmal gezeichnet] --> C[2 · Feuerwerk<br>Raketen, Partikel, Nachleuchten<br>jedes Bild] --> D[3 · Skyline<br>Gebäude, Wasser, Spiegelung, Lichter<br>jedes Bild neu zusammengesetzt]
```

Weil die Skyline über dem Feuerwerk liegt, verschwinden Raketen hinter Gebäuden. Ebene 3 setzt sich pro Bild aus der fertig gezeichneten Skyline, dem Lichtschein der Explosionen, der gespiegelten Feuerwerksebene sowie Warnlichtern und Scheinwerfern zusammen.

| Bereich    | Eingesetzt                                                 |
| ---------- | ---------------------------------------------------------- |
| Oberfläche | React 19, TypeScript 6 (strict), Tailwind CSS 3            |
| 2D-Grafik  | Canvas 2D ohne Bibliothek (Skylines, Partikel)             |
| 3D-Globus  | Three.js r128                                              |
| Ton        | Web Audio API                                              |
| Zeit       | `Intl.DateTimeFormat` mit IANA-Zeitzonen, keine Bibliothek |
| Build      | Vite 8                                                     |
| Qualität   | ESLint (typescript-eslint, react-hooks), Vitest            |
| Schriften  | Inter und JetBrains Mono, im Build enthalten               |

<details>
<summary><b>Projektstruktur</b></summary>

```text
src/
  App.tsx             Zustand der Seite: Suche, Filter, geöffnete Stadt, Ton
  components/
    Header.tsx          Kopfzeile mit UTC-Uhr und Ton-Schalter
    GlobeHero.tsx       Globus-Bereich mit Schaltflächen und Tooltip
    CityFilters.tsx     Suche, Sortierung, Regionen
    CityCard.tsx        Karte einer Stadt
    SkylineThumb.tsx    Skyline-Vorschau auf der Karte
    FireworkOverlay.tsx Vollbild-Stadtansicht
  data/cities.ts      die 29 Städte: Zeitzone, Koordinaten, Farbpalette
  engine/
    skyline.ts          Zeichen-Werkzeugkasten, Wahrzeichen, Städte, Himmel, Wasser
    fireworks.ts        Show der Stadtansicht: Raketen, Partikel, Lichtschein
    globe.ts            3D-Globus: Zeitzonen, Pins, Mini-Feuerwerke
    thumbs.ts           Warteschlange und Cache der Vorschaubilder
  hooks/useNow.ts     Uhrzeit im Sekundentakt
  lib/
    time.ts             Ortszeit, Countdown, Mitternachts-Längengrad (mit Tests)
    cityList.ts         Filtern und Sortieren der Städte (mit Tests)
    sound.ts            synthetischer Feuerwerks-Ton
public/textures/      Erdtexturen für den Globus
docs/showcase/        Bilder dieser README
```

</details>

<details>
<summary><b>Wie eine Skyline entsteht</b></summary>

Jede Stadt ist eine kurze Funktion in `DEFS` in [`src/engine/skyline.ts`](src/engine/skyline.ts). Sie zeichnet in einen Entwurfsraum von 1600 Einheiten Breite, dessen Grundlinie der Horizont ist und dessen y-Achse nach oben zeigt. Dadurch sieht die Szene auf jedem Bildschirm gleich aus; auf schmalen Geräten wird die Mitte gezeigt.

Die Reihenfolge ist immer dieselbe:

1. **Ferne:** Berge und eine blasse Stadt im Dunst.
2. **Stadt:** zufällige Hochhäuser mit beleuchteten Fenstern. Ein fester Startwert je Stadt sorgt dafür, dass sie bei jedem Aufruf gleich aussieht.
3. **Wahrzeichen:** eigene Zeichenroutinen in `LM`, zum Beispiel `LM.burj` oder `LM.opera`.
4. **Wasser oder Land:** Bei Wasser wird die fertige Skyline gespiegelt, gestaucht und zeilenweise leicht verschoben. An Land entsteht ein Lichtermeer mit Straßenzügen.
5. **Vordergrund:** Boote, Brücken, Bäume.

Wahrzeichen melden nebenbei an, was sich später bewegt: Warnlichter, Funkelpunkte, Scheinwerfer und Abschusspunkte für Raketen.

**Eine Stadt hinzufügen**

1. Eintrag in [`src/data/cities.ts`](src/data/cities.ts) ergänzen: IANA-Zeitzone, Koordinaten, Farben.
2. Optional eine Szene in `DEFS` anlegen. Ohne Eintrag erscheint eine allgemeine Skyline.

</details>

<details>
<summary><b>Wie der Countdown rechnet</b></summary>

`Intl.DateTimeFormat` zerlegt den aktuellen Zeitpunkt in die Wanduhrzeit der jeweiligen Zeitzone. Daraus ergibt sich der Abstand zum nächsten 1. Januar, 00:00 Uhr Ortszeit; Sommerzeit und halbe Stunden wie in Indien stimmen damit von selbst. Ab Mitternacht gilt eine Stadt 24 Stunden lang als feiernd, danach zählt sie zum nächsten Jahr.

Der Globus zeigt dagegen die Sonnenzeit: Die hervorgehobene Zone ist der 15°-Streifen, in dem es rechnerisch Mitternacht ist. Politische Zeitzonen weichen davon ab, deshalb kann eine Stadt schon feiern, während ihr Streifen noch nicht leuchtet.

</details>

## Entwicklung

| Aufgabe                        | Befehl               |
| ------------------------------ | -------------------- |
| Entwicklungsserver             | `npm run dev`        |
| Alle Prüfungen wie in der CI   | `npm run check`      |
| Stil und Fehler                | `npm run lint`       |
| Typen                          | `npm run typecheck`  |
| Tests                          | `npm test`           |
| Tests bei Änderungen           | `npm run test:watch` |
| Produktions-Build nach `dist/` | `npm run build`      |
| Build lokal ansehen            | `npm run preview`    |

Die Tests decken die Zeitrechnung und die Listenlogik ab, also die Teile, bei denen ein Fehler falsche Uhrzeiten oder eine falsche Reihenfolge bedeutet. Zeichnen und Animation sind nicht automatisch getestet, siehe [Grenzen](#grenzen).

Regeln für Beiträge stehen in [CONTRIBUTING.md](CONTRIBUTING.md), Änderungen im [CHANGELOG.md](CHANGELOG.md). Schwachstellen bitte wie in [SECURITY.md](SECURITY.md) beschrieben melden.

## Veröffentlichung

```mermaid
flowchart LR
    P[Pull Request] --> C{CI<br>Lint · Typen · Tests · Build}
    C -->|grün| M[Merge nach main]
    C -->|rot| X[kein Merge]
    M --> D[Deploy auf GitHub Pages]
```

`main` ist geschützt: Änderungen kommen nur über einen Pull Request hinein, und nur, wenn [die Pipeline](.github/workflows/ci.yml) grün ist. Nach dem Merge läuft sie erneut und veröffentlicht den Build auf GitHub Pages. Dependabot schlägt wöchentlich Aktualisierungen für npm-Pakete und Actions vor.

Der Build verwendet relative Pfade (`base: './'`) und läuft deshalb unter jedem Unterpfad ohne weitere Einstellung.

<details>
<summary><b>In einem eigenen Fork veröffentlichen</b></summary>

1. Repository forken.
2. Unter **Settings → Pages → Build and deployment** als Quelle **GitHub Actions** wählen.
3. Auf `main` pushen oder den Workflow unter **Actions** von Hand starten.

</details>

## Grenzen

- **Uhrzeit:** Alles hängt an der Uhr des Geräts. Geht sie falsch, stimmen Countdown und Mitternacht nicht.
- **Globus:** Er braucht WebGL. Ohne erscheint ein Hinweis, die Städte funktionieren weiter.
- **Flaggen:** Windows zeigt Flaggen-Emojis als Länderkürzel, etwa „DE“ statt der Flagge.
- **Ton:** Browser geben Ton erst nach einem Klick frei. Die Stadtansicht öffnet sich per Klick, dort ist er also sofort da.
- **Tests:** Es gibt keine Browsertests. Skylines, Feuerwerk und Globus wurden von Hand in Chromium geprüft, nicht in Firefox oder Safari.
- **Bewegung:** Das Feuerwerk selbst läuft auch bei „Bewegung reduzieren“ weiter; es lässt sich mit „Pause“ anhalten.
- **Sprache:** Die Oberfläche ist nur auf Deutsch.

## Lizenz

Der Quelltext steht unter der [MIT-Lizenz](LICENSE).

Für mitgelieferte Inhalte Dritter gelten deren Bedingungen: Erdtexturen aus NASA Blue Marble, übernommen aus den Beispieldaten von [three-globe](https://github.com/vasturiano/three-globe) (MIT). Schriften [Inter](https://rsms.me/inter/) und [JetBrains Mono](https://www.jetbrains.com/lp/mono/) über [Fontsource](https://fontsource.org/) (SIL Open Font License 1.1).
