# CLAUDE.md – Aschenkrone

Browser-Action-RPG (TypeScript, Vite, three.js). Referenzen: `docs/KONZEPT.md` (Design, Zahlen), `docs/PROTOTYP-PROMPT.md` (Auftrag), `docs/ENTSCHEIDUNGEN.md` (Abweichungen – neue Abweichungen dort mit Begründung eintragen).

Alle Befehle im Ordner `aschenkrone/` ausführen. Der Rest des Repositorys gehört zu anderen Projekten.

## Ziel: Steam

Das Spiel wird erst fertig gebaut und soll danach auf Steam erscheinen. Für **jede** Änderung gelten die Steam-Leitplanken L1–L9 in `docs/FAHRPLAN.md`. Die wichtigsten davon:
- Persistentes nur über `src/platform/storage.ts`, nie direkt über `localStorage`.
- Eingaben als Aktionen; nichts darf nur per Hover erreichbar sein (Gamepad kommt später).
- UI muss bei 1280×800 (Steam Deck) lesbar sein.
- Alle Texte in `i18n/de.ts` (lange Geschichtstexte in `i18n/deStory.ts`, Talente und Runen in `i18n/deHero.ts`, Schmiede und Fassungen in `i18n/deCraft.ts`, Erfolge in `i18n/deAchievements.ts`, glutgeschmiedete Gegenstände und Grundtypen in `i18n/deItems.ts`, Gespräche der Siedlung in `i18n/deNpcs.ts`, Glutschächte in `i18n/deShafts.ts`), **jeder auch auf Englisch** in der gleichnamigen `i18n/en*.ts` (der Typ `Texts` meldet fehlende Schlüssel). Importiert wird `T` aus `i18n` (`i18n/index.ts`), nie aus `de.ts`. `T` nie beim Laden eines Moduls auswerten (der Test sucht danach), Zahlen und Prozente über `T.num`/`T.pct`, Gegenstandsnamen nur über `itemName` (ENTSCHEIDUNGEN 79–80).
- Neue Fenster und längere Texte auch auf Englisch ansehen: `npm run shots -- <Szenen> --lang=en` schreibt `shots/<name>-en.png`.
- Erfolge als Daten (`data/achievements.ts`), ausgelöst über Ereignisse; IDs nie umbenennen.
- Neue Texte und Fenster auch bei kleinen Fenstern prüfen (`node e2e/layout.mjs`).

Der nächste offene Meilenstein steht in `docs/FAHRPLAN.md`.

## Befehle

```bash
npm run dev            # Entwicklungsserver
npm run check          # typecheck + test + build + check:assets  → vor jedem Commit grün
npm run shots          # alle Screenshot-Szenen nach shots/ (oder: npm run shots -- combat boss; auf Englisch: -- --lang=en; für Shop-Seiten: -- --size=1920x1080)
npm run smoke          # Headless-Smoke-Test (Start, Eingaben, Audio, Förderkorb)
npm run e2e            # alle Browser-Tests (Smoke, Spielstand, Siedlung, Tagebuch, Heldenbuch, Schmiede, Musik, Erfolge, Layout, Sprache, Trank, Akt 2, Schild, Glutschächte)
npm run sim            # Balancing-Bot über mehrere Seeds durch alle drei Akte (-- --sloppy = schwacher Spieler, --act1 / --act2, --nocraft / --noshop), meldet Tode je Ebene und Erfolge
npm run sim:shafts     # Bot in den Glutschächten: Helden vom Ende von Akt 3 (einmal gespielt, in .sim-heroes/), -- --minutes=60 --giveup=6 --why --fresh --seed=7
npm run tune           # Schwierigkeit: normaler + nachlässiger Bot unter mehreren Einstellungen (-- --cfg='[{"name":"x","dmg":1.1}]')
npm run render:trailer # 15-s-Gameplay-Trailer (1920×1080, Englisch) → media/; Einzelbilder: node e2e/render-trailer.mjs --every 15 --cuts 0,2
npm run render:cover   # Titelbilder für Shop-Seiten (630×500 und @2x) → media/cover-<name>.png
npm run judder         # Laufen mit gehaltener Maus: Gleichlauf von Kamera und Held (-- --hz 144 --jitter 2 --floor 2 --trace)
```

Playwright läuft mit Software-WebGL (SwiftShader). FPS sind dort bedeutungslos: Performance über `shots/bench.json` (`calls`, `cpuMsPerFrame`) beurteilen.

## Harte Regeln

1. **Keine Asset-Dateien:** keine Bilder, Klänge, Modelle, Schriften, CDNs oder Netzwerkzugriffe zur Laufzeit. Alles wird im Code erzeugt (`npm run check:assets` prüft das). Schriften: nur Systemschriften.
2. **Eigenständige Welt:** keine Namen, Figuren, Grafiken oder Klänge aus bestehenden Spielen.
3. **Laufzeit-Abhängigkeit nur `three`.** Kein UI-Framework: HUD und Menüs sind HTML/CSS (`src/ui/styles.css`).
4. **`src/world`, `src/game`, `src/combat`, `src/items` importieren kein three.js.** Die Darstellung reagiert auf Ereignisse von `game.bus`.
5. **Zufall, der die Welt oder Beute bestimmt, kommt aus `Rng`** (`game.rng.*`). `Math.random` nur für Kosmetik (Partikel, Tonhöhe).
6. **Bezeichner und Kommentare auf Englisch, sichtbare Texte auf Deutsch und Englisch** in `src/i18n/de*.ts` und `src/i18n/en*.ts`.
7. **Inhalte datengetrieben** in `src/data/`. Module unter ~400 Zeilen halten.
8. **Keine Allokationen pro Frame in heißen Pfaden:** Pools nutzen (Partikel, Sprites, Decals, Schadenszahlen, Gegner-Rigs).
9. **Tastenkürzel nie an die Mausposition koppeln:** `inp.overUi` sperrt nur Maustasten, `ui.blocking` (Vollbild-Overlays) sperrt alles.
10. **Lichtanzahl nie ändern:** Es gibt genau 8 PointLights im `LightPool`. Lichter anfordern, nicht erzeugen, sonst kompiliert three.js die Shader neu.
11. **GLSL:** `half`, `input`, `output` usw. sind reservierte Wörter. Nach Shader-Änderungen immer `npm run shots` ausführen, denn Shaderfehler zeigen sich nur dort (als Konsolenfehler).

## Art-Regeln (Kurzfassung von KONZEPT 12)

- Stil „Gotisches Low-Poly mit Glut“: Grundkörper mit 5–8 Segmenten, Flat Shading, Farben nur aus `art/palette.ts`. Leuchtende Teile bekommen `glow` am Bauteil.
- Figuren sind **modelliert** (ENTSCHEIDUNGEN 67–68): Je Gelenk verschmelzen Formen zu einem geschlossenen Teil (`art/sculpt.ts`, `art/sdf.ts`), ein `SkinnedMesh` und ein Draw Call je Figur, Rig `{ root, joints, sockets }`, Animation prozedural in `render/anim.ts`. Register `art/figureSpecs.ts`, Modelle `art/models/*Sculpt.ts` (die importieren nie `art/figures.ts`, sonst bündelt sich der Worker selbst). Gefertigtes (Werkzeug, Glas, Glocke, Kerzen) als harte Teile (`part`, `spike`, `lathe`). Vorstehende Kanten und Bänder mindestens zwei Zellen (`mesh.cell`) hoch, sonst zerfallen sie zu Sägezähnen. Dreiecksbudget in `tests/sculpt.test.ts`. Prüfen mit `?scene=gallery&portrait=<id,…>&turn=<rad>`. Requisiten und Förderkorb bleiben beim `FigureBuilder` (`art/kit.ts`).
- Waffen (`art/models/weapons.ts`): Griff im Ursprung, Klinge/Schaft entlang +z, Schneide bzw. Schlagfläche nach −y. Prüfen mit `?scene=gallery&weapons=1&side=1&col=<0-3>`. Der Held ist gespiegelt (`scale.x = -1`), damit die Waffe in der rechten Hand liegt.
- Lesbarkeit: Held immer auffindbar. Gegner an der Silhouette erkennbar. Glut-Orange ist Akzent (≤ ~15 % sehr helle Fläche). Im erkundeten Bereich kein reines Schwarz. Gefahr = Rot (`PAL.danger`) mit Füllanimation.
- Bloom-Fallen: Helle Materialien plus additive Effekte brennen aus. Treffer-Blitz ist relativ zur Materialfarbe (`uFlash`), Lichtsprites sparsam einsetzen.

## Intro-Workflow

- Zeiten und Untertitel stehen in `cutscene/introScript.ts` (Texte in `i18n/de.ts` → `T.intro`). Der Soundtrack in `cutscene/introAudio.ts` liest dieselben Zeiten.
- Nach Änderungen: `npm run build && node e2e/render-intro.mjs --stills 3,12.5,16,21,30,35,40.5,42,45,50.5` und die JPEGs in `shots/` ansehen. Danach `npm run render:intro` für das Video.
- Tests und Screenshots laufen mit `?intro=0`, sonst blockiert das Intro beim ersten Start.
- Das Dorf im Intro und die spielbare Siedlung teilen sich `villagePlan()` (`data/hub.ts`). Änderungen dort betreffen beide: Intro-Stills neu rendern.

## Screenshot-Workflow (nach jeder sichtbaren Änderung)

1. `npm run shots -- <betroffene Szenen>` (Szenen in `src/app/scenarios.ts`, Liste in `e2e/shots.mjs`).
2. PNGs in `shots/` mit dem Read-Tool ansehen und gegen die Art-Review-Liste aus `docs/PROTOTYP-PROMPT.md` prüfen.
3. Fehler beheben, neu aufnehmen. Neue Modelle zuerst in `?scene=gallery` prüfen (`src/app/gallery.ts`).
4. README-Bilder aktualisieren: `npm run shots -- gallery combat dark skills loot boss hub hub-shop hub-talk -- --docs`.

## Wo was liegt

| Thema | Datei(en) |
|---|---|
| Spielablauf, Reisen, Spawns, Debug-Befehle · Ebenen-/Hubaufbau · Handel | `game/game.ts` · `game/places.ts` · `game/trading.ts` |
| Glutschächte (Endgame nach der Wahl über die Krone): Ebenen, Stufen, Modifikatoren, Zufallsboss (Daten `SHAFT`) · Abstiege, Wirkung, Boss-Ausgang · Bestenliste (Logik · Profilspeicher · Fenster) · Texte | `data/shafts.ts` · `game/shafts.ts` · `game/leaderboard.ts` · `app/leaderboardStore.ts` · `ui/leaderboard.ts` · `i18n/deShafts.ts` |
| Siedlung: Plan (Häuser, Figuren, Requisiten) · Karte · Darstellung · Modelle | `data/hub.ts` · `world/hubMap.ts` · `render/hubView.ts` · `art/models/npcs.ts` |
| Gespräche, Förderkorb- und Heimkehr-Auswahl, Reise-Überblendung | `app/hubFlow.ts`, `app/gameApp.ts` (`travel`) |
| Händler: Preise, Sortiment · Fenster | `items/shop.ts`, `data/balance.ts` (`ECONOMY`, `potionPrice`) · `ui/shop.ts`, `ui/dialog.ts`, `ui/nameLabels.ts` |
| Schmiede (Brann) und Fassungen (Oswin): Daten · Regeln · Spiellogik · Fenster · Texte | `data/crafting.ts`, `data/fittings.ts` · `items/forge.ts` · `game/crafting.ts` · `ui/forge.ts`, `ui/lamp.ts` · `i18n/deCraft.ts` |
| Spielstand (Format, Migration) | `game/save.ts`, `app/saveSlot.ts` |
| Sprachen: `T` und `setLang` · Startsprache, gespeicherte Wahl · Knöpfe (Titel, Pausenmenü) · Wechsel (speichern, neu laden) · Gegenstandsnamen aus Teilen · Tests | `i18n/index.ts`, `i18n/types.ts` · `platform/language.ts` · `ui/screens.ts` (`langButtons`), `ui/pauseMenu.ts` · `app/gameApp.ts` (`changeLang`) · `items/itemGen.ts` (`itemName`) · `tests/i18n.test.ts`, `e2e/language.mjs` |
| Tagebuchseiten: Daten · Fundort · Aufheben/Abgabe · Fenster (J) · Texte | `data/pages.ts` · `world/pageSpot.ts` · `game/journal.ts` · `ui/journal.ts` · `i18n/deStory.ts` |
| Aufträge der Chronistin: Kette · Fortschritt/Belohnung · Dialog · Tracker | `data/quests.ts` · `game/quests.ts` · `app/hubFlow.ts` (`chronicler`) · `ui/hud.ts`, `ui/journal.ts` |
| Finale: Krone tragen oder zerbrechen (`chooseEnding`) · Fenster · Texte (Krone, Gespräche der Siedlung) | `game/places.ts` · `ui/screens.ts` (`crown`), `ui/ui.ts` · `i18n/deStory.ts` (`CROWN_TEXTS`), `i18n/deNpcs.ts` |
| Held: Bewegung/Absichten · Aktionen/Fertigkeiten | `game/heroSystem.ts` · `game/heroActions.ts` |
| Heldenaufstieg: Freischaltstufen · Talente (Daten · Lernen) · Glutrunen (Daten · Finden · Wirkung) · Heldenbuch (T) · Talent-Zeichen und Zweig-Fenster · Texte | `data/skills.ts` (`SKILL_UNLOCK`) · `data/talents.ts` · `game/talents.ts` · `data/runes.ts` · `game/runes.ts` · `game/runeEffects.ts` · `ui/heroBook.ts` · `art/talentIcons.ts`, `art/talentGlyphs.ts` · `i18n/deHero.ts` |
| Gegner-KI · Boss Akt 1 (Grubenvogt) · Boss Akt 2 (Wachsheilige) · Gegner Akt 3 (Leerenwandler, Sonnenreste, Gefallene) · Boss Akt 3 (Der Erloschene, Glutschalen als Waffe) · Geschosse, Gefahrenzonen, Wachs | `game/enemySystem.ts` · `game/boss.ts` · `game/saint.ts` · `game/coreFoes.ts` · `game/extinct.ts` · `game/projectiles.ts` |
| Elite-Affixe: Zahlen und ab welcher Ebene (`ELITE`) · Wirkung (Ruf, Fesseln, Bersten, Spalten, Schirm, Panzer) · Ankündigung in der Gegnerleiste · Ringe am Boden · Effekte | `data/enemies.ts` · `game/eliteSystem.ts` · `ui/hud.ts` · `render/gameView.ts` · `render/eliteFx.ts` |
| Glut, Licht, Schattenbrut | `game/glutSystem.ts` |
| Beute, Funken, Tränke | `game/lootSystem.ts` |
| Glutgeschmiedete: Daten und Zahlen (`UNIQUE_PARAMS`) · Wirkungen in Schlag, Wirbel, Schildsturm, Schrei, Nova, Rolle, Trank · Effekte · Texte | `data/uniques.ts` · `game/uniqueEffects.ts` (Werte in `items/stats.ts`) · `render/uniqueFx.ts` · `i18n/deItems.ts` |
| Gegenstände: Grundtypen (auch Schilde) · Affixe (blau schwächer: `affixRange`) · Erzeugung · Anlegen (Zweihand sperrt den Schild) · Werte (Block, `skillMult`) · Schild-Modelle · Tooltip-Vergleich | `data/bases.ts` · `data/affixes.ts` · `items/itemGen.ts` · `items/inventory.ts` · `items/stats.ts` · `art/models/shields.ts` · `ui/tooltip.ts` |
| Formeln & Startwerte, Beutemengen (`LOOT`, `ECONOMY`, ENTSCHEIDUNGEN 66) · Gegner- und Bosswerte (Schwierigkeit, ENTSCHEIDUNGEN 53; Akt 3 mit `EXTINCT` in `data/coreEnemies.ts`) · Rudel je Ebene | `data/balance.ts`, `combat/damage.ts` · `data/enemies.ts`, `data/coreEnemies.ts` · `data/packs.ts` |
| Ebenen: Zonen, Akte (`actOf`, `actStart`), Größen, Wegpunkte, Raum-Themen-Gewichte | `data/floors.ts` |
| Dungeon-Erzeugung · Raum-Themen (Säulen, Mittelstücke) · Kleindeko · Kathedrale (Räume, Säulen, Bänke, Fenster) · Kern (Höhlen, Schlote, Deko) · Layout-Typen | `world/dungeonGen.ts` · `world/rooms.ts` · `world/decor.ts` · `world/cathedral.ts` · `world/core.ts`, `world/coreDecor.ts` · `world/layout.ts` |
| Level-Darstellung, Wand-Ausblendung · Deko-Mesh und Raumlichter · Zonen-Farben | `render/levelView.ts` · `render/decorMesh.ts` · `render/zoneLook.ts` |
| Deko-Modelle (Stollen) · (Raum-Themen) · (Kathedrale) · (Kern) · Marmor/Quader-Texturen · Obsidian/Glut-Texturen | `art/models/props.ts` · `art/models/roomProps.ts` · `art/models/cathedralProps.ts` · `art/models/coreProps.ts` · `art/cathedralTextures.ts` · `art/coreTextures.ts` |
| Figuren: Register · Modelle (Held, Akt 1, Grubenvogt, Akt 2, Wachsheilige, Akt 3 `coreSculpt.ts`, Erloschener `extinctSculpt.ts`, Siedlung …) · Bauen in Workern · Modellierer (Felder, Vernetzung, Schattierung) · Bewegungen (allgemein · Akt 3) | `art/figureSpecs.ts` · `art/models/*Sculpt.ts` · `art/figures.ts`, `art/figureWorker.ts` · `art/sculpt.ts`, `art/sdf.ts`, `art/mesher.ts`, `art/shading.ts` · `render/anim.ts` · `render/coreAnim.ts` |
| Gameplay-Trailer: Schnitte und Autopilot · Film-Seite (`?film=trailer&cut=<k>`) · Tonmischung · Rendern · Titelbilder (`?film=cover`) | `app/trailer.ts` · `app/film.ts` · `audio/filmMix.ts` · `e2e/render-trailer.mjs` · `app/cover.ts`, `e2e/render-cover.mjs` |
| Screenshot-Szenen (Räume: `room-*`, Heldenaufstieg, Handwerk, Kathedrale: `room-nave` …, `cathedral`, `saint`) · Galerie (`?scene=gallery`, Akt 2: `&act=2`, Shot `gallery2`) | `app/scenarios.ts`, `app/roomScenarios.ts`, `app/heroScenarios.ts`, `app/craftScenarios.ts`, `app/cathedralScenarios.ts`, `app/eliteScenarios.ts` (`elite-armor`, `elite-burst`, `unique-wave`), `app/coreScenarios.ts` (Kern: `core`, `extinct`, `extinct-eclipse`, `crown`, `crown-end`, `crown-worn` …), `app/shaftScenarios.ts` (`shaft`, `shaft-lift`, `shaft-board`) · `app/gallery.ts` |
| Effekte aus Ereignissen | `render/fx.ts` (dazu `render/eliteFx.ts`, `render/uniqueFx.ts`, `render/coreFx.ts`) |
| Frame-Orchestrierung, Lichter · Kamera (fest auf dem Helden) | `render/gameView.ts` · `render/cameraRig.ts` |
| Eingabe → Absichten | `app/controller.ts` |
| Klänge · Mixer · Ereignis-Bindung | `audio/recipes.ts` · `audio/engine.ts` · `audio/gameAudio.ts` |
| Erfolge: Daten · Zähler aus `game.bus` · Profilspeicher · Einblendung und Liste · Texte | `data/achievements.ts` · `game/achievements.ts` · `app/achievementStore.ts` · `ui/achievements.ts` · `i18n/deAchievements.ts` |
| Musik: Tonart, Akkordfolgen, Rhythmus, Spannung (Daten) · Erzeugung · Spannung aus dem Spiel · Atmosphäre je Ort · Offline-Pegel und Hörproben | `data/music.ts` · `audio/music.ts` · `game/tension.ts` · `audio/ambience.ts` · `audio/preview.ts` |
| Intro (Zeitleiste, Kamera, Sets, Soundtrack) | `cutscene/introScript.ts`, `cutscene/intro.ts`, `cutscene/village.ts`, `cutscene/mineSet.ts`, `cutscene/terrain.ts`, `cutscene/introAudio.ts` |
