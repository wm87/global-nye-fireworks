# Mitwirken

1. Abhängigkeiten installieren: `npm install`
2. Entwicklungsserver starten: `npm run dev`
3. Änderung auf einem eigenen Branch umsetzen, bei Logik mit Test
4. `npm run check` ausführen (die einzelnen Befehle stehen in der [README](README.md#entwicklung))
5. Pull Request öffnen. `main` nimmt nur Pull Requests mit grüner CI an.

## Regeln

- **Was pro Bild zeichnet, gehört in `src/engine/`**, nicht in Komponenten. Engines kennen kein React; Komponenten binden sie über Refs und Effekte an und rufen beim Abbau `dispose()` oder `stop()` auf.
- **Zeitrechnung steht nur in `src/lib/time.ts`.** Komponenten und Engines rechnen nicht selbst mit Zeitzonen.
- **Skylines sind deterministisch.** Statisches Zeichnen in `skyline.ts` nutzt den Zufallsgenerator des Werkzeugkastens (`S.r`, `S.rr`, `S.pick`), nie `Math.random()`. Sonst sieht eine Stadt bei jedem Öffnen anders aus und Vorschau und Stadtansicht passen nicht zusammen.
- **Skylines werden im Entwurfsraum gezeichnet:** 1600 Einheiten breit, Grundlinie am Horizont, y nach oben. Wichtige Wahrzeichen liegen zwischen 430 und 1170, damit sie auch auf Telefonen im Hochformat zu sehen sind.
- **Keine Anfragen an fremde Server.** Schriften, Texturen und Bibliotheken liegen im Build; CDNs, Tracker und eingebettete Dienste kommen nicht hinzu.
- **Einen behobenen Fehler sichert ein Test ab**, der ohne die Korrektur fehlschlägt, sofern er in `src/lib/` liegt.
- **Three.js bleibt auf r128**, bis der Globus bewusst umgestellt wird. Neuere Versionen ändern Farben und Beleuchtung.
- Texte der Oberfläche und Kommentare sind deutsch, Bezeichner im Code englisch.

## Eine Stadt ergänzen

Die Schritte stehen in der README unter [Wie eine Skyline entsteht](README.md#architektur). Bitte nur Wahrzeichen zeichnen, die es an diesem Ort wirklich gibt, und die Stadt in der Tabelle der README nachtragen.
