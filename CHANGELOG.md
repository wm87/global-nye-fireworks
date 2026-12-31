# Änderungen

Das Format folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionierung [SemVer](https://semver.org/lang/de/).

## [Unveröffentlicht]

## [1.1.0] – 2026-12-31

### Neu

- Fünf weitere Städte mit eigener Skyline: Shanghai, Moskau, Istanbul, Rom und Los Angeles

### Geändert

- Die Zahl der Städte in der Kopfzeile kommt aus den Daten statt aus festem Text

## [1.0.0] – 2026-12-31

Erste Fassung als eigenständiges Projekt. Vorher bestand die Seite aus einer einzelnen HTML-Datei, die ihre Bibliotheken von CDNs lud.

### Neu

- Stadtansicht mit eigener Skyline für jede der 24 Städte: Wahrzeichen, Sternenhimmel, Mond, beleuchtete Fenster, Wasser mit Spiegelung oder Lichtermeer an Land
- Besondere Szenen: Polarlicht in Reykjavík, Nebel in San Francisco, Milchstraße über Kiritimati, Suchscheinwerfer in Las Vegas, Leuchtfeuer am Eiffelturm
- Feuerwerk hinter der Skyline, das die Fassaden beleuchtet und sich im Wasser spiegelt
- Acht Effekte: Päonie, Doppelschale, Ring, Goldregen, Palme, Knistern, Glitzer und Herz
- Salven direkt von Wahrzeichen und ein Finale auf Knopfdruck
- Countdown in der Stadtansicht mit den letzten zehn Sekunden und automatischem Finale um Mitternacht
- Skyline-Vorschau auf jeder Stadtkarte
- Ton mit Stereoposition, Druckwelle und Knistern
- Globus: Zoom per Mausrad, Pinch und Schaltflächen
- Unit-Tests für Zeitrechnung und Listenlogik
- Pipeline mit ESLint, TypeScript, Tests und Build; Veröffentlichung auf GitHub Pages nach jedem Merge
- Geschützter `main`-Branch und wöchentliche Aktualisierungsvorschläge durch Dependabot
- README mit Bildern und Architekturdiagrammen, dazu `CONTRIBUTING.md` und `SECURITY.md`

### Geändert

- Umbau auf React 19, TypeScript und Vite; Zeichnen und Animation liegen in eigenen Modulen ohne React
- Schriften, Three.js und Erdtexturen liegen im Build, die Seite lädt nichts mehr von fremden Servern
- Tempo des Feuerwerks hängt nicht mehr von der Bildwiederholrate des Monitors ab
- Der Globus pausiert, solange er verdeckt oder nicht im Bild ist
- Zeitzonen-Streifen des Globus sind um ihren Meridian zentriert und werden nur neu aufgebaut, wenn Mitternacht in die nächste Zone wandert
- Karten sind Schaltflächen und per Tastatur bedienbar
- Die Auflösung der Stadtansicht ist begrenzt, damit sie auch auf 4K-Bildschirmen flüssig bleibt

### Behoben

- Countdown lief nach den Neujahrstagen bis Ende Januar ins Negative
- Stadt-Pins auf der Rückseite des Globus ließen sich durch die Erde hindurch anklicken
- Ziehen am Globus öffnete eine Stadt, wenn die Maus über einem Pin losgelassen wurde
- Der Globus gab Geometrien, Materialien und Texturen nicht wieder frei
- Fehlte Three.js, brach das gesamte Skript ab; jetzt erscheint ein Hinweis und die Städte funktionieren weiter

[Unveröffentlicht]: https://github.com/wm87/global-nye-fireworks/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/wm87/global-nye-fireworks/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/wm87/global-nye-fireworks/releases/tag/v1.0.0
