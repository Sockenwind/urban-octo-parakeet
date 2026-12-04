# Aschenkrone – Die Salzminen

Spielbarer Prototyp eines düsteren Action-RPGs für den Browser. **Code, 3D-Modelle, Texturen, Icons und Sound entstehen vollständig zur Laufzeit im Code.** Es gibt keine einzige Bild-, Audio-, Modell- oder Schriftdatei.

Das Spiel beginnt in der Bergsiedlung **Letzte Flamme**: Händlerin, Schmiedin, Lampenmacher und Chronistin, in der Mitte die große Feuerschale. Der Förderkorb führt hinab in drei prozedural erzeugte Ebenen der Salzminen und zum Bosskampf gegen den Grubenvogt. Die Kernmechanik heißt **Glut = Mana = Licht**: Jede Fertigkeit verbraucht Glut und lässt die Laterne dunkler brennen. Im Dunkeln sieht man von den Gegnern nur noch die Augen, und es kommt Schattenbrut.

Konzept: [`docs/KONZEPT.md`](docs/KONZEPT.md) · Auftrag: [`docs/PROTOTYP-PROMPT.md`](docs/PROTOTYP-PROMPT.md) · Abweichungen: [`docs/ENTSCHEIDUNGEN.md`](docs/ENTSCHEIDUNGEN.md)

| Kampf | Dämmer | Flammenwirbel |
|---|---|---|
| ![Kampf](docs/bilder/combat.jpg) | ![Dämmer](docs/bilder/dark.jpg) | ![Flammenwirbel](docs/bilder/skills.jpg) |
| **Beute & Inventar** | **Der Grubenvogt** | **Galerie aller Modelle** |
| ![Beute](docs/bilder/loot.jpg) | ![Boss](docs/bilder/boss.jpg) | ![Galerie](docs/bilder/gallery.jpg) |
| **Letzte Flamme** | **Mutter Heddas Stand** | **Die Chronistin** |
| ![Letzte Flamme](docs/bilder/hub.jpg) | ![Händlerin](docs/bilder/hub-shop.jpg) | ![Gespräch](docs/bilder/hub-talk.jpg) |

## Starten

Voraussetzungen: Node.js 20 oder neuer und ein aktueller Browser mit WebGL2 (Chrome, Edge, Firefox, Safari).

```bash
cd aschenkrone
npm install
npm run dev          # Entwicklungsserver, Adresse wird angezeigt (meist http://localhost:5173)
```

**Eine einzige Datei:** `npm run build:single` erzeugt `dist-single/aschenkrone.html` mit allem Code und CSS eingebettet. Die Datei lässt sich weitergeben, per Doppelklick öffnen oder auf itch.io hochladen.

Statische Version: `npm run build` erzeugt `dist/` mit relativen Pfaden. Der Ordner läuft auf jedem Webserver, z. B. GitHub Pages oder itch.io. Mit `npm run preview` lässt er sich lokal ansehen.

## Spielstände

Das Spiel speichert automatisch: beim Betreten einer Ebene oder der Siedlung, beim Entzünden einer Glutschale, bei jedem Stufenaufstieg, einige Sekunden nach Änderungen an Beute, Ausrüstung oder Splittern und beim Verlassen der Seite. Auf dem Titelbildschirm stehen dann „Fortsetzen“ und „Neues Spiel“ (mit Rückfrage). Gespeichert werden Held, Inventar, Ausrüstung, Splitter, erreichte Ebenen, der Rückweg zur Glutschale und die Statistik. „Fortsetzen“ beginnt immer in der Letzten Flamme. Der Spielstand bleibt auch nach dem Sieg über den Grubenvogt erhalten.

## Die Letzte Flamme

- **Mutter Hedda** verkauft Ausrüstung und Heiltränke und kauft Beute an (Rechtsklick im Inventar, solange ihr Stand offen ist).
- **Oswin** verkauft Laternen. **Brann** und **die Chronistin** erzählen von der Mine; Umschmieden und Aufträge folgen später.
- **Splitter** sind die Währung. Gegner, Elites, der Boss und Truhen lassen sie fallen.
- Der **Förderkorb** fährt zu jeder erreichten Ebene. An jeder entzündeten Glutschale kann man heimkehren; der Korb bringt einen danach einmal dorthin zurück. Am Ende einer Ebene fragt der Korb: tiefer oder hinauf.
- In der Siedlung gibt es keine Kämpfe: Leben und Glut sind voll, Tränke werden auf drei aufgefüllt.

Technisch läuft alles über `src/platform/storage.ts` (im Browser `localStorage`, später im Desktop-Build eine Datei für Steam Cloud). Testläufe mit `?seed`, `?floor` oder `?debug` laden und überschreiben den Spielstand nicht.

## Intro

Beim ersten Start läuft nach dem Titelbildschirm ein etwa 54 Sekunden langes Intro: der Sturz der Sonne, die Siedlung Letzte Flamme, die Aschlinge in der Tiefe und der Laternenträger, dessen Laterne am großen Feuer entflammt. Es ist in Echtzeit mit den Modellen, Lichtern und Partikeln des Spiels inszeniert, der Soundtrack wird per WebAudio synthetisiert. Klick, Esc, Leertaste oder Enter überspringen es. Auf dem Titelbildschirm lässt es sich mit „Intro ansehen“ erneut abspielen.

Als Video: `npm run render:intro` rendert es Bild für Bild nach `media/aschenkrone-intro.mp4` (1280×720, 30 fps, H.264 + AAC). Dafür braucht es `ffmpeg` mit libx264. Einzelbilder zur Kontrolle: `node e2e/render-intro.mjs --stills 3,21,40` (nach `npm run build`).

## Steuerung

| Eingabe | Aktion |
|---|---|
| Linke Maustaste (halten) | Bewegen · Angreifen · Aufheben · Glutschale/Truhe/Förderkorb benutzen · mit Figuren sprechen (auch Klick auf den Namen) |
| Shift + Linksklick | Im Stand angreifen |
| Rechte Maustaste | Flammenwirbel (20 Glut) |
| 1 · 2 · 3 | Schildsturm · Aschenschrei · Glutnova |
| Leertaste | Ausweichrolle |
| Q | Heiltrank |
| Alt (halten) | Alle Beute-Labels zeigen |
| I · C | Inventar · Charakter |
| Tab | Große Karte |
| 1 – 9 | Antwort im Gespräch |
| Esc | Fenster schließen / Pausenmenü |
| Mausrad | Zoom |

**Tipps:** Mit Grundangriffen gewinnst du Glut zurück. Entzündete Glutschalen füllen Glut und Tränke auf und sind dein Wiedereinstiegspunkt. Die Glutnova verbraucht alles, danach stehst du im Dunkeln.

## URL-Parameter

| Parameter | Wirkung |
|---|---|
| `?seed=<n>` | reproduzierbare Welt (gleicher Seed = gleiche Ebenen, Gegner, Beute) |
| `?floor=<0-3>` | direkt auf eine Ebene springen (0 = Siedlung, 3 = Bossebene) |
| `?quality=low` | ohne Bloom, Pixelratio 1 |
| `?debug=1` | Overlay mit FPS, Draw Calls, Glut, Seed. Tasten: **G** Gottmodus · **L** Beute aller Seltenheiten · **K** alle Gegner töten · **N** nächste Ebene · **H** zur Siedlung · **F** Flussfeld anzeigen · **+/−** Glut ändern |
| `?scene=intro` | nur das Intro ansehen (`&capture=1`: Modus für das Video-Rendering) |
| `?intro=0` / `?intro=1` | Intro nie / immer zeigen (Standard: nur beim ersten Start) |
| `?scene=gallery` | Galerie: alle Modelle und alle Item-Icons nebeneinander |
| `?scene=gallery&weapons=1` | Waffenhaltung: jede Waffe im Stand, beim Ausholen und im Treffer (`&side=1` Seitenansicht, `&col=0…3` Nahaufnahme einer Waffe) |
| `?shot=<name>` | deterministische Screenshot-Szene: `dungeon`, `combat`, `dark`, `skills`, `nova`, `loot`, `boss`, `hub`, `hub-forge`, `hub-shop`, `hub-talk`, `hub-lift`, `bench` (Entwicklung: `telegraph`, `cutaway`, `hub-hedda`, `hub-chronistin`) |

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver |
| `npm run build` | statischer Build nach `dist/` |
| `npm run typecheck` | TypeScript-Prüfung (strict) |
| `npm test` | Unit-Tests (Vitest), inkl. Bot, der einen kompletten Lauf spielt |
| `npm run shots [-- name …]` | Screenshot-Szenen per Playwright nach `shots/` (`-- --docs` schreibt zusätzlich JPEGs nach `docs/bilder/`) |
| `npm run smoke` | Smoke-Test im Headless-Browser: Start, 10 s Eingaben, Audio-Pegel, Förderkorb |
| `node e2e/potion.mjs` | Regressionstest: Q trinkt einen Trank, egal wo die Maus steht (nach `npm run build`) |
| `npm run check:assets` | prüft: keine Asset-Dateien, keine externen URLs |
| `npm run sim [-- --sloppy]` | Balancing-Simulation über mehrere Seeds |
| `npm run render:intro` | Intro als MP4 rendern (`media/aschenkrone-intro.mp4`) |
| `node e2e/intro.mjs` | Test: Intro erscheint beim ersten Start, lässt sich überspringen, wird gemerkt |
| `node e2e/save.mjs` | Test: Speichern, Neuladen, Fortsetzen (in der Siedlung), Neues Spiel mit Rückfrage |
| `node e2e/hub.mjs` | Test: Siedlung – Namen anklicken, Gespräch, Kaufen, Verkaufen, Trank, Förderkorb hinab und wieder hinauf |
| `npm run e2e` | Build und alle Browser-Tests (Smoke, Spielstand, Siedlung, Trank) |
| `npm run check` | Typprüfung + Tests + Build + Asset-Prüfung |

Für `shots` und `smoke` braucht Playwright einen Chromium (`npx playwright install chromium`, falls noch keiner installiert ist).

## Architektur

```
src/
├─ main.ts        Einstieg: Spiel, Galerie (?scene) oder Screenshot-Szene (?shot)
├─ core/          fester Zeitschritt, Eingabe, seeded RNG (sfc32), Event-Bus, Heap, Mathe
├─ world/         Dungeon-Generator (BSP-Räume, Gänge, Höhlen), Siedlungskarte, Requisiten, A*, Flussfeld, Kollision, Fog of War
├─ game/          Spielzustand: Held, Gegner-KI, Boss, Glut/Licht, Beute, Projektile – kein three.js
├─ combat/        Schadensformeln
├─ items/         Gegenstandsgenerator, Werte-Aggregation, Inventar, Handel
├─ data/          Tabellen: Gegner, Fertigkeiten, Basisgegenstände, Affixe, Glutgeschmiedete, Ebenen, Balancing
├─ render/        three.js: Kamera, Lichtpool, Level, Figuren + Animation, Partikel, Decals, Telegraphs, Post-Effekte
├─ art/           Palette, Rauschen, Texturen, Modell-Baukasten, Modelle, Icons
├─ audio/         Klangrezepte (WebAudio), Mixer, Atmosphäre, Ereignis-Bindung
├─ cutscene/      Intro: Sets (Himmel, Berge, Dorf, Mine), Regie, Untertitel, Soundtrack
├─ ui/            HUD, Inventar, Tooltips, Charakter, Minikarte, Bildschirme, Schadenszahlen, Gespräche, Händler
└─ i18n/de.ts     alle sichtbaren Texte
```

**Prinzipien**

- **Simulation und Darstellung sind getrennt.** `game/`, `combat/`, `items/` und `world/` kennen kein three.js. Die Darstellung liest den Zustand und reagiert auf Ereignisse (`hit`, `death`, `nova` …). Deshalb laufen Tests und Bot-Simulationen ohne Browser.
- **Fester Zeitschritt** (1/60 s), interpoliertes Rendern. Hitstop hält nur die Simulation an.
- **Deterministisch:** Welt, Gegner, Beute und Kampf haben eigene seeded RNG-Ströme.
- **Datengetrieben:** Neue Inhalte sind meist nur Tabelleneinträge.
- **Grafik aus Code:** Modelle bestehen aus Grundkörpern. Pro Gelenk werden sie zu einer Geometrie mit Vertexfarben zusammengeführt (≤ 6 Draw Calls pro Figur). Ein gemeinsames Figurenmaterial liefert Flat Shading, Leuchten pro Vertex, Treffer-Blitz, Dunkelheit und Dissolve. Es gibt genau 8 Punktlichter, die verliehen statt erzeugt werden.

## Inhalte hinzufügen

**Gegner**
1. `src/data/enemies.ts`: Eintrag in `ENEMIES` (Werte, Verhalten `melee`/`ranged`/`shadow`, Angriff mit optionalem Telegraph oder Projektil). Typ in `EnemyTypeId` ergänzen.
2. `src/art/models/enemies.ts`: `buildXyz()` mit `FigureBuilder` (Gelenke `body`, `armL`, `armR`, optional `legL`/`legR`).
3. `src/render/actorViews.ts`: Builder in `BUILDERS` eintragen. Optional eine Angriffspose in `render/anim.ts`.
4. Name in `src/i18n/de.ts` (`T.enemies`). In Rudeln über `packMembers` in `data/enemies.ts` einsetzen.
5. In der Galerie (`?scene=gallery`) prüfen.

**Affix:** Eintrag in `src/data/affixes.ts` (Stat, Bereich, Slots) und Text in `T.affixes`. Neue Werte-Arten brauchen einen `StatKey` (`items/types.ts`) und eine Auswertung in `items/stats.ts`.

**Basisgegenstand:** Eintrag in `src/data/bases.ts` (Slot, Werte, `icon`, `tint`) und Name in `T.bases`. Neue Icon-Arten zeichnet `art/itemIcons.ts`.

**Glutgeschmiedeter Gegenstand:** Eintrag in `src/data/uniques.ts`, Name und Text in `T.uniques`. Den Effekt in der passenden Systemfunktion abfragen (`stats.uniques.has('…')`, z. B. in `game/heroActions.ts`).

**Ebene:** `src/data/floors.ts` (Größe, Rudel-Dichte, Rudel-Mix, Elites, Glutschalen, Truhen, `boss`).

## Stand

Alle sechs Meilensteine des Prototyp-Auftrags sind umgesetzt. Den Stand der Abnahmekriterien und die bekannten Grenzen beschreibt [`docs/ABNAHME.md`](docs/ABNAHME.md), Abweichungen vom Konzept [`docs/ENTSCHEIDUNGEN.md`](docs/ENTSCHEIDUNGEN.md). Danach kamen hinzu: Intro, Spielstände (V1) und die Siedlung Letzte Flamme mit Händlern, Splittern und Wegpunkten (V2). Den weiteren Weg beschreibt [`docs/FAHRPLAN.md`](docs/FAHRPLAN.md). Noch nicht enthalten: weitere Klassen, Talentbaum, Glutrunen, Umschmieden, Musik, Gamepad.
