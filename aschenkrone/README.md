# Aschenkrone – Die Salzminen

Spielbarer Prototyp eines düsteren Action-RPGs für den Browser. **Code, 3D-Modelle, Texturen, Icons und Sound entstehen vollständig zur Laufzeit im Code.** Es gibt keine einzige Bild-, Audio-, Modell- oder Schriftdatei.

Das Spiel beginnt in der Bergsiedlung **Letzte Flamme**: Händlerin, Schmiedin, Lampenmacher und Chronistin, in der Mitte die große Feuerschale. Der Förderkorb führt hinab in sechs prozedural erzeugte Ebenen der Salzminen (obere Stollen, Salzkavernen, tiefe Sohle) und zum Bosskampf gegen den Grubenvogt. Hinter seiner Halle beginnt **Akt 2**: sechs Ebenen der versunkenen Sonnenkathedrale (Vorhalle, versunkenes Schiff, Wachschor) mit Marmor, Buntglas und Wachs, bis zur Wachsheiligen am Altar. Unter dem Altar führt **Akt 3** in den Kern: vier Ebenen aus Obsidian und erstarrter Glut (Obsidianschlote, Sonnenherz) bis zum Thron des Erloschenen. Wer ihn besiegt, entscheidet über die Aschenkrone: tragen oder zerbrechen. Unterwegs liegen die Tagebuchseiten des verschollenen Hauers Jost, der Novizin Agnes und der Laternenträgerin Mareike, und die Chronistin vergibt Aufträge. Der Aschenritter lernt seine Fertigkeiten Stufe um Stufe, verteilt Talentpunkte in drei Zweigen und findet Glutrunen, die seine Fertigkeiten verändern. Die Schmiedin Brann zerlegt Beute und schmiedet einzelne Eigenschaften neu, der Lampenmacher Oswin setzt Fassungen in die Laterne. Die Kernmechanik heißt **Glut = Mana = Licht**: Jede Fertigkeit verbraucht Glut und lässt die Laterne dunkler brennen. Im Dunkeln sieht man von den Gegnern nur noch die Augen, und es kommt Schattenbrut.

**Sprachen:** Deutsch und Englisch. Das Spiel startet in der Sprache des Systems (sonst Englisch) und lässt sich auf dem Titel oben rechts oder im Pausenmenü umschalten; die Wahl wird gemerkt.

Konzept: [`docs/KONZEPT.md`](docs/KONZEPT.md) · Auftrag: [`docs/PROTOTYP-PROMPT.md`](docs/PROTOTYP-PROMPT.md) · Abweichungen: [`docs/ENTSCHEIDUNGEN.md`](docs/ENTSCHEIDUNGEN.md)

| Kampf | Dämmer | Flammenwirbel |
|---|---|---|
| ![Kampf](docs/bilder/combat.jpg) | ![Dämmer](docs/bilder/dark.jpg) | ![Flammenwirbel](docs/bilder/skills.jpg) |
| **Beute & Inventar** | **Der Grubenvogt** | **Galerie aller Modelle** |
| ![Beute](docs/bilder/loot.jpg) | ![Boss](docs/bilder/boss.jpg) | ![Galerie](docs/bilder/gallery.jpg) |
| **Säulenhalle der Sonnenkathedrale** | **Kampf im versunkenen Schiff** | **Die Wachsheilige** |
| ![Säulenhalle](docs/bilder/room-nave.jpg) | ![Kathedrale](docs/bilder/cathedral.jpg) | ![Wachsheilige](docs/bilder/saint.jpg) |
| **Die Obsidianschlote** | **Der Erloschene** | **Die Aschenkrone** |
| ![Kern](docs/bilder/core.jpg) | ![Erloschener](docs/bilder/extinct.jpg) | ![Krone](docs/bilder/crown.jpg) |
| **Letzte Flamme** | **Mutter Heddas Stand** | **Die Chronistin** |
| ![Letzte Flamme](docs/bilder/hub.jpg) | ![Händlerin](docs/bilder/hub-shop.jpg) | ![Gespräch](docs/bilder/hub-talk.jpg) |
| **Kapelle in den Salzkavernen** | **Tagebuchseite** | **Tagebuch & Aufträge** |
| ![Kapelle](docs/bilder/room-chapel.jpg) | ![Seite](docs/bilder/page-read.jpg) | ![Tagebuch](docs/bilder/journal.jpg) |
| **Talentbaum** | **Glutrunen** | **Neue Fertigkeit** |
| ![Talente](docs/bilder/herobook.jpg) | ![Runen](docs/bilder/herobook-runes.jpg) | ![Freischaltung](docs/bilder/unlock.jpg) |
| ![Schmiede](docs/bilder/forge.jpg) | ![Umschmieden](docs/bilder/forge-offer.jpg) | ![Fassungen](docs/bilder/lamp.jpg) |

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

Das Spiel speichert automatisch: beim Betreten einer Ebene oder der Siedlung, beim Entzünden einer Glutschale, bei jedem Stufenaufstieg, einige Sekunden nach Änderungen an Beute, Ausrüstung oder Splittern und beim Verlassen der Seite. Auf dem Titelbildschirm stehen dann „Fortsetzen“ und „Neues Spiel“ (mit Rückfrage). Gespeichert werden Held, Inventar, Ausrüstung (auch umgeschmiedete Eigenschaften und Laternen-Fassungen), Talente, Runenbuch, Splitter, Asche und Glutkerne, erreichte Ebenen, der Rückweg zur Glutschale, gefundene und abgegebene Tagebuchseiten, der Stand der Aufträge und die Statistik. „Fortsetzen“ beginnt immer in der Letzten Flamme. Der Spielstand bleibt auch nach dem Sieg über den Grubenvogt erhalten.

## Die Letzte Flamme

- **Mutter Hedda** verkauft Ausrüstung und Heiltränke und kauft Beute an (Rechtsklick im Inventar, solange ihr Stand offen ist). Ein Trank kostet 30 Splitter plus 4 je Heldenstufe; Beute bringt beim Verkauf wenig.
- **Brann, die Schmiedin** („Zur Esse“): Rechtsklick auf einen Gegenstand im Inventar oder am Körper legt ihn auf den Amboss.
  - *Zerlegen* gibt Asche, seltene und glutgeschmiedete Gegenstände auch Glutkerne, aber keine Splitter. Ein Knopf zerlegt alle gewöhnlichen und magischen Gegenstände im Inventar auf einmal.
  - *Umschmieden* würfelt **eine** Eigenschaft neu. Welche, wählt man beim ersten Versuch, danach bleibt es diese. Brann legt zwei neue Eigenschaften vor; man nimmt eine oder behält die alte. Die neuen Werte liegen im Bereich der Gegenstandsstufe, besser als ein perfekter Fund wird nichts. Jeder Versuch kostet mehr (Asche, Splitter, bei seltenen und glutgeschmiedeten Gegenständen Glutkerne). Glutgeschmiedete Wirkungen bleiben unberührt.
- **Oswin, der Lampenmacher**, verkauft Laternen und setzt **Fassungen** in die getragene Laterne („Laterne fassen“). Jede Fassung ist eine Abwägung, etwa *Weite Linse* (+2 m Licht, die Glut verfällt 50 % schneller) oder *Rauchglas* (Schattenbrut kommt seltener, −1 m Licht). Sechs Fassungen, die tieferen ab Ebene 2 bis 5; beim Wechsel geht die alte verloren.
- **Die Chronistin** vergibt eine Kette von sechzehn Aufträgen, sechs in Akt 1 (Ebene 2 erreichen, zwei Seiten bringen, zwölf Kerzenmönche, Ebene 5, vier Gezeichnete, der Grubenvogt), fünf in Akt 2 (Ebene 8, fünfzehn Glasengel, sechs Glockenträger, Ebene 11, die Wachsheilige) und fünf in Akt 3 (Ebene 14, zwölf Leerenwandler, sechs Gefallene, Ebene 15, der Erloschene), und nimmt Tagebuchseiten an. Beides bringt Splitter und Erfahrung, manche Aufträge zusätzlich einen seltenen Gegenstand oder eine Glutrune. Ein „!“ über ihrem Namen zeigt, dass etwas wartet. Gegen Splitter (10 je Stufe) schreibt sie die Geschichte des Helden neu: Alle Talentpunkte werden wieder frei.
- **Splitter** sind die Währung. Gegner, Elites, der Boss und Truhen lassen sie fallen, dazu kommen Aufträge und Seiten. Sie reichen nicht für alles: Tränke, Ausrüstung, Umschmieden und Fassungen konkurrieren.
- Der **Förderkorb** fährt zu den erreichten Wegpunkten (Ebene 1, 3 und 5, nach dem Grubenvogt auch 7, 9 und 11, nach der Wachsheiligen 13 und 15). An jeder entzündeten Glutschale kann man heimkehren; der Korb bringt einen danach einmal dorthin zurück. Am Ende einer Ebene fragt der Korb: tiefer oder hinauf.
- In der Siedlung gibt es keine Kämpfe: Leben und Glut sind voll, Tränke werden auf drei aufgefüllt.
- Man hört den Wind über der Palisade, das große Feuer (lauter, je näher man steht) und Branns Hammer auf dem Amboss, im Takt seiner Schläge.

## Musik

Die Musik entsteht während des Spiels, per WebAudio, in phrygisch d: langsame Flächen folgen einer Akkordfolge je Ort, darüber einzelne Glockentöne, manchmal eine kurze absteigende Figur. In der Siedlung klingt sie wärmer (B- und F-Dur), in der Mine dunkler (der Halbton d–es), in der Kathedrale wie eine langsame Hymne (lange Akkorde, mehr Glocken, 72 Schläge pro Minute), im Kern tief und schwer (66 Schläge pro Minute, dunkle Akkorde), beim Boss drängender (96 statt 80 Schläge pro Minute, Akkordwechsel alle sechs Sekunden, metallische Schläge), beim Erloschenen eigene, langsamere Bossmusik. In der Kathedrale ersetzen kalte Hallenluft, ein Summen von Stimmen und eine ferne Glocke den Höhlenwind und die Wassertropfen; im Kern grollt der Berg, Dampf zischt, und ab und zu bebt es in der Ferne. Jagen Gegner den Helden, blenden Trommeln und ein tiefer Puls ein, je mehr Gegner, desto lauter; nach dem Kampf klingen sie in einigen Sekunden aus. Erlischt die Laterne, wird die Musik dünn und dunkel, und der Herzschlag tritt nach vorn. Im Pausenmenü hat die Musik einen eigenen Regler.

## Erfolge

51 Erfolge, etwa *Erste Asche*, *Zeichenbrecher* (zehn Elitegegner), *Im Dunkeln* (25 Gegner in völliger Finsternis), *Josts Tagebuch* (alle Seiten der Salzminen in einem Spiel), *Volles Runenbuch*, *Unversehrt* (der Grubenvogt ohne einen Tod im Spiel), *Eilige Schicht* (unter 45 Minuten) und für Akt 2 etwa *Scherbenlese* (40 Glasengel), *Agnes' Kerze* (alle Seiten der Kathedrale) oder *Ungeweiht* (die Wachsheilige ohne einen Tod), für Akt 3 etwa *Schattenfang* (40 Leerenwandler), *Mareikes Ordensbuch* (alle Seiten des Kerns) oder *Ungebrochen* (der Erloschene ohne einen Tod) und für die Glutschächte *Schachtgänger*, *Tiefe Schächte* und *Bodenlos* (Tiefe eines Abstiegs), *Schachtjäger* (drei Bosse dort) und *Rasender Abstieg* (Glutschacht 5 in höchstens 15 Minuten). Vier Erfolge sind verborgen. Wird einer freigeschaltet, erscheint oben rechts eine Karte mit Glockenklang. Die Liste mit Fortschritt öffnet sich im Pausenmenü und auf dem Titelbildschirm über „Erfolge“. Erfolge gehören zum Profil, nicht zum Spielstand: Ein neues Spiel behält sie. Ein Durchgang durch Akt 1 schaltet etwa zwei Drittel frei.

## Die Mine

- **Akt 1, sechs Ebenen in drei Zonen:** obere Stollen (1–2), Salzkavernen (3–4), tiefe Sohle (5–6, Halle des Grubenvogts). Jede Zone hat eigene Farben und eigene Raumarten: Lager, Lager der Hauer, Kapelle, Kristallgrotte, Lorenhalle, Beinhaus, Säulenhalle, eingestürzte Kammer.
- **Akt 2, die versunkene Sonnenkathedrale:** Vorhalle (7–8), versunkenes Schiff (9–10), Wachschor (11–12, Altar der Wachsheiligen). Gebaute, spiegelsymmetrische Hallen statt Höhlen: Marmor-Schachbrettboden, Quadermauern, Säulenreihen, Bänke vor dem Altar, Sarkophage, leuchtende Buntglasfenster, Wachspfützen. Neue Gegner: *Wachsgeweihte* (Feuer macht sie langsam), *Glasengel* (Splitter prallen von Wänden ab), *Glockenträger* (Glockenschlag betäubt). Die **Wachsheilige** gießt Wachs und lässt Kerzen regnen; ab der zweiten Phase erlöschen die Glutschalen, Wachs kriecht vom Rand herein, und nur entzündete Glutschalen schmelzen es. Beute ab Stufe 12: stärkere Grundtypen und eine vierte Affixstufe.
- **Akt 3, der Kern:** Obsidianschlote (13–14), Sonnenherz (15–16, Thron des Erloschenen). Organische Höhlen aus Obsidian und erstarrter Glut, darin schwebende Asche. Neue Gegner: *Leerenwandler* (versinken im Dunkeln und steigen nahe beim Helden wieder auf, eine helle Laterne hält sie auf Abstand), *Sonnenreste* (explodieren und reißen andere Gegner mit) und *Gefallene Aschenritter* (frühere Laternenträger mit Schild und Ansturm). **Der Erloschene** saugt die Laterne aus und nimmt im Dunkeln kaum Schaden; nur nahe einer brennenden Glutschale liegt er offen. Steht er neben einer, kann der Ritter sie gegen ihn bersten lassen. Ab der zweiten Phase löscht er die Schalen, in der dritten alle zugleich. Beute ab Stufe 18: Obsidian- und Ritter-Grundtypen und das *Herz des Erloschenen*.
- **Tagebuchseiten:** 32 Seiten, zwei je Ebene; das Tagebuch schaltet zwischen den Akten um. Pro Besuch liegt höchstens eine auf der Ebene, meist in einer abgelegenen Sackgasse (auf der Karte ein heller Punkt). Beim Aufheben wird sie vorgelesen, danach steht sie im **Tagebuch (J)**.
- Jede Fahrt hinab erzeugt neue Ebenen, die zweite Seite einer Ebene findet man also beim nächsten Besuch.
- **Elites** tragen ein oder zwei von neun Affixen, die Ebene für Ebene hinzukommen: *Flink* und *Brennend* ab Ebene 1, *Lichtfresser* (saugt Glut), *Rufend* (ruft Aschlinge) und *Gepanzert* (hält Schläge von vorn ab) ab 2, *Spaltend* (zerfällt in Kopien) und *Berstend* (birst nach dem Tod) ab 3, *Fesselnd* (Salzketten verlangsamen) ab 4, *Schirmend* (schützt die Gegner um sich) ab 5. Bemerkt ein Elite den Helden, kündigt die Gegnerleiste seinen Namen und jedes Affix mit seiner Wirkung an; unter ihm liegt ein Ring je Affix in dessen Farbe.
- **Schwierigkeit:** Die Gegner werden mit jeder Ebene deutlich gefährlicher, Elites und der Grubenvogt besonders. Ohne Heiltränke kommt man nicht durch, Händler und Schmiede lohnen sich. Wer stirbt, steht an der letzten Glutschale wieder auf; sie füllt die Tränke auf 3 auf. Der Grubenvogt heilt sich dann allerdings vollständig. Nach seinem Sieg endet Akt 1: Der Weg hinab zur Kathedrale ist offen, oder es geht zurück in die Siedlung. Jeder Akt ist härter als der vorige.

## Die Glutschächte

Wer die Aschenkrone zerbricht, findet unter dem Thron die **Glutschächte**, das Endgame. Der Förderkorb in der Siedlung bietet dann „Hinab in die Glutschächte (neuer Abstieg)“: Jede Fahrt beginnt einen neuen Abstieg auf Glutschacht 1, Ebene um Ebene ohne Ende. Jede Ebene ist eine Zone aus einem der drei Akte mit deren Rudeln und einem Gast-Rudel aus einem anderen Akt; die Gegner beginnen auf Stufe 20 und steigen eine Stufe je Ebene. Alle fünf Ebenen wartet ein zufälliger Boss (Grubenvogt, Wachsheilige oder Erloschener, an Leben und Schaden einander angeglichen); nach seinem Fall öffnet sich dort der Weg hinab.

Auf jeder Ebene lasten **Modifikatoren**, anfangs einer, alle vier Ebenen einer mehr, höchstens vier: *Gierige Glut* (Glut verfällt doppelt so schnell), *Gehetzt* (Gegner +30 % Tempo), *Nur Elites* (jedes Rudel sind zwei Elites), *Zäh* (+40 % Leben), *Grimmig* (+25 % Schaden), *Trübes Licht* (Lichtradius −2 m), *Kalte Schalen* (Glutschalen füllen keine Tränke) und *Brutnest* (Schattenbrut doppelt so oft). Beim Betreten nennt eine Zeile je Modifikator seine Wirkung, oben rechts stehen ihre Namen unter der Uhr des Abstiegs, und der Förderkorb am Ende einer Ebene sagt, was auf der nächsten lastet. Die **Beute** wächst mit der Tiefe und mit jedem Modifikator, seltene und glutgeschmiedete Funde werden häufiger.

Die Uhr läuft nur auf den Ebenen der Schächte. Wer fällt, steht an der letzten Glutschale wieder auf, verliert aber Zeit. Die **Bestenliste** hält die zehn tiefsten Abstiege fest, bei gleicher Tiefe die schnellsten, mit Stufe und Tag; sie öffnet sich am Förderkorb, im Pausenmenü und auf dem Titelbildschirm und gehört wie die Erfolge zum Profil. Die Ebenen der drei Akte erreicht der Förderkorb dann über „Zu einer Ebene der drei Akte“.

## Heldenaufstieg

- **Fertigkeiten nach Stufe:** Glutschlag und Ausweichrolle ab Stufe 1, Flammenwirbel ab 2, Schildsturm ab 4, Aschenschrei ab 6, Glutnova ab 8. Gesperrte Felder zeigen ihre Stufe; beim Erlernen erscheint eine Karte über der Leiste.
- **Talentbaum** (Heldenbuch, **T**): ein Punkt pro Stufe. Drei Zweige – *Bollwerk* (Leben, Rüstung, Schildsturm, Aschenschrei), *Flamme* (Glut, Brand, Flammenwirbel, Glutnova), *Zorn* (Waffenschaden, kritische Treffer, Tempo) – mit je vier Reihen zu zwei Talenten. Eine Reihe öffnet sich mit 3, 6 bzw. 9 Punkten in den Reihen darüber. Ganz unten wartet je Zweig die Wahl zwischen zwei Schlusssteinen, etwa *Letzte Bastion* (ein tödlicher Treffer lässt dich mit 1 Leben stehen) oder *Aschenphönix* (die Glutnova gibt Glut zurück und heilt). Jeder Zweig steht wie ein schmales Kirchenfenster unter seinem Glasbild; jedes Talent hat ein eigenes Zeichen in einem Medaillon, dessen Ring die Ränge zeigt, und eine leuchtende Achse zeigt, wie weit der Zweig offen ist. Talent wählen, dann „Lernen“. Freie Punkte zeigt ein Hinweis neben der Erfahrungsleiste.
- **Glutrunen:** drei je Fertigkeit für Flammenwirbel, Schildsturm, Aschenschrei und Glutnova, eine davon aktiv. Beispiele: *Sog* zieht Gegner in den Wirbel, *Erdstoß* vergrößert den Aufprall des Schildsturms, *Gebündelte Glut* halbiert den Verbrauch der Nova. Runen werden gefunden: Die erste Elite jeder Zone und der Grubenvogt lassen immer eine zurück, andere Elites selten, vier Aufträge der Chronistin belohnen mit einer. Eine neue Rune wird aktiv, wenn ihre Fertigkeit noch keine trägt; wechseln lässt sie sich jederzeit kostenlos im Heldenbuch.
- Das Heldenbuch hält das Spiel an, solange es offen ist.

Technisch läuft alles über `src/platform/storage.ts` (im Browser `localStorage`, später im Desktop-Build eine Datei für Steam Cloud). Testläufe mit `?seed`, `?floor` oder `?debug` laden und überschreiben den Spielstand nicht.

## Beute und Ausrüstung

- **Seltenheiten:** gewöhnlich (weiß), magisch (blau, meist eine Eigenschaft, selten zwei, ein Viertel schwächer als auf seltenen), selten (gelb, 3–4 volle Eigenschaften), glutgeschmiedet (Unikate mit eigener Wirkung). Ab Gegenstandsstufe 12 gibt es eine vierte, stärkere Affixstufe.
- **Menge:** Ein normaler Gegner lässt in etwa jedem zwanzigsten Fall Ausrüstung fallen, Elites einen Gegenstand, Truhen ein bis zwei, Bosse drei. Je Akt sind das etwa 60 Gegenstände, davon rund 28 blaue und 5 gelbe, dazu etwa 10 Heiltränke und 590 (Akt 1) bzw. 1000 Splitter (Akt 2).
- **Schilde:** eigener Platz neben der Waffe. Holzschild, Grubenschild (Drachenschild), Eisenschild (Turmschild) in Akt 2 Chor- und Reliquienschild, in Akt 3 der Ritterschild. Ein Block hält einen Treffer ganz ab (12–18 %, mit *des Bollwerks* mehr, höchstens 40 %). Bodeneffekte wie Wachs, Stampfer und Ansturm des Grubenvogts, Wachsguss und Kerzenregen der Wachsheiligen und der Glockenschlag lassen sich nicht blocken. Der Ritter beginnt mit dem *Gesplitterten Holzschild*. *Schildsturm* betäubt nur mit Schild.
- **Einhand oder Zweihand:** Die Hämmer brauchen beide Hände. Wer einen anlegt, legt den Schild ins Inventar; ein Schild neben einem Hammer wird abgelehnt. Der Hammer bringt etwas mehr Schaden pro Sekunde, Reichweite und einen breiteren Schlag, die Einhandwaffe den Schild. Fertigkeiten richten sich nach dem Schaden pro Sekunde der Waffe, nicht nach der Wucht eines Schlags: Ein langsamer Hammer trifft mit dem Grundangriff härter, mit Fertigkeiten nicht.
- **Glutgeschmiedete Gegenstände:** einundzwanzig Unikate, von denen jedes verändert, *wie* etwas spielt. Beispiele: *Glockenschlag* lässt den Glutschlag im vollen Kreis treffen, aber langsamer; *Der Sonnenweg* schickt eine Glutwelle bis zur nächsten Wand; *Durchbruch* lässt den Schildsturm durch Gegner hindurchbrechen; *Ring der Blutglut* bezahlt die Glutnova mit Leben; *Schattenmantel* lässt Gegner im Dunkeln den Helden übersehen; *Kopfgeldring* belohnt jeden gefallenen Elite. Einer fällt erst, wenn sein Grundtyp fallen könnte; die aus Akt 2 gibt es also erst in der Kathedrale. Vogtslaterne, Schein der Heiligen und Herz des Erloschenen (fällt ein Gegner im Dunkeln, gibt er Glut und Leben) hinterlassen nur die Bosse.
- **Tooltip:** Der Vergleich mit dem angelegten Gegenstand zeigt nur Schaden pro Sekunde, Leben, Rüstung und Blockchance.

## Intro

Beim ersten Start läuft nach dem Titelbildschirm ein etwa 54 Sekunden langes Intro: der Sturz der Sonne, die Siedlung Letzte Flamme, die Aschlinge in der Tiefe und der Laternenträger, dessen Laterne am großen Feuer entflammt. Es ist in Echtzeit mit den Modellen, Lichtern und Partikeln des Spiels inszeniert, der Soundtrack wird per WebAudio synthetisiert. Klick, Esc, Leertaste oder Enter überspringen es. Auf dem Titelbildschirm lässt es sich mit „Intro ansehen“ erneut abspielen.

Als Video: `npm run render:intro` rendert es Bild für Bild nach `media/aschenkrone-intro.mp4` (1280×720, 30 fps, H.264 + AAC). Dafür braucht es `ffmpeg` mit libx264. Einzelbilder zur Kontrolle: `node e2e/render-intro.mjs --stills 3,21,40` (nach `npm run build`).

## Trailer

`npm run render:trailer` rendert einen 15 Sekunden langen Gameplay-Trailer nach `media/aschenkrone-trailer.mp4` (1920×1080, 30 fps, Englisch; `-- --lang de` für Deutsch). Fünf Kämpfe – Flammenwirbel und Beute in den Stollen, die Glutnova, die die Laterne leert, die Kathedrale, die Wachsheilige, der Erloschene – und der Titel über dem Feuer der Siedlung. Jeder Schnitt startet aus einer Screenshot-Szene und spielt mit einem Autopiloten weiter (`src/app/trailer.ts`, Seite `?film=trailer&cut=<k>`). Die Geräusche des Spiels werden mitgeschrieben und offline mit der Bossmusik gemischt (`src/audio/filmMix.ts`). Einzelbilder zur Kontrolle: `node e2e/render-trailer.mjs --every 15 --cuts 0,2` schreibt `shots/trailer-<schnitt>-<bild>.jpg` (nach `npm run build`). Für andere Bildschirmgrößen `--width`/`--height`; die Schrift wächst mit.

Titelbilder für Shop-Seiten (z. B. das Cover auf itch.io): `npm run render:cover` schreibt `media/cover-<name>.png` in 630×500 und `media/cover-<name>@2x.png` in 1260×1000 – Flammenwirbel (`whirl`) und Glutnova (`nova`) ohne HUD, näher herangeholt, Krone und Titel darüber (`src/app/cover.ts`, Seite `?film=cover&cut=<k>`). Andere Größe: `-- --size 315x250`.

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
| I · C · J | Inventar · Charakter · Tagebuch (Aufträge und Seiten) |
| T | Heldenbuch (Talente und Glutrunen) |
| Tab | Große Karte |
| 1 – 9 | Antwort im Gespräch |
| Esc | Fenster schließen / Pausenmenü |
| Mausrad | Zoom |

**Tipps:** Mit Grundangriffen gewinnst du Glut zurück. Entzündete Glutschalen füllen Glut und Tränke auf und sind dein Wiedereinstiegspunkt. Die Glutnova verbraucht alles, danach stehst du im Dunkeln.

## URL-Parameter

| Parameter | Wirkung |
|---|---|
| `?seed=<n>` | reproduzierbare Welt (gleicher Seed = gleiche Ebenen, Gegner, Beute) |
| `?floor=<0-16>` | direkt auf eine Ebene springen (0 = Siedlung, 6 = Grubenvogt, 7–12 = Kathedrale, 12 = Wachsheilige, 13–16 = Kern, 16 = Erloschener) |
| `?quality=low` | ohne Bloom, Pixelratio 1 |
| `?debug=1` | Overlay mit FPS, Draw Calls, Glut, Seed. Tasten: **G** Gottmodus · **L** Beute aller Seltenheiten · **K** alle Gegner töten · **N** nächste Ebene · **H** zur Siedlung · **F** Flussfeld anzeigen · **+/−** Glut ändern |
| `?scene=intro` | nur das Intro ansehen (`&capture=1`: Modus für das Video-Rendering) |
| `?intro=0` / `?intro=1` | Intro nie / immer zeigen (Standard: nur beim ersten Start) |
| `?lang=de` / `?lang=en` | Sprache für diesen Aufruf (Standard: die gespeicherte Wahl, sonst die Systemsprache) |
| `?scene=gallery` | Galerie: alle Modelle und alle Item-Icons nebeneinander |
| `?scene=gallery&weapons=1` | Waffenhaltung: jede Waffe im Stand, beim Ausholen und im Treffer (`&side=1` Seitenansicht, `&col=0…3` Nahaufnahme einer Waffe) |
| `?shot=<name>` | deterministische Screenshot-Szene: `dungeon`, `combat`, `dark`, `skills`, `nova`, `loot`, `boss`, `hub`, `hub-forge`, `hub-shop`, `hub-talk`, `hub-lift`, Raumarten `room-storage`, `room-camp`, `room-carts`, `room-chapel`, `room-grotto`, `room-pillars`, `room-ossuary`, `room-collapsed`, Kathedrale `room-nave`, `room-pews`, `room-tombs`, `room-glass`, `room-wax`, `cathedral`, `saint`, Tagebuch `page`, `page-read`, `journal`, Heldenaufstieg `herobook`, `herobook-runes`, `rune`, `unlock`, Handwerk `forge`, `forge-offer`, `lamp`, `bench` (Entwicklung: `telegraph`, `cutaway`, `hub-hedda`, `hub-chronistin`) |

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver |
| `npm run build` | statischer Build nach `dist/` |
| `npm run typecheck` | TypeScript-Prüfung (strict) |
| `npm test` | Unit-Tests (Vitest), inkl. Bot, der einen kompletten Lauf spielt |
| `npm run shots [-- name …]` | Screenshot-Szenen per Playwright nach `shots/` (`-- --docs` schreibt zusätzlich JPEGs nach `docs/bilder/`, `-- --lang=en` nimmt die Szenen auf Englisch als `<name>-en.png` auf, `-- --size=1920x1080` größer für Shop-Seiten als `<name>[-en]-1080.png`) |
| `npm run smoke` | Smoke-Test im Headless-Browser: Start, 10 s Eingaben, Audio-Pegel, Förderkorb |
| `node e2e/potion.mjs` | Regressionstest: Q trinkt einen Trank, egal wo die Maus steht (nach `npm run build`) |
| `npm run check:assets` | prüft: keine Asset-Dateien, keine externen URLs |
| `npm run sim [-- --sloppy]` | Balancing-Simulation über mehrere Seeds durch alle drei Akte (`--act1`: nur bis zum Grubenvogt, `--act2`: bis zur Wachsheiligen). Der Bot kauft nach jeder Ebene ein und schmiedet gierig um (schlimmster Fall); `--noshop`, `--nocraft`, `--notalents` schalten das ab. Am Ende jedes Laufs: Tode je Ebene und die erreichten Erfolge |
| `npm run sim:shafts` | Der Bot in den Glutschächten mit Helden vom Ende von Akt 3 (einmal gespielt und in `.sim-heroes/` behalten, `--fresh` spielt sie neu): `--minutes=60`, neuer Abstieg nach `--giveup=6` Toden auf einer Ebene, `--why` nennt die Gegner um jeden Tod. Meldet Abstiege, Tode je Tiefe und je Akt der Zone, Bosse und Erfolge |
| `npm run tune [-- --cfg='[…]']` | Schwierigkeit ausprobieren: normaler und nachlässiger Bot über sechs Seeds mit mehreren Einstellungen (Gegnerschaden, Leben, Skalierung, Boss, Auftrags-Erfahrung), Ausgabe: Siege, Tode je Ebene, Tränke, Bosskampfdauer |
| `npm run judder [-- --hz 144]` | Läuft mit gehaltener Maus durch die Siedlung (oder `--floor N`) und misst, wie gleichmäßig Kamera und Held bei einer Bildwiederholrate laufen (`--jitter` ms Schwankung, `--trace` je Frame) |
| `npm run render:intro` | Intro als MP4 rendern (`media/aschenkrone-intro.mp4`) |
| `npm run render:trailer` | 15-s-Gameplay-Trailer als MP4 rendern (`media/aschenkrone-trailer.mp4`, 1920×1080, Englisch) |
| `npm run render:cover` | Titelbilder für Shop-Seiten (`media/cover-<name>.png`, 630×500, dazu `@2x`) |
| `node e2e/intro.mjs` | Test: Intro erscheint beim ersten Start, lässt sich überspringen, wird gemerkt |
| `node e2e/save.mjs` | Test: Speichern, Neuladen, Fortsetzen (in der Siedlung), Neues Spiel mit Rückfrage |
| `node e2e/hub.mjs` | Test: Siedlung – Namen anklicken, Gespräch, Kaufen, Verkaufen, Trank, Förderkorb hinab und wieder hinauf |
| `node e2e/journal.mjs` | Test: Tagebuchseite aufheben und lesen, Tagebuch (J), Abgabe und Aufträge bei der Chronistin |
| `node e2e/herobook.mjs` | Test: gesperrte Fertigkeiten, Heldenbuch (T), Talent lernen, Glutrune setzen, Umlernen bei der Chronistin |
| `node e2e/forge.mjs` | Test: Branns Esse (Amboss per Rechtsklick, Umschmieden mit Auswahl, Zerlegen) und Oswins Fassungen |
| `node e2e/music.mjs [--samples]` | Test: Pegel jeder Stimmung, Siedlung → Mine, Trommeln bei jagenden Gegnern und danach aus, Musikregler. `--samples` schreibt Hörproben (MP3, mit ffmpeg) nach `shots/` |
| `node e2e/achievements.mjs` | Test: Erfolge auf dem Titel und im Pausenmenü, Einblendung beim ersten Kill, Speicherung im Profil über ein Neuladen hinweg |
| `node e2e/layout.mjs` | Test: Titel, Intro-Titel, Knöpfe, Kronenwahl und Glutschacht-Fenster passen ins Fenster (Telefon hoch und quer, Steam Deck), auf Deutsch und Englisch |
| `node e2e/language.mjs` | Test: Start in der Browsersprache, Wechsel auf dem Titel (neu laden, gemerkt), Wechsel im Pausenmenü mitten im Spiel (Spielstand bleibt, Namen in der neuen Sprache) |
| `node e2e/act2.mjs` | Test: Sieg über den Grubenvogt führt hinab zur Sonnenkathedrale (Ebene 7), Sieg über die Wachsheilige beendet Akt 2, Tagebuch mit beiden Akten |
| `node e2e/shield.mjs` | Test: Startschild blockt, ein Zweihandhammer legt den Schild ins Inventar, ein Schild daneben wird abgelehnt, Tooltips und Charakterbogen zeigen es |
| `npm run e2e` | Build und alle Browser-Tests (Smoke, Spielstand, Siedlung, Tagebuch, Heldenbuch, Schmiede, Musik, Erfolge, Layout, Sprache, Trank, Akt 2, Schild, Glutschächte) |
| `npm run check` | Typprüfung + Tests + Build + Asset-Prüfung |

Für `shots` und `smoke` braucht Playwright einen Chromium (`npx playwright install chromium`, falls noch keiner installiert ist).

## Architektur

```
src/
├─ main.ts        Einstieg: Spiel, Galerie (?scene) oder Screenshot-Szene (?shot)
├─ core/          fester Zeitschritt, Eingabe, seeded RNG (sfc32), Event-Bus, Heap, Mathe
├─ world/         Dungeon-Generator (BSP-Räume, Gänge, Höhlen), Siedlungskarte, Requisiten, A*, Flussfeld, Kollision, Fog of War
├─ game/          Spielzustand: Held, Gegner-KI, Boss, Glut/Licht, Beute, Projektile, Erfolge – kein three.js
├─ combat/        Schadensformeln
├─ items/         Gegenstandsgenerator, Werte-Aggregation, Inventar, Handel, Schmiede-Regeln
├─ data/          Tabellen: Gegner, Fertigkeiten, Basisgegenstände, Affixe, Glutgeschmiedete, Ebenen, Balancing
├─ render/        three.js: Kamera, Lichtpool, Level, Figuren + Animation, Partikel, Decals, Telegraphs, Post-Effekte
├─ art/           Palette, Rauschen, Texturen, Modell-Baukasten, Modelle, Icons
├─ audio/         Klangrezepte (WebAudio), Mixer, generative Musik, Atmosphäre je Ort, Ereignis-Bindung
├─ cutscene/      Intro: Sets (Himmel, Berge, Dorf, Mine), Regie, Untertitel, Soundtrack
├─ ui/            HUD, Inventar, Tooltips, Charakter, Minikarte, Bildschirme, Schadenszahlen, Gespräche, Händler, Esse, Werkbank
└─ i18n/          alle sichtbaren Texte: `T` aus index.ts; Deutsch in de.ts (Geschichte in deStory.ts, Talente/Runen in deHero.ts, Schmiede/Fassungen in deCraft.ts, Erfolge in deAchievements.ts, Glutgeschmiedete in deItems.ts, Siedlung in deNpcs.ts, Glutschächte in deShafts.ts), Englisch ebenso in en*.ts
```

**Prinzipien**

- **Simulation und Darstellung sind getrennt.** `game/`, `combat/`, `items/` und `world/` kennen kein three.js. Die Darstellung liest den Zustand und reagiert auf Ereignisse (`hit`, `death`, `nova` …). Deshalb laufen Tests und Bot-Simulationen ohne Browser.
- **Fester Zeitschritt** (1/60 s), interpoliertes Rendern. Hitstop hält nur die Simulation an.
- **Deterministisch:** Welt, Gegner, Beute und Kampf haben eigene seeded RNG-Ströme.
- **Datengetrieben:** Neue Inhalte sind meist nur Tabelleneinträge.
- **Grafik aus Code:** Figuren sind modelliert: Je Gelenk verschmelzen facettierte Formen (Signed Distance Fields) zu einem geschlossenen Teil, werden vernetzt, vereinfacht und je Fläche schattiert; alle Teile bilden ein `SkinnedMesh` (ein Draw Call pro Figur). Vernetzt wird beim Laden in Workern. Requisiten bestehen aus Grundkörpern, pro Gelenk zu einer Geometrie mit Vertexfarben zusammengeführt. Ein gemeinsames Figurenmaterial liefert Flat Shading, Leuchten pro Vertex, Treffer-Blitz, Dunkelheit und Dissolve. Es gibt genau 8 Punktlichter, die verliehen statt erzeugt werden.

## Inhalte hinzufügen

Jeder neue Text gehört in die deutsche **und** die englische Datei (`de*.ts` und `en*.ts` mit gleichem Namen); fehlt ein Schlüssel, meldet `npm run typecheck` ihn.

**Gegner**
1. `src/data/enemies.ts`: Eintrag in `ENEMIES` (Werte, Verhalten `melee`/`ranged`/`shadow`, Angriff mit optionalem Telegraph oder Projektil). Typ in `EnemyTypeId` ergänzen.
2. Modell als `FigureSpec` in `src/art/models/<name>Sculpt.ts`: Gelenke (`body`, `armL`, `armR`, optional `legL`/`legR`), Formen je Gelenk (`add`, `cut`, `paint`), harte Teile (`part`, `spike`), Gitter (`mesh.cell`, Grenzen), Material und Höhe. Im Register `src/art/figureSpecs.ts` eintragen, in `FIGURE_ORDER` (`art/figures.ts`) einreihen. Optional eine Angriffspose in `render/anim.ts`.
3. `npm test` prüft Gelenke und Dreiecksbudget (`tests/sculpt.test.ts`); aus der Nähe ansehen mit `?scene=gallery&portrait=<id>&turn=0.3`.
4. Name in `src/i18n/de.ts` (`T.enemies`). In Rudeln über `packMembers` in `data/enemies.ts` einsetzen.
5. In der Galerie (`?scene=gallery`) prüfen.

**Affix:** Eintrag in `src/data/affixes.ts` (Stat, Bereich, Slots) und Text in `T.affixes`. Neue Werte-Arten brauchen einen `StatKey` (`items/types.ts`) und eine Auswertung in `items/stats.ts`.

**Basisgegenstand:** Eintrag in `src/data/bases.ts` (Slot, Werte, `icon`, `tint`) und Name in `T.bases`. Neue Icon-Arten zeichnet `art/itemIcons.ts`.

**Glutgeschmiedeter Gegenstand:** Eintrag in `src/data/uniques.ts` (Grundtyp, Zahlen in `UNIQUE_PARAMS`), Name und Text in `UNIQUE_TEXTS` (`i18n/deItems.ts`). Die Wirkung als Haken in `game/uniqueEffects.ts`, aufgerufen aus der passenden Systemfunktion (`game/heroActions.ts`, `game/combat.ts`); reine Werte in `items/stats.ts`. Ein eigenes Ereignis bekommt seinen Effekt in `render/uniqueFx.ts` und seinen Klang in `audio/gameAudio.ts`.

**Elite-Affix:** Id in `EliteAffixId`, ab welcher Ebene und Zahlen in `ELITE`, Farbe in `ELITE_COLORS` (`data/enemies.ts`); Name und Kurzwirkung in `T.eliteAffix`/`T.eliteAffixDesc`; die Wirkung in `game/eliteSystem.ts`, das Zeichen in `render/eliteFx.ts`.

**Ebene:** `src/data/floors.ts` (Zone, Größe, Rudel-Dichte, Rudel-Mix, Elites, Glutschalen, Truhen, Wegpunkt, `boss`). Raumarten und ihre Gewichte je Zone stehen in `ZONES`, Mittelstücke und Säulen in `world/rooms.ts`, Kleindeko in `world/decor.ts`.

**Auftrag:** Eintrag in `src/data/quests.ts` (Ziel, Belohnung) und Texte in `QUEST_TEXTS` (`i18n/deStory.ts`). Neue Zielarten brauchen eine Zeile in `questProgress` und ggf. ein Ereignis in `trackQuests` (`game/quests.ts`).

**Tagebuchseite:** Text in `PAGE_TEXTS` (`i18n/deStory.ts`), Anzahl pro Ebene in `data/pages.ts`.

**Talent:** Eintrag in `TALENTS` (`data/talents.ts`: Zweig, Reihe, Ränge, Werte je Rang) und Text in `TALENT_TEXTS` (`i18n/deHero.ts`). Werte, die Gegenstände auch kennen (`StatKey`), wirken sofort; neue Werte-Arten brauchen einen `TalentStat` und eine Zeile in `computeStats` (`items/stats.ts`). Schlusssteine fragen die Systeme mit `stats.keystones.has('…')` ab.

**Laternen-Fassung:** Eintrag in `FITTINGS` (`data/fittings.ts`: ab welcher Ebene, Kosten, Wirkungen) und Name in `FITTING_NAMES` (`i18n/deCraft.ts`). Jede Fassung braucht eine gute und eine schlechte Wirkung (ein Test prüft das). Neue Wirkungsarten brauchen einen `FitStat`, einen Text in `FIT_FX` und eine Auswertung in `computeStats`.

**Schmiede:** Ausbeute beim Zerlegen und Kosten des Umschmiedens stehen in `data/crafting.ts` (`SALVAGE`, `REFORGE`), die Regeln für neue Eigenschaften in `items/forge.ts`.

**Musik:** Tonleiter, Akkorde, Akkordfolge, Klangfarbe, Glocken und Tempo je Ort, das Trommelmuster und wie stark Gegner die Spannung treiben, stehen in `data/music.ts`. Neue Akkorde müssen in phrygisch d liegen (ein Test prüft das). Den Klang selbst erzeugt `audio/music.ts`, die Atmosphäre je Ort `audio/ambience.ts`.

**Erfolg:** Eintrag in `ACHIEVEMENTS` (`data/achievements.ts`: Statistik und Ziel, optional verborgen) und Text in `ACHIEVEMENT_TEXTS` (`i18n/deAchievements.ts`). Eine neue Statistik braucht einen `StatId` und eine Zeile in `Achievements.attach` (`game/achievements.ts`), die sie aus einem `game.bus`-Ereignis speist. IDs nie umbenennen: Der Steam-Build ordnet sie den Steam-Errungenschaften zu.

**Glutrune:** Eintrag in `RUNES` (`data/runes.ts`), Zahlen in `RUNE_PARAMS`, Text in `RUNE_TEXTS` (`i18n/deHero.ts`) und die Wirkung in `game/runeEffects.ts` (`hasRune(h, '…')`). Wann eine Fertigkeit verfügbar wird, steht in `SKILL_UNLOCK` (`data/skills.ts`).

## Stand

Alle sechs Meilensteine des Prototyp-Auftrags sind umgesetzt. Den Stand der Abnahmekriterien und die bekannten Grenzen beschreibt [`docs/ABNAHME.md`](docs/ABNAHME.md), Abweichungen vom Konzept [`docs/ENTSCHEIDUNGEN.md`](docs/ENTSCHEIDUNGEN.md). Danach kamen hinzu: Intro, Spielstände (V1), die Siedlung Letzte Flamme mit Händlern, Splittern und Wegpunkten (V2), der vollständige Akt 1 mit sechs Ebenen, Raumarten, Tagebuchseiten und Aufträgen (V3), der Heldenaufstieg mit Fertigkeiten nach Stufe, Talentbaum und Glutrunen (V4) Schmiedin und Lampenmacher mit straffer Wirtschaft (V5), generative Musik mit Kampfschicht und eigener Atmosphäre in der Siedlung (V6) sowie Erfolge, eine deutlich höhere Schwierigkeit und das Ende von Akt 1 als Demo-Abschluss (V7). Damit ist Phase 1 (Akt 1 als Steam-Demo) abgeschlossen. In Phase 2 folgten Akt 2, die versunkene Sonnenkathedrale mit der Wachsheiligen (V8), und nach dem ersten Spieltest Schilde für Einhandwaffen, halb so viel Beute und schwächere blaue Gegenstände. In Phase 3 kamen Akt 3, der Kern mit dem Erloschenen und der Wahl über die Krone (V11), und die Glutschächte als Endgame mit Modifikatoren und Bestenliste (V12). Offen ist der Spieltest der Schwierigkeit durch Menschen. Den weiteren Weg beschreibt [`docs/FAHRPLAN.md`](docs/FAHRPLAN.md). Das Spiel hat bewusst nur eine Klasse, den Aschenritter (ENTSCHEIDUNGEN 69). Noch nicht enthalten: Gamepad.
