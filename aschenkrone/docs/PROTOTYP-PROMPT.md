# Prototyp-Prompt: „Aschenkrone – Die Salzminen“

Dieser Prompt lässt Claude Code den spielbaren Prototyp aus [`KONZEPT.md`](KONZEPT.md) bauen: ein vollständiger Lauf von ca. 15 Minuten durch drei prozedural erzeugte Ebenen bis zum Bosskampf, mit Beute, Stufenaufstiegen und der Kernmechanik „Glut = Mana = Licht“. Grafik und Sound entstehen vollständig im Code.

## So verwendest du ihn

1. Claude Code im Wurzelverzeichnis dieses Repositorys starten (lokal oder auf claude.ai/code).
2. Empfehlung: zuerst in den **Plan-Modus** wechseln (Shift+Tab), damit du den Plan vor dem Bauen prüfen kannst.
3. Kurzform eingeben:
   > Lies `aschenkrone/docs/KONZEPT.md` und `aschenkrone/docs/PROTOTYP-PROMPT.md` und setze den Prototyp-Auftrag aus dem Abschnitt „Der Prompt“ um.

   Alternativ den Block unten vollständig einfügen.
4. Der Auftrag ist in sechs Meilensteine geteilt; nach jedem wird committet. Endet eine Sitzung vorher, geht es weiter mit: *„Weiter mit dem nächsten offenen Meilenstein aus PROTOTYP-PROMPT.md.“*
5. Spielen: `cd aschenkrone && npm install && npm run dev`, dann die angezeigte Adresse im Browser öffnen.

---

## Der Prompt

````text
Du entwickelst den spielbaren Browser-Prototyp des Action-RPGs „Aschenkrone“. Ziel ist ein
vollständiger Lauf von 12–20 Minuten: drei prozedural erzeugte Ebenen der Salzminen, ein
Bosskampf, Beute, Stufenaufstiege – und die Kernmechanik „Glut = Mana = Licht“. Alles, auch
3D-Modelle, Texturen, Icons und Sound, erzeugst du selbst im Code.

# 0. Kontext
- Lies zuerst aschenkrone/docs/KONZEPT.md vollständig. Es ist die Referenz für Welt, Mechaniken,
  Gegner, Beute, Grafikstil, Technik und alle Zahlen (Abschnitt 15). Dieser Prompt legt den
  Umfang des Prototyps fest; bei Widersprüchen gilt dieser Prompt.
- Projektwurzel des Spiels ist aschenkrone/ mit eigenem package.json. Der Rest des Repositorys
  gehört zu anderen Projekten und wird nicht verändert.
- Arbeite die Meilensteine aus Abschnitt 6 nacheinander ab, ohne auf Rückfragen zu warten.
  Frage nur, wenn du wirklich blockiert bist. Triffst du eine Entscheidung, die vom Konzept
  abweicht, notiere sie mit Begründung in aschenkrone/docs/ENTSCHEIDUNGEN.md.

# 1. Harte Regeln
1. Keine externen Assets: keine Bild-, Audio-, 3D-Modell- oder Schriftdateien, keine CDNs,
   keine Netzwerkanfragen zur Laufzeit. Geometrie, Texturen, Icons, Partikel, Klänge und
   Atmosphäre entstehen zur Laufzeit im Code. Schriften: nur Systemschriften.
2. Eigenständige Welt: keine Namen, Figuren, Orte, Grafiken oder Klänge aus bestehenden Spielen.
3. Stack: TypeScript (strict), Vite, `three` als einzige Laufzeit-Abhängigkeit (WebGLRenderer,
   WebGL2). Dev-Abhängigkeiten: vitest, playwright. Kein UI-Framework – HUD und Menüs sind
   HTML/CSS über dem Canvas.
4. `npm run build` erzeugt einen statischen dist/-Ordner mit relativen Pfaden (base: './').
5. Simulation und Darstellung strikt trennen: src/world, src/game, src/combat und src/items
   importieren kein three.js. src/render und src/art lesen den Spielzustand und stellen ihn dar.
6. Zufall, der Welt, Gegner oder Beute bestimmt, kommt aus einem seeded RNG. Math.random nur für
   rein kosmetische Effekte.
7. Bezeichner und Kommentare auf Englisch; alle sichtbaren Texte auf Deutsch in src/i18n/de.ts.
8. Inhalte datengetrieben als typisierte Tabellen in src/data/ (Gegner, Fertigkeiten,
   Basisgegenstände, Affixe, Glutgeschmiedete, Ebenen).
9. Module möglichst unter ~400 Zeilen; lieber mehr kleine Dateien.
10. Keine Allokationen pro Frame in heißen Pfaden: Objekt-Pools für Partikel, Projektile,
    Schadenszahlen und Decals.

# 2. Umfang (Must-have)

Spielablauf
- Titelbildschirm „Klicke, um zu beginnen“ (der Klick startet auch das Audio), dann Ebene 1.
- Drei Ebenen Salzminen: 48×48, 56×56 und 64×64 Kacheln à 1 m. Ebene 3 enthält die Boss-Arena
  des Grubenvogts. Ausgang jeder Ebene ist ein Förderkorb (Interaktion → kurze Abblende →
  nächste Ebene).
- Tod → Todesbildschirm → Wiedereinstieg an der zuletzt entzündeten Glutschale (sonst am Start
  der Ebene) mit vollem Leben und 50 Glut. Stufe, Ausrüstung und der Zustand der Ebene bleiben.
- Sieg über den Boss → Siegbildschirm mit Statistik (Zeit, besiegte Gegner, Stufe, beste Beute).

Held: Aschenritter
- Prozedurales Modell mit Laterne am Gürtel; Animationen Idle, Gehen, Angriff, Fertigkeiten,
  Treffer, Tod (Konzept 12.4/12.5). Die angelegte Waffe ist sichtbar und ändert ihr Modell je
  Waffenbasis.
- Fertigkeiten genau nach Konzept 6.2: Glutschlag (LMB), Flammenwirbel (RMB), Schildsturm (1),
  Aschenschrei (2), Glutnova (3), Ausweichrolle (Leertaste), Heiltrank (Q).
- Stufen 1–10, XP-Kurve nach Konzept 15.3; Stufenaufstieg mit Lichtsäule, Klang und voller
  Heilung.

Laterne / Glut – vollständig nach Konzept Abschnitt 4
- Gewinn und Verlust, Lichtradius-Formel, die vier Zustände (Lodern, Glimmen, Dämmer,
  Finsternis) mit allen Wirkungen, Schattenbrut-Spawns, Bonus „geblendet“ im Licht.
- Glutschalen: per Klick entzünden (+50 Glut, Checkpoint, Tränke auf 3 auffüllen, eigenes Licht).
- Gegner außerhalb jeden Lichts sind nur als leuchtende Augenpaare sichtbar.

Gegner
- Aschling, Salzgräber, Kerzenmönch, Schattenbrut und Boss Grubenvogt mit drei Phasen –
  Verhalten nach Konzept 7, Werte nach Konzept 15.2, Gegnermix pro Ebene nach Konzept 9.2.
- KI-Zustandsautomat mit Rudelalarm; jeder Angriff hat sichtbares Ausholen, starke Angriffe
  zusätzlich einen roten Boden-Telegraph.
- Elites (1 auf Ebene 1, je 2 auf Ebene 2–3) mit 1–2 Affixen aus: Flink, Brennend, Lichtfresser,
  Rufend.

Beute
- Vier Seltenheiten; Slots: Waffe, Helm, Brust, Stiefel, Ring, Laterne.
- Waffenbasen Kurzschwert, Axt, Streitkolben, Zweihandhammer (Konzept 8.2), je eigenes Modell.
- Mindestens 16 Affixe mit Tiers (Konzept 8.3) und mindestens 4 glutgeschmiedete Gegenstände
  (Konzept 8.4), darunter die Vogtslaterne als garantierte Boss-Beute.
- Namen mit korrekter deutscher Deklination („Glühendes Kurzschwert des Bären“).
- Drop-Präsentation: Lichtsäule in Seltenheitsfarbe, Boden-Label (Alt zeigt alle), Klang je
  Seltenheit; Aufheben per Klick.
- Heiltränke als Drops (Konzept 15.1).
- Inventar (I): 8×5 Raster, Ausrüstungsslots, Anlegen per Drag & Drop und per Rechtsklick,
  Tooltip mit Vergleich (grün/rot), prozedural gezeichnete Icons.
- Charakterfenster (C): Leben, Schaden, Angriffstempo, Rüstung (mit Reduktion in %), Kritchance,
  Kritschaden, maximale Glut, Lichtradius, Lauftempo.

HUD nach Konzept 10.2
- Blutphiole (links), Laterne als SVG mit glutabhängiger Flamme (rechts), Fertigkeitsleiste mit
  Abklingzeit (conic-gradient) und Glutkosten, Trank-Ladungen, XP-Leiste, Minikarte mit Fog of
  War (Tab vergrößert), Gegnerleiste bei Hover (Elites mit Affixen, Boss mit Phasenmarken),
  schwebende Schadenszahlen, Ebenenanzeige, Pausenmenü (Esc) mit Lautstärkereglern und
  Qualitätsstufe (Niedrig/Hoch).

Kampfgefühl
- Alles aus Konzept Abschnitt 11 (Hitstop, Treffer-Blitz, Rückstoß, Screenshake,
  Schadenszahlen, Partikel, Decals, Telegraphs, Dissolve-Tod, Eingabepuffer, Animation Cancel).

Audio
- Alle Klänge und die Atmosphäre aus Konzept Abschnitt 13, per WebAudio synthetisiert und beim
  Start mit OfflineAudioContext vorberechnet. Musik ist nicht Teil des Prototyps.

# 3. Nicht im Prototyp
Stadt, Händler, Gold, weitere Klassen, Talentbaum, Glutrunen, Crafting, Musik, Gamepad,
Touch-Bedienung, Mehrspieler, Endgame. Speichern über einen Neuladen hinaus ist optional
(localStorage, nur wenn am Ende Zeit bleibt).

# 4. Technische Vorgaben
- Ordnerstruktur und Architekturprinzipien nach Konzept 14.2/14.3.
- Loop: fester Simulationsschritt 1/60 s mit Akkumulator (max. 5 Schritte pro Frame),
  interpoliertes Rendern. Hitstop hält nur die Simulation an.
- Kamera nach Konzept 14.5.
- Eingabe: Bodenpunkt per Strahl gegen die Ebene y = 0 (kein Mesh-Raycast). Gegner-Zielerfassung
  über den Bildschirmabstand zu projizierten Gegnerpositionen (großzügiger Radius). Gedrückt
  halten = weiterlaufen/weiterangreifen; Shift = im Stand angreifen; Eingabepuffer 150 ms.
- Bewegung und Pfade nach Konzept 14.4: A* mit Sichtlinien-Glättung für den Helden, Flussfeld
  für Gegner, Kreis-gegen-Gitter-Kollision, Separation, Wand-Ausblendung.
- Dungeon-Generator nach Konzept 9.2: seeded, Räume + Gänge mit Höhlenanteil, Konnektivität per
  Flood-Fill garantiert, Start und Förderkorb maximal weit auseinander, Platzierungsregeln für
  Glutschalen, Rudel, Elites, Truhen und Dekoration.
- Rendering:
  - InstancedMesh für Boden, Wände und wiederholte Requisiten.
  - Figuren: Teile pro Gelenk mit BufferGeometryUtils.mergeGeometries und Vertexfarben
    zusammenführen (≤ 6 Meshes pro Figur); Material pro Figur klonen (für den Treffer-Blitz).
  - Augen, Kerzenflammen und kleine Lichter als instanzierte, additive Sprites.
  - Lichtpool: genau 8 PointLights, beim Start erzeugt, nie hinzugefügt oder entfernt; Vergabe
    nach Priorität (Laterne > Boss > Glutschalen > Effekte) und Nähe. Freie Lichter: Intensität 0.
  - Post-Effekte: EffectComposer mit RenderPass, UnrealBloomPass (hohe Schwelle), eigenem Pass
    für Vignette, Farbkorrektur und Filmkorn, OutputPass. Qualität „Niedrig“: kein Bloom,
    Pixelratio 1.
- Ohne WebGL2 erscheint eine verständliche Fehlermeldung statt eines leeren Bildschirms.
- URL-Parameter für Entwicklung und Tests:
  - ?seed=<n>       reproduzierbare Welt (Standard: zufällig, wird im Debug-Overlay angezeigt)
  - ?floor=<1-3>    direkt zu einer Ebene springen
  - ?debug=1        Overlay (FPS, Draw Calls, Dreiecke, Gegnerzahl, Glut, Seed) und Tasten:
                    G Gottmodus · L Beute aller Seltenheiten · K alle Gegner töten ·
                    N nächste Ebene · F Flussfeld anzeigen · +/- Glut ändern
  - ?scene=gallery  Galerie: Held mit jeder Waffe, alle Gegner, Boss und Requisiten in Reihen auf
                    Steinboden, langsam drehend, beschriftet; darunter ein Raster aller Item-Icons
                    in allen Seltenheiten
  - ?shot=<name>    deterministische Screenshot-Szene (feste Seeds, feste Zeit); setzt
                    window.__shotReady = true, sobald das Bild steht

# 5. Grafik-Vorgaben
Halte dich an Konzept Abschnitt 12 (Stil, Palette, Werkzeugkasten, Animation, Licht-Setup,
Lesbarkeitsregeln). Zusätzlich:
- src/art/ enthält: palette.ts, materials.ts, textures.ts (fBm-/Worley-Rauschen → CanvasTexture:
  Steinboden mit Fugen und Salzflecken, Fels mit Salzadern, Holz, Glutrisse), kit.ts (Hilfen wie
  part, joint, box, cyl, cone, lathe, extrude, mergePerJoint), models/*.ts, icons.ts.
- Flat Shading, 5–8 Segmente: kantig und gewollt, kein glattes Plastik.
- Jedes Modell liefert ein Rig { root, joints, sockets }; Animation prozedural über Gelenkwinkel.
- Item-Icons: Canvas-2D-Zeichnungen aus Parametern der Basis (Klingenform, Griff, Kopf), gefärbt
  nach Material, Rahmen und Glühen nach Seltenheit; pro Gegenstand gecacht.
- UI: dunkles Eisen, schmale Goldrahmen, Pergament-Tooltips, Serifen-Systemschriften; alles
  CSS/SVG.

# 6. Vorgehen: Meilensteine
Nach JEDEM Meilenstein:
  a) npm run typecheck && npm test && npm run build – alles grün.
  b) npm run shots – Playwright speichert die Screenshot-Szenen als PNG (1280×720) in
     aschenkrone/shots/ (Ordner in .gitignore).
  c) Sieh dir jeden neuen Screenshot selbst an und prüfe ihn mit der Art-Review-Liste unten.
     Behebe, was durchfällt, und erzeuge die Screenshots neu.
  d) Commit mit der Nachricht „M<n>: <Kurzbeschreibung>“.

M1 – Fundament & Welt
  Vite-Projekt mit Skripten (dev, build, preview, typecheck, test, shots, check:assets), Loop,
  Input, RNG, Event-Bus, Dungeon-Generator mit Tests, Kachel-Rendering mit prozeduralen Texturen,
  Requisiten, Kamera, Lichtpool, Nebel, Post-Effekte, Held-Modell mit Idle und Gehen,
  Klick-Bewegung mit A*, Wand-Ausblendung, Galerie, Playwright-Setup.
  Shots: gallery, dungeon (Startraum, Glutschale brennt).

M2 – Kampf
  Modelle und KI für Aschling, Salzgräber und Kerzenmönch, Flussfeld, Separation, Glutschlag,
  Schaden/Rüstung/Krit, Leben, Heiltränke, Tod und Wiedereinstieg, vollständiges
  Treffer-Feedback (Konzept 11), Telegraphs, Projektile.
  Shot: combat (Held von 10+ Gegnern umringt, mitten im Schlag, Partikel und Zahlen sichtbar).

M3 – Laterne & Fertigkeiten
  Glut-System mit allen Zuständen, Lichtradius, Sichtbarkeit (Augen im Dunkeln), Schattenbrut,
  Glutschalen; alle Fertigkeiten und die Ausweichrolle mit Abklingzeiten; HUD (Phiole, Laterne,
  Fertigkeitsleiste, XP-Leiste).
  Shots: dark (Glut 10 %, Schattenbrut am Lichtrand, Augen im Dunkeln), skills (Flammenwirbel und
  Glutnova jeweils mitten im Effekt).

M4 – Beute
  Gegenstandsgenerator mit Tests, Drops und Präsentation, Inventar, Ausrüstung, Tooltips mit
  Vergleich, Icons, Charakterfenster, Werte-Aggregation, sichtbare Waffenwechsel, Elites mit
  Affixen.
  Shot: loot (Drops aller Seltenheiten mit Labels, offenes Inventar mit Tooltip).

M5 – Fortschritt & Boss
  XP und Stufen, drei Ebenen mit Förderkorb, Grubenvogt mit drei Phasen und Arena (vier
  Glutschalen), Titel-, Todes- und Siegbildschirm, Minikarte mit Fog of War.
  Shot: boss (Phase 2, Aschlinge, teils gelöschte Glutschalen).

M6 – Audio & Feinschliff
  Alle Klänge und die Atmosphäre, Mixer, Pausenmenü mit Reglern und Qualitätsstufe,
  Performance-Durchgang, Balancing-Durchgang (Lauf mit ?debug=1 durchspielen oder per
  Simulation prüfen, dass Zeit und Endstufe Konzept 15.5 entsprechen), README.md und CLAUDE.md.
  Shot: bench (60 Gegner, Flammenwirbel, Glutnova, Beute am Boden); das Shot-Skript schreibt
  renderer.info (Draw Calls, Dreiecke) in shots/bench.json.

Art-Review-Liste (für jeden Screenshot)
- Ist der Held sofort zu finden?
- Ist jeder Gegnertyp allein an seiner Silhouette erkennbar?
- Ist Glut-Orange ein Akzent (höchstens ~15 % sehr helle Bildfläche)? Ist das Bild düster, aber
  nicht schwarz – ist der erkundete Boden noch erkennbar?
- Wirken die Modelle kantig-gewollt statt kaputt: keine Lücken, kein Z-Fighting, nichts schwebt
  oder steckt im Boden?
- Sind die vier Seltenheitsfarben eindeutig unterscheidbar?
- Sind Telegraphs sofort als Gefahr erkennbar?
- Gehören alle HUD-Elemente erkennbar zusammen (Rahmen, Schrift, Farben)?

# 7. Abnahmekriterien
- [ ] cd aschenkrone && npm install && npm run dev startet das Spiel; npm run typecheck,
      npm test und npm run build laufen fehlerfrei.
- [ ] npm run check:assets bestätigt: keine Bild-, Audio-, Modell- oder Schriftdateien in src/,
      public/ und dist/; keine externen URLs im Bundle.
- [ ] Unit-Tests für: RNG-Determinismus; Dungeon-Generator (200 Seeds: alle begehbaren Kacheln
      verbunden, Start ≠ Ausgang, Mindestabstand eingehalten, Glutschalen vorhanden);
      Gegenstandsgenerator (Affixanzahl je Seltenheit, keine doppelten Affixgruppen, Werte im
      Tier-Bereich, gültige Slots); Schadensformel (Reduktion monoton steigend mit Rüstung,
      Deckel 75 %); XP-Kurve; Lichtradius; Glut-Zustandswechsel.
- [ ] Playwright-Smoke-Test: Seite lädt, Start-Klick, 10 s Spiel mit simulierten Klicks ohne
      Konsolenfehler; die Bildmitte ist nicht schwarz.
- [ ] Die Shots gallery, dungeon, combat, dark, skills, loot, boss und bench existieren und
      bestehen die Art-Review-Liste.
- [ ] bench: ≤ 400 Draw Calls bei 60 Gegnern mit Effekten.
- [ ] Ein vollständiger Lauf von Ebene 1 bis zum besiegten Grubenvogt ist möglich, dauert
      ca. 12–20 Minuten und endet etwa auf Stufe 7–8.
- [ ] Die Laterne ist spürbar: Der Radius ändert sich sichtbar mit der Glut, Dämmer erzeugt
      Schattenbrut, Gegner im Dunkeln sind nur als Augen sichtbar, Glutnova lässt die Welt dunkel
      werden.
- [ ] Alle vier Seltenheiten können droppen (Debug-Taste L); Anlegen verändert die Werte und bei
      Waffen das sichtbare Modell.
- [ ] Lokal ist der Titelbildschirm in < 3 s erreicht.

# 8. Abschluss
- aschenkrone/README.md: Start, Steuerung, URL-Parameter, Architekturüberblick, Anleitung zum
  Hinzufügen von Gegnern und Gegenständen.
- aschenkrone/CLAUDE.md: Befehle, harte Regeln (Abschnitt 1), Kurzfassung der Art-Regeln,
  Screenshot-Ablauf, Ordnerstruktur.
- Abschlussbericht im Chat: Was funktioniert, welche Abnahmekriterien erfüllt sind (und welche
  nicht, mit Grund), bekannte Probleme, Abweichungen vom Konzept, Vorschläge für die nächsten
  Schritte.
````

---

## Folge-Prompts nach dem Prototyp

Kurze Aufträge für die nächsten Sitzungen. Jeder setzt voraus, dass `aschenkrone/CLAUDE.md` existiert.

**1 · Spieltest-Feedback einarbeiten**
> Hier ist mein Feedback zum Prototyp: <Stichpunkte, gern mit Seed und Screenshot>. Ordne es nach Wirkung, setze die fünf wichtigsten Punkte um und belege jede Änderung mit einem Vorher-/Nachher-Screenshot.

**2 · Kampfgefühl schärfen**
> Überarbeite das Kampfgefühl: Prüfe alle Werte aus Konzept Abschnitt 11 im Code, ergänze fehlende Effekte und baue eine Testszene `?shot=feel`, die jede Fertigkeit gegen ein Rudel zeigt. Achte besonders darauf, dass Glutschlag und Glutnova sich deutlich unterscheiden.

**3 · Balancing-Simulation**
> Schreibe ein Node-Skript (`npm run sim`), das ohne Grafik 500 Läufe mit einem einfachen Bot-Helden simuliert und pro Ebene Zeit, Sterberate, Heldenstufe, Glutverlauf und Zeit im Dämmer ausgibt. Vergleiche mit Konzept 15.5 und schlage begründete Änderungen an `src/data/` vor.

**4 · Hub „Letzte Flamme“ und Speichern**
> Baue den Hub nach Konzept Abschnitt 3: Siedlung um die große Feuerschale, die vier Figuren als prozedurale Modelle mit kurzen Dialogen, Händlerin mit Tränken, Währung „Splitter“, Förderkorb hinab in die Minen. Ergänze Speichern in localStorage mit versioniertem Schema.

**5 · Glutrunen und Talentbaum**
> Implementiere Glutrunen (drei pro Fertigkeit, Konzept 6.3) und den Talentbaum des Aschenritters mit den Zweigen Bollwerk, Flamme und Zorn (je 8 Knoten), alles datengetrieben in `src/data/`. Oberfläche im bestehenden HUD-Stil.

**6 · Zweite Klasse: Lichtweberin** *(gestrichen, ENTSCHEIDUNGEN 69)*
> Füge die Lichtweberin hinzu (Konzept 6.1): Modell, sechs Fertigkeiten, Klassenwahl auf dem Titelbildschirm. Ihr Schaden skaliert mit dem Lichtradius. Erweitere die Galerie und die Shots.

**7 · Akt 2: Die versunkene Sonnenkathedrale**
> Baue Akt 2 nach Konzept 7.2 und 9.1: neues Tileset (Marmor, Buntglas, Wachs), symmetrischer Generator, drei neue Gegner, Bosskampf gegen die Wachsheilige. Prüfe jede neue Figur zuerst in der Galerie.

**8 · Veröffentlichen**
> Richte eine GitHub-Action ein, die `aschenkrone/` bei jedem Push auf main baut und auf GitHub Pages veröffentlicht. Ergänze im README einen Link zur gespielten Version.
