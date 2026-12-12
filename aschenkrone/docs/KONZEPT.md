# ASCHENKRONE

**Spielkonzept für ein düsteres Action-RPG im Browser**
*Arbeitstitel · Version 1.0 · Dezember 2026*

> Code, 3D-Grafik, Texturen, Icons, Soundeffekte und Atmosphäre entstehen vollständig in Claude Code – ohne eine einzige externe Asset-Datei. Das Spiel läuft in jedem aktuellen Desktop-Browser.

**Inhalt**

1. [Pitch](#1-pitch)
2. [Design-Säulen](#2-design-säulen)
3. [Welt & Geschichte](#3-welt--geschichte)
4. [Kernmechanik: die Seelenlaterne](#4-kernmechanik-die-seelenlaterne)
5. [Spielschleifen](#5-spielschleifen)
6. [Klassen & Fortschritt](#6-klassen--fortschritt)
7. [Gegner](#7-gegner)
8. [Beute & Gegenstände](#8-beute--gegenstände)
9. [Welt, Akte & Levelgenerierung](#9-welt-akte--levelgenerierung)
10. [Steuerung & Benutzeroberfläche](#10-steuerung--benutzeroberfläche)
11. [Kampfgefühl](#11-kampfgefühl)
12. [Grafik – vollständig aus Code](#12-grafik--vollständig-aus-code)
13. [Audio – vollständig aus Code](#13-audio--vollständig-aus-code)
14. [Technik](#14-technik)
15. [Balancing: Formeln & Startwerte](#15-balancing-formeln--startwerte)
16. [Fahrplan](#16-fahrplan)
17. [Entwicklung mit Claude Code](#17-entwicklung-mit-claude-code)
18. [Risiken & Gegenmaßnahmen](#18-risiken--gegenmaßnahmen)

---

## 1. Pitch

Die Sonne ist vor vierzig Jahren erloschen. Was von ihrem Licht blieb, liegt als glühende Splitter – **Glut** – tief in den Salzminen unter der Bergstadt **Letzte Flamme**. Doch die Minen wurden zu tief gegraben: Etwas im Kern zieht die Glut zurück und verwandelt Bergleute in wandelnde Asche.

Du bist ein **Laternenträger**. Deine Seelenlaterne ist Lichtquelle, Schutz und Magievorrat zugleich. Jeder Zauber lässt sie dunkler brennen – und in der Dunkelheit wartet, was dort lebt.

| | |
|---|---|
| **Genre** | Action-RPG / Hack & Slay, isometrische Perspektive |
| **Plattform** | Desktop-Browser (WebGL2), keine Installation, kein Konto |
| **Spieler** | Einzelspieler |
| **Sitzungslänge** | 15–30 Minuten |
| **Genre-Vorbilder** | klassische Hack-&-Slay-ARPGs: Klick-Kampf, Zufallsdungeons, Beute mit Zufallseigenschaften |
| **Alleinstellung** | **Glut = Mana = Licht.** Ressourcenmanagement wird sichtbar und räumlich. |
| **Grafikstil** | „Gotisches Low-Poly mit Glut“: prozedurale Modelle, dynamisches Licht, Nebel, Bloom |

**Abgrenzung:** Aschenkrone nutzt Genre-Konventionen (isometrische Sicht, Klick-Kampf, Zufallsbeute, Seltenheitsfarben), hat aber eine eigene Welt, eigene Figuren und Namen, eine eigene Optik und eine eigene Kernmechanik. Namen, Figuren, Orte, Grafiken oder Klänge anderer Spiele werden nicht übernommen.

---

## 2. Design-Säulen

| # | Säule | Bedeutung | Konsequenz für die Entwicklung |
|---|---|---|---|
| 1 | **Licht ist Macht** | Die Kernressource ist gleichzeitig Mana und Sichtweite. | Jede Fertigkeit ist eine Entscheidung: Schaden jetzt oder Sicherheit später. |
| 2 | **Jeder Treffer zählt** | Kampf muss sich wuchtig und präzise anfühlen. | Hitstop, Screenshake, Partikel und Sound sind Pflicht, kein Extra (→ Abschnitt 11). |
| 3 | **Beute mit Geschichte** | Gegenstände verändern, *wie* man spielt, nicht nur Zahlen. | Glutgeschmiedete Gegenstände haben regelbrechende Effekte. |
| 4 | **Atmosphäre durch Licht statt Polygone** | Einfache Modelle, aber starkes Licht. | Lichtsetup, Nebel und Post-Effekte bekommen genauso viel Sorgfalt wie das Gameplay. |
| 5 | **Ein Klick bis zum Spiel** | URL öffnen, spielen. | Ladezeit < 3 s, alles prozedural, keine Downloads. |

---

## 3. Welt & Geschichte

**Die Welt.** Das Bergland Kaltmark lebte unter einer Sonne, die von einem Gott getragen wurde: dem Sonnenkönig. Vor vierzig Jahren stürzte er. Sein Herz schlug als brennender Stern ins Gebirge, und seither herrscht ewige Dämmerung. Die **Glut** – Splitter dieses Herzens – wird in den Salzminen abgebaut. Sie wärmt, leuchtet und heilt; sie ist die einzige Magie, die geblieben ist.

**Der Konflikt.** Die Bergleute gruben zu tief. Im Kern liegt nicht nur das Herz, sondern der Sonnenkönig selbst: **der Erloschene**, ein Leichnam aus lebender Finsternis, der alles Licht an sich zieht. Wer zu lange in seiner Nähe bleibt, verbrennt von innen und wird zu Asche, die weiterläuft.

**Der Spieler.** Ein Laternenträger des Ordens der Letzten Flamme. Die Seelenlaterne bindet Glut an den Willen ihres Trägers. Der Auftrag: hinabsteigen, die **Aschenkrone** des Sonnenkönigs bergen und die Sonne neu entzünden.

**Das Ende (Wendung).** Die Krone entzündet die Sonne nur, wenn jemand sie trägt – und wer sie trägt, wird der nächste Sonnenkönig und irgendwann der nächste Erloschene. Der Spieler entscheidet:
- **Krone tragen:** Die Sonne kehrt zurück, Abspann; *Neues Spiel+* als „Zyklus der Erloschenen“ mit stärkeren Gegnern.
- **Krone zerbrechen:** Die Welt bleibt dunkel, die Laternenträger bleiben die einzige Hoffnung; Übergang in den Endgame-Modus *Glutschächte*.

**Erzählweise.** Wortkarg. Kurze Dialoge, Tagebuchseiten verschollener Bergleute als seltene Funde, Umgebungserzählung (verlassene Förderkörbe, Gebetsnischen mit erloschenen Kerzen, Kreidezeichen an den Wänden). Keine Zwischensequenzen.

**Der Hub: Letzte Flamme.** Eine Siedlung aus Holz und Salzstein rund um eine gewaltige Feuerschale am Mineneingang.

| Figur | Funktion |
|---|---|
| **Brann, die Schmiedin** | verbessert, zerlegt und schmiedet Gegenstände um |
| **Oswin, der Lampenmacher** | baut und verbessert Laternen |
| **Mutter Hedda** | Händlerin für Tränke und Ausrüstung |
| **Die Chronistin** | vergibt Aufträge, sammelt Tagebuchseiten, erzählt die Geschichte |

---

## 4. Kernmechanik: die Seelenlaterne

### 4.1 Grundregel

Die Ressource **Glut** (0–100, über Ausrüstung erweiterbar) ist gleichzeitig:

1. **Mana** – Fertigkeiten kosten Glut.
2. **Lichtradius** – je mehr Glut, desto weiter leuchtet die Laterne: `Radius = 3 m + 9 m × Glut / MaxGlut` (3 m bis 12 m).
3. **Gefahrenstufe** – je weniger Licht, desto mehr wagt sich aus der Dunkelheit.

Die Laterne hängt sichtbar am Gürtel des Helden; ihre Lichtquelle *ist* der Lichtradius. Spieler lesen ihren Manastand an der Welt ab, nicht an einer Zahl.

### 4.2 Glut gewinnen und verlieren

| Gewinn | Menge |
|---|---|
| Grundangriff trifft | +3 je getroffenem Gegner (max. +9 pro Schlag) |
| Gegner stirbt | lässt Glutfunken fallen: +2, automatisch eingesammelt im Umkreis von 2,5 m |
| Glutschale entzünden | +50 sofort, danach +5/s im Lichtkreis der Schale; dient als Checkpoint |
| Ausrüstung | z. B. „+1 Glut pro Treffer“ |

| Verlust | Menge |
|---|---|
| Fertigkeiten | 10–25 je nach Fertigkeit, Glutnova verbraucht alles |
| Verfall | 0,4/s im Dungeon, außer im Lichtkreis einer Glutschale |
| Elite-Affix „Lichtfresser“ | entzieht 2 Glut/s im Umkreis von 5 m |

### 4.3 Zustände

| Zustand | Glut | Lichtradius | Wirkung |
|---|---|---|---|
| **Lodern** | ≥ 90 % | ~11–12 m | Grundangriffe verursachen +20 % Brandschaden; Laterne sprüht Funken |
| **Glimmen** | 25–89 % | ~5,3–11 m | Normalzustand |
| **Dämmer** | 1–24 % | ~3–5,2 m | Schattenbrut erscheint alle 7 s am Lichtrand (max. 6); Vignette, Herzschlag-Sound |
| **Finsternis** | 0 | 3 m | keine Lebensregeneration, Schattenbrut alle 3,5 s; dafür +25 % Erfahrung |

### 4.4 Sichtbarkeit

- **Im Licht** (Laterne oder Glutschale): Gegner sind voll sichtbar und **geblendet** – sie erleiden +15 % Schaden.
- **Im Dunkeln**: Gegner sind nur als glühende Augenpaare zu sehen. Sie bleiben anvisierbar, erhalten aber keinen Blendungsmalus.
- **Umgebung außerhalb des Lichts**: Boden und Wände bleiben schwach erkennbar (Umgebungslicht ~6 %); erkundete Bereiche erscheinen auf der Minikarte.

### 4.5 Die Laterne als Ausrüstungsslot

Laternen sind eigene Gegenstände mit eigenen Eigenschaften, z. B.:
- „+20 maximale Glut“
- „Lichtradius +2 m“
- „Fertigkeiten kosten 15 % weniger Glut, Lichtradius −1 m“
- „Schattenbrut erleidet doppelten Schaden“

### 4.6 Warum das trägt

- **Jeder Tastendruck ist eine Entscheidung.** Glutnova vernichtet das Rudel – und lässt dich im Dunkeln zurück.
- **Aggressives Spiel wird belohnt.** Grundangriffe erzeugen Glut; wer kämpft, bleibt im Licht. Das hält das Tempo hoch.
- **Sofort lesbar.** Der Zustand ist an der Welt erkennbar: großer warmer Lichtkreis gegen enge, flackernde Insel.
- **Klassenidentität.** Jede Klasse geht anders mit Licht um (→ Abschnitt 6).

> **Beispielmoment:** Du betrittst mit 30 Glut eine Halle. Am Rand glühen zwölf Augenpaare. Zwei Glutschläge bringen dich auf 42 Glut – genug für den Flammenwirbel. Das Rudel fällt, die Funken fliegen in deine Laterne. Hinter dir zischt etwas: Ein Kerzenmönch wirft Wachsfeuer, und das einzige Licht weit und breit ist die erloschene Glutschale am anderen Ende der Halle.

---

## 5. Spielschleifen

| Ebene | Dauer | Ablauf |
|---|---|---|
| **Moment** | Sekunden | bewegen → treffen → Glut aufbauen → Glut ausgeben → ausweichen |
| **Begegnung** | 1–2 Minuten | Raum betreten → Rudel → Elite → Beute → Glutschale entzünden |
| **Sitzung** | 15–30 Minuten | Stadt → Ebenen hinab → Boss oder Wegpunkt → zurück, Ausrüstung verbessern |
| **Meta** | Stunden | Stufen, Fertigkeiten, Glutrunen, glutgeschmiedete Beute, Akte, Glutschächte |

---

## 6. Klassen & Fortschritt

### 6.1 Klassenübersicht

| Klasse | Rolle | Verhältnis zum Licht | Signatur-Fertigkeit |
|---|---|---|---|
| **Aschenritter** *(Prototyp)* | Nahkampf, Schild, Feuer | baut Glut im Nahkampf auf und entlädt sie explosiv | *Glutnova*: verbraucht alle Glut für eine gewaltige Explosion |
| **Lichtweberin** | Fernkampf, Strahlen und Prismen | lebt vom Licht: Schaden steigt mit dem Lichtradius | *Mittagsglut*: setzt den Lichtradius 6 s lang auf das Maximum, alle Gegner darin sind betäubt |
| **Schattenläufer** | Fernkampf/Nahkampf, Gift, Dolche | spielt umgekehrt: +40 % Kritchance gegen Gegner im Dunkeln; seine Fertigkeiten *erzeugen* Glut, die er loswerden muss | *Lichtfalle*: wirft die gesammelte Glut als Brandbombe und taucht sich wieder in Dunkelheit |

### 6.2 Aschenritter – Fertigkeiten (Prototyp)

| Taste | Fertigkeit | Kosten | Abklingzeit | Wirkung |
|---|---|---|---|---|
| Linke Maustaste | **Glutschlag** | – | – | 100 % Waffenschaden im 120°-Kegel, Reichweite der Waffe; +3 Glut je Treffer (max. +9) |
| Rechte Maustaste | **Flammenwirbel** | 20 Glut | – | Drehangriff, 180 % Waffenschaden im Radius 3 m; setzt in Brand (40 % Waffenschaden über 3 s) |
| 1 | **Schildsturm** | 15 Glut | 6 s | Ansturm bis 8 m zum Ziel, 120 % Waffenschaden, betäubt 1 s |
| 2 | **Aschenschrei** | 10 Glut | 14 s | Gegner im Radius 7 m sind 6 s lang *verwundbar* (+25 % erlittener Schaden); Held +20 % Rüstung |
| 3 | **Glutnova** | alle Glut (min. 30) | 20 s | Explosion im Radius 6 m: 4 % Waffenschaden je verbrauchtem Glutpunkt (100 Glut = 400 %) |
| Leertaste | **Ausweichrolle** | – | 3 s | 4 m Rolle Richtung Maus, 0,25 s unverwundbar |
| Q | **Heiltrank** | Ladung | 1 s | heilt sofort 40 % des maximalen Lebens |

### 6.3 Fortschritt (Gesamtspiel)

- **Stufen 1–50** (Prototyp: 1–10). Jede Stufe erhöht Leben und Rüstung automatisch und gibt einen Talentpunkt.
- **Fertigkeiten nach Stufe:** Glutschlag und Ausweichrolle ab Stufe 1, Flammenwirbel ab 2, Schildsturm ab 4, Aschenschrei ab 6, Glutnova ab 8.
- **Keine manuelle Attributverteilung.** Grundwerte wachsen mit der Stufe, alles Weitere kommt von der Ausrüstung. Build-Entscheidungen liegen bei Fertigkeiten, Runen und Beute – das hält die Oberfläche schlank.
- **Glutrunen:** Jede aktive Fertigkeit hat drei Runen, von denen eine aktiv ist. Runen werden gefunden (Aufträge, erste Elite jeder Zone, Boss, seltene Elitebeute) und kostenlos gewechselt. Beispiel Flammenwirbel:
  - *Sog* – zieht Gegner zur Mitte
  - *Feuerspur* – hinterlässt 3 s lang brennenden Boden
  - *Ascheschild* – +5 % Rüstung je getroffenem Gegner für 4 s
- **Talentbaum:** drei Zweige à 8 Knoten pro Klasse (Aschenritter: *Bollwerk*, *Flamme*, *Zorn*), je vier Reihen zu zwei Talenten. Reihen öffnen sich mit 3 / 6 / 9 Punkten im Zweig, die unterste Reihe sind Schlusssteine (ein Rang). 60 Ränge gegen 49 Punkte: Auch auf Stufe 50 bleibt eine Wahl. Umlernen bei der Chronistin gegen Splitter.


### 6.4 Lichtweberin (V9)

**Wer sie ist.** Die Weberinnen des Ordens ziehen die Glut der Seelenlaterne zu Fäden aus Licht und weben sie durch Prismen aus Salzkristall. Wo der Aschenritter Glut sammelt, um sie in einem Schlag zu entladen, *lebt* die Lichtweberin vom vollen Licht: Sie kämpft auf Abstand, hält ihre Laterne hoch und verliert mit jeder Glut, die sie ausgibt, ein Stück ihrer Kraft.

**Lichtmacht (Klassenmechanik).** Ihr Schaden steigt mit dem Lichtradius: `+50 % × (Radius − 3 m) / 9 m`, also +0 % in der Finsternis bis +50 % bei vollem Licht. Jeder Tastendruck kostet damit zweimal: Glut und Schaden. Lesbar an der Welt (Größe des Lichtkreises) und an einem Leuchten der Prismenspitze ihres Stabs.

**Grundwerte.** Leben 100 (+12 je Stufe), Rüstung 6 (+1,5 je Stufe), sonst wie der Aschenritter. Kein Schild, kein Block: Schutz kommt aus Abstand, Lichtsprung und Prismenkranz.

| Taste | Fertigkeit | Kosten | Abklingzeit | Wirkung | ab Stufe |
|---|---|---|---|---|---|
| Linke Maustaste | **Lichtnadel** | – | – | Geschoss (20 m/s, 12 m), 100 % Waffenschaden auf den ersten Gegner; +3 Glut je Treffer | 1 |
| Rechte Maustaste | **Sonnenstrahl** | 12 Glut/s, solange gehalten | – | Strahl bis 10 m, durchdringt alle Gegner auf der Linie: 60 % Waffenschaden alle 0,25 s (240 %/s); die Weberin geht dabei langsam (50 %) | 2 |
| 1 | **Lichtsprung** | 15 Glut | 6 s | Sprung bis 8 m (durch Gegner, nicht durch Wände); am Ziel ein Blitz, der Gegner im Radius 3 m 2 s lang blendet (−50 % Tempo, +15 % erlittener Schaden) | 4 |
| 2 | **Prismenkranz** | 15 Glut | 14 s | Drei Prismen kreisen 8 s lang um sie (Radius 2 m): Gegnergeschosse, die ein Prisma treffen, fliegen zum Schützen zurück; Gegner, die ein Prisma berühren, erleiden 50 % Waffenschaden | 6 |
| 3 | **Mittagsglut** *(Signatur)* | 25 Glut | 30 s | 6 s lang Lichtradius und Lichtmacht auf dem Maximum, egal wie viel Glut bleibt. Beim Auslösen sind alle Gegner im Licht 2 s betäubt (Bosse 0,5 s) | 8 |
| Leertaste | **Ausweichrolle** | – | 3 s | wie beim Aschenritter | 1 |
| Q | **Heiltrank** | Ladung | 1 s | wie beim Aschenritter | 1 |

Fertigkeiten treffen wie beim Aschenritter mit dem Schaden pro Sekunde der Waffe (ENTSCHEIDUNGEN 65); alle Zahlen sind Startwerte für den Bot.

**Glutrunen** (drei je Fertigkeit, gefunden wie beim Aschenritter):

| Fertigkeit | Rune | Wirkung |
|---|---|---|
| Sonnenstrahl | *Fächer* | drei schwächere Strahlen im 30°-Fächer (je 55 %) |
| | *Brennglas* | Strahl trifft nur den ersten Gegner, dafür +80 % Schaden |
| | *Nachglühen* | getroffene Gegner brennen 3 s (25 % Waffenschaden/s) |
| Lichtsprung | *Blendwerk* | der Blitz betäubt 1 s statt zu blenden |
| | *Funkenspur* | der Weg des Sprungs brennt 3 s |
| | *Glutsog* | +6 Glut je Gegner im Blitz (höchstens 30) |
| Prismenkranz | *Splitterkranz* | jedes Prisma schießt einmal je Sekunde eine Lichtnadel auf den nächsten Gegner |
| | *Spiegelglas* | zurückgeworfene Geschosse verursachen doppelten Schaden |
| | *Bollwerk aus Glas* | jedes Prisma fängt einen Treffer ab (−60 % Schaden) und zerspringt |
| Mittagsglut | *Zenit* | dauert 9 statt 6 s |
| | *Sonnenbrand* | Gegner im Licht brennen, solange Mittagsglut wirkt (20 % Waffenschaden/s) |
| | *Gnadenlicht* | heilt 3 % des maximalen Lebens je Sekunde, solange sie wirkt |

**Talentbaum** (Aufbau wie beim Aschenritter: drei Zweige à acht Talente, Reihen ab 3 / 6 / 9 Punkten, Schlusssteine mit einem Rang):

| Zweig | Thema | Beispiele |
|---|---|---|
| *Brennpunkt* | Strahlen und Schaden | Sammellinse, Scharfblick, Durchschlag (Nadeln durchdringen Gegner), Grelle, Glutlinse, Blendglanz; Schlusssteine *Weißes Licht* (Lichtmacht bis +80 %, aber doppelter Glutverfall) und *Gebündeltes Licht* (Strahl wird je Sekunde stärker) |
| *Spiegel* | Schutz | Glashaut, Salzpanzer, Spiegelbahn (Prismenkranz länger), Leichtfuß (Lichtsprung), Klarsicht, Heilschein; Schlusssteine *Gläserne Haut* (ein tödlicher Treffer lässt sie einmal je 90 s 2 s lang unverwundbar werden) und *Scherbenwall* (Nahkämpfer, die sie treffen, sind geblendet) |
| *Morgenrot* | Licht und Glut | Morgenglut, Funkenfaden, Lichtweite, Lichtsparer, Hochmittag (Mittagsglut), Strahlkraft (Lichtmacht); Schlusssteine *Sonnenaufgang* (Mittagsglut füllt die Glut auf) und *Lichtquell* (Glut je Sieg, solange die Laterne lodert) |

**Ausrüstung.** Rüstung, Ringe und Laternen tragen beide Klassen. Eigene Waffen: *Rute* (einhändig, schneller) und *Stab* (zweihändig, langsamer, mehr Schaden). Neben einer Rute trägt sie in der Nebenhand ein *Prisma* statt eines Schilds: Prismen haben *Brechung* (14–32 % Chance, dass eine Lichtnadel einen zweiten Gegner trifft; Strahltreffer mit halber Chance). Akt 1: Weidenrute, Salzstab, Salzprisma, Bergkristall; Akt 2: Pilgerrute, Sonnenstab, Chorprisma. Waffen und Nebenhand fallen nur für die gespielte Klasse.

**Gegner.** Glasengel werfen Lichtnadeln zurück (30 % Chance je Treffer), wie in ENTSCHEIDUNGEN 60 vorgemerkt. Sonst gelten alle Gegner und Bosse unverändert; der Bot zeigt, ob Fernkampf Akt 1 oder 2 zu leicht macht.

**Figur.** Modelliert wie alle Figuren: langes, helles Leinengewand mit rußigem Saum, Kapuze, ein Mantel aus gewebten Bahnen mit eingeknüpften Glasperlen, die Seelenlaterne am Gürtel, der Stab mit einer Prismenspitze (hart, aus Glas, wie die Fenster des Glasengels). Animation: Nadeln aus dem Handgelenk, beim Strahl beide Hände am Stab. *(Umsetzung: ENTSCHEIDUNGEN 74.)*

**Klassenwahl und Spielstand.** „Neues Spiel“ fragt nach der Klasse (zwei Figuren nebeneinander, je ein Satz, keine Einsteigerhinweise). Spielstand v8 speichert die Klasse, alte Stände werden Aschenritter. Talente, Runen und Fertigkeitsleiste gehören zur Klasse.

---

## 7. Gegner

### 7.1 Akt 1 – Die Salzminen (Prototyp)

| Gegner | Rolle | Verhalten | Modell (aus Code) | Besonderheit |
|---|---|---|---|---|
| **Aschling** | Schwarm | rennt in Rudeln (4–8) an, schwach, schnell | gebückte, kleine Gestalt aus Holzkohle, glühende Risse, orange Augen | zerfällt in Glutfunken |
| **Salzgräber** | Nahkampf-Brecher | langsam; telegraphierter Spitzhackenhieb (0,7 s Vorlauf) | skelettierter Bergmann mit Salzkruste, Spitzhacke, Grubenhelm mit erloschener Lampe | hält Treffer aus, schützt Fernkämpfer |
| **Kerzenmönch** | Fernkampf | hält 7–10 m Abstand, wirft Wachsfeuer (Projektil), weicht zurück | Kutte (Kegel), Kapuze, drei brennende Kerzen auf dem Kopf | seine Kerzen sind echte kleine Lichtquellen – er verrät sich im Dunkeln |
| **Schattenbrut** | Druckmittel | erscheint nur bei Dämmer/Finsternis am Lichtrand, schnell, meidet Glutschalen | halbtransparenter Rauchkörper, violette Augen | löst sich im Lichtkreis einer Glutschale nach 2 s auf |
| **Der Grubenvogt** *(Boss)* | Endgegner Akt 1 | drei Phasen (s. u.) | 3,2 m, massiger, vorgebeugter Oberkörper, kleiner Kopf mit Gitterhelm, riesiger Schmiedehammer, auf dem Rücken ein Eisenkäfig mit einem gefangenen Glutkern, baumelnde Ketten | der Glutkern ist eine eigene Lichtquelle und in Phase 3 der Schwachpunkt |

**Der Grubenvogt – Phasen**

| Phase | Leben | Angriffe |
|---|---|---|
| 1 | 100–60 % | *Hammerschlag* (Kegel, 1,0 s Vorlauf), *Stampfen* (Ring 5 m, 1,2 s Vorlauf); folgt langsam |
| 2 | 60–30 % | ruft zweimal 4 Aschlinge; **löscht die vier Glutschalen der Arena** – der Spieler kann sie wieder entzünden (1 s Interaktion): Kampf um das Licht |
| 3 | < 30 % | Raserei (+30 % Tempo); der Käfig öffnet sich, der Glutkern liegt frei: doppelter Schaden; *Ansturm* quer durch die Arena (Linien-Telegraph 1,0 s) |

Garantierte Beute: die glutgeschmiedete **Vogtslaterne** (→ Abschnitt 8).

### 7.2 Spätere Akte

| Akt | Gegner | Boss |
|---|---|---|
| **2 – Die versunkene Sonnenkathedrale** | *Wachsgeweihte* (Nahkampf, werden durch Feuer langsamer), *Glasengel* (Fernkampf, werfen Lichtprojektile zurück), *Glockenträger* (Betäubungswellen) | **Die Wachsheilige** – riesige Gestalt aus geschmolzenen Kerzen; Wachspfützen verkleinern die Arena |
| **3 – Der Kern** | *Leerenwandler* (teleportieren durchs Dunkel), *Sonnenreste* (explodieren), *Aschenritter* (verderbte Spiegelbilder früherer Laternenträger) | **Der Erloschene** – schluckt jedes Licht; der Spieler muss Glutschalen als Waffe einsetzen |

### 7.3 Elites

Elites haben ×3 Leben, ×1,5 Schaden, einen leuchtenden Umriss in Affixfarbe, Namen und Affixe über der Lebensleiste und lassen garantiert mindestens magische Beute fallen.

| Affix | Wirkung |
|---|---|
| **Flink** | +40 % Tempo |
| **Brennend** | hinterlässt eine Feuerspur |
| **Lichtfresser** | entzieht 2 Glut/s im Umkreis von 5 m |
| **Rufend** | ruft alle 8 s zwei Aschlinge |
| **Spaltend** *(später)* | teilt sich beim Tod in zwei kleinere Kopien |
| **Gepanzert** *(später)* | −50 % Schaden von vorn |

### 7.4 KI

Zustandsautomat: **Ruhend → Alarmiert** (sieht den Helden, wird getroffen oder Rudelalarm im Umkreis von 8 m) **→ Verfolgen → Angriff** (Ausholen → Treffer-Frame → Erholung) **→ (Fernkämpfer: Abstand halten / Zurückweichen) → Tot**. Jeder Gegnerangriff hat ein sichtbares Ausholen; starke Angriffe zusätzlich einen roten Boden-Telegraph.

---

## 8. Beute & Gegenstände

### 8.1 Seltenheiten

| Seltenheit | Farbe | Affixe | Name | Präsentation |
|---|---|---|---|---|
| **Gewöhnlich** | `#c8c8c8` | 0 | Basisname („Axt“) | schlichtes Label, dumpfes Klacken |
| **Magisch** | `#6a8cff` | 1–2 | „Glühende Axt des Bären“ | blaue Lichtsäule, heller Ping |
| **Selten** | `#ffd84a` | 3–4 | generiert („Kohlenzahn“, „Grabesruf“) | gelbe Lichtsäule, Zweiklang |
| **Glutgeschmiedet** | `#ff7a1a`, pulsierend | 3 + eigener Effekt | fester Name | Bodenblitz, pulsierende Säule mit Funken, Moll-Akkord mit Glocke |

### 8.2 Slots

Waffe · Nebenhand (Schild/Fokus) · Helm · Brust · Handschuhe · Stiefel · Amulett · 2 Ringe · **Laterne**
*Prototyp: Waffe, Helm, Brust, Stiefel, Ring, Laterne.*

**Waffenbasen (Prototyp)** – jede hat ein eigenes, am Helden sichtbares Modell:

| Basis | Schaden (Stufe 1) | Schlagdauer | Reichweite | Eigenheit |
|---|---|---|---|---|
| Kurzschwert | 5–9 | 0,55 s | 2,2 m | schnell |
| Axt | 7–12 | 0,65 s | 2,2 m | – |
| Streitkolben | 8–13 | 0,70 s | 2,0 m | +0,5 m Rückstoß |
| Zweihandhammer | 14–22 | 0,95 s | 2,6 m | 150°-Kegel statt 120° |

### 8.3 Affixe (Auswahl, Prototyp ≥ 16)

Werte skalieren in Stufen (Tiers) mit der Gegenstandsstufe (iLvl): T1 für iLvl 1–3, T2 für 4–6, T3 für 7–9. Pro Gegenstand ist jede Affixgruppe höchstens einmal vorhanden.

| Präfix | Wirkung | Slots |
|---|---|---|
| Geschärft | +8–30 % Waffenschaden | Waffe |
| Glühend | +3–12 Brandschaden pro Treffer | Waffe, Ring |
| Gehärtet | +10–40 Rüstung | Helm, Brust, Stiefel |
| Hungrig | 1–3 % Lebensraub | Waffe, Ring |
| Flink | +5–15 % Angriffstempo | Waffe, Ring |
| Leuchtend | Lichtradius +1–3 m | Laterne, Helm |
| Sparsam | −5–15 % Glutkosten | Laterne, Ring |
| Schwelend | +5–20 % Dauer von Brandeffekten | Waffe, Laterne |

| Suffix | Wirkung | Slots |
|---|---|---|
| des Bären | +15–60 Leben | alle |
| der Glut | +10–30 maximale Glut | Laterne, Brust, Ring |
| des Funkens | +1–2 Glut pro Treffer | Waffe, Laterne |
| des Falken | +3–10 % Kritchance | Waffe, Helm, Ring |
| des Henkers | +15–50 % Kritschaden | Waffe, Ring |
| des Wanderers | +5–15 % Lauftempo | Stiefel |
| der Wacht | +1–4 Leben/s | Brust, Helm |
| des Lichtbringers | +10–25 % Schaden gegen geblendete Gegner | Waffe, Laterne |
| der Nacht | +10–25 % Schaden gegen Gegner im Dunkeln | Waffe, Ring |

**Namen:** Magisch = „[Präfix] [Basis] [Suffix]“ (mit korrekter Deklination: „Glühende Axt“, „Glühendes Kurzschwert“, „Glühender Streitkolben“). Selten = zwei Silben aus Wortlisten („Kohlen|zahn“, „Grabes|ruf“, „Aschen|biss“). Glutgeschmiedet = fester Name.

### 8.4 Glutgeschmiedete Gegenstände (Beispiele)

| Name | Slot | Effekt |
|---|---|---|
| **Vogtslaterne** *(Boss-Beute)* | Laterne | Glut verfällt nicht mehr; Lichtradius +2 m |
| **Aschegang** | Stiefel | Die Ausweichrolle hinterlässt 3 s lang eine brennende Spur (40 % Waffenschaden/s) |
| **Kohlenzahn** | Axt | Glutschlag *kostet* 5 Glut, statt sie zu erzeugen, verursacht dafür +80 % Schaden und setzt in Brand |
| **Ring des stillen Mondes** | Ring | Gegner außerhalb des Lichts erleiden +40 % Schaden; Lichtradius −2 m |
| **Grubenglocke** | Helm | Aschenschrei sendet zusätzlich eine Glutwelle aus, die Schattenbrut sofort vernichtet und +20 Glut gibt |
| **Sonnensplitter** | Kurzschwert | Bei Lodern löst jeder dritte Treffer eine kleine Glutnova aus (100 % Waffenschaden, 3 m), ohne Glut zu verbrauchen |
| **Die letzte Wacht** | Brust | Fällt die Glut auf 0, wird sie einmal pro 60 s sofort auf 50 gesetzt |

### 8.5 Präsentation & Inventar

- **Drop:** Lichtsäule in Seltenheitsfarbe, Boden-Label, Klang je Seltenheit; Alt zeigt alle Labels.
- **Inventar:** 8 × 5 Raster, jeder Gegenstand belegt im Prototyp ein Feld (später Größen wie 1×3 für Waffen).
- **Tooltip:** Pergament-Optik, Werte mit Vergleich zum angelegten Gegenstand (grün besser, rot schlechter).
- **Icons:** prozedural gezeichnet (→ Abschnitt 12).
- **Wirtschaft (ab Phase 1):** Währung „Splitter“; Händlerin; Zerlegen ergibt *Asche* und *Glutkerne*; die Schmiedin schmiedet damit einzelne Affixe neu. *Umsetzung V5 (ENTSCHEIDUNGEN 40–46):* eine umschmiedbare Eigenschaft je Gegenstand, zwei Vorschläge oder behalten, Werte nie über der Gegenstandsstufe, steigende Kosten; Oswin setzt Fassungen in die Laterne, jede mit Vor- und Nachteil.

---

## 9. Welt, Akte & Levelgenerierung

### 9.1 Akte

| Akt | Ort | Ebenen | Generator | Stimmung | Boss |
|---|---|---|---|---|---|
| 1 | **Die Salzminen** | 6 (Prototyp: 3) | Räume + Gänge mit Höhlenanteil | Fels, Stützbalken, Lorenschienen, Salzkristalle; warm-dunkel | Der Grubenvogt |
| 2 | **Die versunkene Sonnenkathedrale** | 6 | symmetrische Räume (BSP), Säulenhallen | Marmor, zerbrochenes Buntglas, Wachs; kalt-golden | Die Wachsheilige |
| 3 | **Der Kern** | 4 | organische Höhlen (zellulärer Automat) | Obsidian, erstarrte Glut, schwebende Asche; schwarz-rot | Der Erloschene |
| ∞ | **Glutschächte** (Endgame) | endlos | Mischung | zufällige Modifikatoren | Zufallsboss alle 5 Ebenen |

### 9.2 Generator-Regeln

- Kachelgitter mit **1 m pro Kachel**, Wände 3 m hoch. Ebenengröße 48×48 bis 80×80.
- Räume 6–14 Kacheln, Gänge 2–3 Kacheln breit; Höhlenabschnitte per zellulärem Automaten.
- **Seeded**: Gleicher Seed ergibt die gleiche Ebene.
- **Konnektivität garantiert** (Flood-Fill-Prüfung; nicht verbundene Bereiche werden angebunden oder verworfen).
- **Start** in einem sicheren Raum mit Glutschale; **Ausgang** (Förderkorb) auf der Kachel mit der größten Pfaddistanz zum Start (Dijkstra).
- **Glutschalen** etwa alle 25 Kacheln Pfaddistanz (3–5 pro Ebene).
- **Rudel:** ein Rudel je ~60 begehbare Kacheln, nicht im Startraum. Zusammensetzung je Ebene:
  - Ebene 1: Aschlinge, Salzgräber
  - Ebene 2: zusätzlich Kerzenmönche
  - Ebene 3: alle Typen, mehr Elites
- **Elites:** 1 auf Ebene 1, 2 auf den Ebenen 2–3. **Truhen:** 1–2. **Tagebuchseiten:** 0–1.
- **Dekoration nach Regeln:** Stützbalken an Wänden alle 4–6 Kacheln, Lorenschienen in langen Gängen, Salzkristall-Cluster in Ecken, Fässer und Kisten in Räumen, Knochenhaufen in Sackgassen.
- **Fog of War:** Kacheln innerhalb des Lichtradius gelten als erkundet und erscheinen auf der Minikarte.

### 9.3 Endgame: Glutschächte

Endlose Ebenen mit steigender Stufe und stapelbaren Modifikatoren („Glut verfällt doppelt so schnell“, „Gegner +30 % Tempo“, „Nur Elites“). Die Beute skaliert mit der Tiefe. Eine lokale Bestenliste hält die tiefste Ebene und die schnellste Zeit fest.

---

## 10. Steuerung & Benutzeroberfläche

### 10.1 Steuerung

| Eingabe | Aktion |
|---|---|
| Linke Maustaste (halten) | Bewegen / Angreifen / Aufheben / Interagieren |
| Shift + linke Maustaste | Im Stand angreifen |
| Rechte Maustaste | Flammenwirbel |
| 1 – 3 | Fertigkeiten |
| Leertaste | Ausweichrolle (Richtung Maus) |
| Q | Heiltrank |
| Alt (halten) | Alle Beute-Labels zeigen |
| I / C | Inventar / Charakter |
| Tab | Große Karte |
| Esc | Menü / Fenster schließen |
| Mausrad | Zoom |

### 10.2 Bildschirmaufbau

```
┌──────────────────────────────────────────────────────────────────────┐
│ ┌──────────┐        ╔══ Salzgräber · Elite: Flink ══════╗    Ebene 2 │
│ │ Minikarte│        ╚═══════════════════════════════════╝            │
│ └──────────┘                                                         │
│                                                                      │
│                            ( Spielwelt )                             │
│                                                                      │
│  ╭───╮                                                       ╭───╮   │
│  │ ▓ │   [LMB] [RMB] [ 1 ] [ 2 ] [ 3 ]  [Leertaste]  [Q ×3]  │ ☼ │   │
│  ╰───╯   ═══════════════════ Erfahrung ═══════════════════   ╰───╯   │
│ Blutphiole                                                  Laterne  │
└──────────────────────────────────────────────────────────────────────┘
```

- **Blutphiole** (links): Glasgefäß mit dunkelroter Flüssigkeit, die mit dem Leben sinkt; leichtes Schwappen.
- **Laterne** (rechts): SVG-Laterne, deren Flamme mit der Glut wächst und die Farbe wechselt (dunkelrot bei Dämmer → orange → hellgelb bei Lodern).
- **Fertigkeitsleiste:** Icons, Glutkosten, Abklingzeit als kreisförmiges Ausblenden (CSS `conic-gradient`); ausgegraut, wenn die Glut nicht reicht.
- **Gegnerleiste** oben mittig bei Hover; Elites mit Affixen, Boss mit Phasenmarken.
- **Schadenszahlen**, **Beute-Labels**, **Minikarte** mit Fog of War.
- **Stil:** dunkles Eisen, schmale Goldrahmen (`#b08d57`), Pergament-Tooltips, Serifen-Systemschriften (`"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif`).

---

## 11. Kampfgefühl

| Element | Vorgabe |
|---|---|
| **Hitstop** | Simulation hält 45 ms an (Krit 90 ms, Boss-Phasenwechsel 150 ms); Partikel und Shake laufen weiter |
| **Treffer-Blitz** | getroffener Gegner leuchtet 80 ms weiß (Emissive) |
| **Rückstoß** | 0,3 m normal, 1,0 m bei schweren Treffern; Aschlinge fliegen weiter |
| **Screenshake** | Trauma-Modell: Ausschlag = Trauma², Abbau 1,5/s; Krit +0,25, Glutnova +0,6 |
| **Schadenszahlen** | steigen im Bogen auf; Krit größer und orange |
| **Partikel** | Funken (Metall), Asche (Aschlinge), dunkles Blut (Salzgräber), Wachstropfen (Kerzenmönch) |
| **Boden-Decals** | Blut-, Asche- und Brandflecken, verblassen nach 20 s |
| **Telegraphs** | rote Bodenfläche (`#d8262a`), die sich von innen füllt; 0,6–1,2 s |
| **Tod** | 0,4 s Kippen → 0,8 s Auflösen (Dissolve-Shader) mit aufsteigender Asche; Aschlinge zerplatzen in Glutfunken |
| **Eingabe** | Puffer von 150 ms; Bewegung bricht die Erholungsphase eines Angriffs ab |
| **Held getroffen** | roter Bildschirmrand-Puls, tiefer Ton, Laterne flackert |
| **Kamera** | kurzer Zoom-Impuls bei Glutnova und Stufenaufstieg |
| **Ton** | jeder Treffer mit leichter Tonhöhenvariation (±8 %) |

---

## 12. Grafik – vollständig aus Code

### 12.1 Stil: „Gotisches Low-Poly mit Glut“

Kantige, bewusst handgemachte Formen mit **Flat Shading** und niedriger Segmentzahl (5–8): Figuren aus facettierten Formen, die je Gelenk zu einem Stück verschmelzen (modelliert, ENTSCHEIDUNGEN 67), Requisiten aus Grundkörpern. Die Stimmung entsteht durch **Licht**: fast schwarze Umgebung, warme Lichtinseln, Nebel, Bloom auf allem, was glüht. Vorbild ist die Wirkung von Kerzenlicht in einem Bergwerk, nicht Fotorealismus.

### 12.2 Palette

| Rolle | Farbe |
|---|---|
| Leere / Nebel | `#07060a` |
| Schatten | `#16131a` |
| Stein dunkel / mittel / hell | `#2a2622` / `#3a3530` / `#4d463e` |
| Salz | `#cfd6d8` |
| Holz / Leder | `#4a3222` |
| Rost / Messing | `#8a5a2b` |
| Stahl | `#6e7378` |
| Glut tief / Glut / Glut hell / Flammenkern | `#c2410c` / `#ff7a1a` / `#ffb347` / `#ffe2a8` |
| Blut | `#6e0f12` |
| Schattenmagie | `#6b3fa0` |
| Gefahr (Telegraphs) | `#d8262a` |
| UI-Gold | `#b08d57` |

### 12.3 Werkzeugkasten

| Element | Technik |
|---|---|
| **Figuren** | Modelliert (`art/sculpt.ts`): je Gelenk Signed Distance Fields (facettierte Prismen, Ebenenkörper, Ellipsoide, weiche Übergänge, Schnitte, Bemalung), vernetzt mit Surface Nets und Dual-Contouring-Ecken, nach Quadriken vereinfacht, je Fläche schattiert (Verdeckung, Bodennähe, abgegriffene Metallkanten); Gefertigtes als harte Grundkörper; ein `SkinnedMesh` je Figur, vernetzt beim Laden in Workern |
| **Requisiten** | three.js-Grundkörper (Box, Cylinder, Cone, Sphere, Lathe, Extrude, Torus) in einer Gelenk-Hierarchie; nach dem Aufbau pro Gelenk zu einer Geometrie zusammengeführt, Farben als Vertexfarben |
| **Texturen** | fBm- und Worley-Rauschen in Canvas 2D → `CanvasTexture` (Steinboden mit Fugen, Fels mit Salzadern, Holz, Glutrisse); beim Start erzeugt, kachelbar, gecacht |
| **Licht & Stimmung** | Lichtpool, Nebel, ACES-Tonemapping, Bloom, Farbkorrektur, Vignette, Filmkorn |
| **Effekte** | Partikelsystem (instanzierte Quads, additiv), Boden-Decals, Dissolve-Shader, Lichtsäulen (Zylinder mit Verlaufs-Shader), Telegraph-Shader |
| **Feuer** | Partikel + flackerndes Pool-Licht + additive Glow-Sprites |
| **Augen & kleine Lichter** | instanzierte additive Sprites (eine Draw-Call-Gruppe für alle) |
| **Icons** | Canvas 2D: parametrische Klingen, Köpfe, Rüstungsteile; Glanzlicht, Rahmen und Glühen je Seltenheit |
| **HUD** | HTML/CSS (Verläufe, Rahmen, `conic-gradient`) und Inline-SVG (Phiole, Laterne) |

**Requisiten Akt 1:** Glutschale (Lathe-Schale auf Dreifuß), Förderkorb (Holzrahmen, Seil, Korb), Stützbalken, Salzkristall-Cluster (Oktaeder, leicht emissiv), Loren und Schienen, Fässer, Kisten, Truhen, Knochenhaufen, Kerzennischen.

### 12.4 Beispiel: eine modellierte Figur

```ts
// Skizze nach art/models/salzgraeberSculpt.ts: Gelenke, dann Formen je Gelenk, harte Teile für Gefertigtes
function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.95, 0]);
  f.joint('armR', 'body', [0.3, 0.52, 0]);
  return f;
}
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  f.add(prism([0, 1.12, 0], [0, 1.42, 0.02], 0.12, 0.155, 7, 0.2), { ...B, color: PAL.bone, blend: 0.03 }); // Brustkorb, 7 Facetten
  f.cut(slab([0, 1.17, 0.17], [0.2, 0.012, 0.05], 0.004), { bone: 'body', blend: 0.006 });                 // Spalt zwischen den Rippen
  f.paint(ball([0.04, 1.632, 0.125], 0.022), EYE, 2.2);                                                   // Glut in der Augenhöhle
  f.part('body', cyl(0.18, 0.18, 0.018, 10), PAL.rust, { pos: [0, 0.717, 0.035] });                       // Helmkrempe: hart
}
export const SALZGRAEBER: FigureSpec = { skeleton, sculpt, height: 1.75,
  mesh: { cell: 0.02, min: [-0.45, -0.02, -0.3], max: [0.45, 1.84, 0.92], tol: 0.009 },                 // Gitter und Vereinfachung
  material: { roughness: 0.85, metalness: 0.05 } };
```

### 12.5 Prozedurale Animation

| Animation | Umsetzung |
|---|---|
| **Gehen** | Phase φ += Tempo · dt · 2π / 1,6 m; Beine ±0,6 · sin φ; Arme ∓0,4 · sin φ; Hüfte hebt sich um 0,04 · \|sin φ\|; Oberkörper 0,08 rad nach vorn |
| **Idle** | Atmen: Oberkörper skaliert 1 + 0,015 · sin(1,8 t); Laterne pendelt nach |
| **Angriff** | 0–30 % Ausholen (ease-in), 30–50 % Schlag (schnell, ease-out, **Treffer-Frame bei 45 %**), 50–100 % Erholung. Schaden wird ausschließlich im Treffer-Frame berechnet |
| **Treffer** | 0,12 s Zurückkippen um 0,25 rad |
| **Tod** | Kippen und Auflösen (siehe Abschnitt 11) |
| **Übergänge** | 0,1 s Überblendung der Gelenkwinkel |

### 12.6 Licht-Setup (das Wichtigste)

- **Renderer:** WebGL2, ACES-Filmic-Tonemapping, sRGB-Ausgabe, Pixelratio höchstens 1,5 (Qualitätsstufe „Hoch“: 2).
- **Umgebung:** sehr schwaches HemisphereLight (oben kühles Violett `#2a2440`, unten fast schwarz), sodass unbeleuchteter Boden bei etwa 6 % Helligkeit liegt.
- **Nebel:** `FogExp2` in `#07060a`.
- **Laterne:** PointLight in warmem `#ffb35c`, Reichweite = Lichtradius, Flackern: Intensität × (1 + 0,08 · Rauschen(t · 6)).
- **Lichtpool:** genau **8 PointLights**, beim Start erzeugt und nie hinzugefügt oder entfernt – eine veränderte Lichtanzahl erzwingt in three.js eine Neukompilierung der Shader (Ruckler). Glutschalen, Projektile und Explosionen leihen sich Lichter nach Priorität (Laterne > Boss > Glutschalen > Effekte) und Nähe zur Kamera; freie Lichter haben Intensität 0.
- **Unechte Lichter:** Kerzen, Augen und weit entfernte Feuer als additive Glow-Sprites ohne echte Lichtquelle.
- **Schatten:** weiche Blob-Schatten unter allen Figuren; echte Schatten nur in der Qualitätsstufe „Hoch“ (ein SpotLight von oben auf den Helden).
- **Post-Effekte:** Bloom mit hoher Schwelle (nur Emissives blühen), Vignette, Farbkorrektur (Schatten Richtung Violett, Lichter Richtung Orange), dezentes Filmkorn.

### 12.7 Lesbarkeitsregeln

1. Der Held ist immer sofort zu finden – er trägt die Lichtquelle.
2. **Farbcodes:** Gegneraugen rot/orange/violett; Spielereffekte warmes Gold; Gefahr = Rot mit Füllanimation; Interaktion = weiß-goldener Umriss bei Hover.
3. **Silhouettenregel:** Jeder Gegnertyp ist als schwarzer Schattenriss erkennbar (Größe, Haltung, Waffe).
4. Glut-Orange ist ein Akzent: höchstens ~15 % der Bildfläche sind sehr hell.
5. Im erkundeten Bereich gibt es kein reines Schwarz – der Boden bleibt erkennbar.

### 12.8 Art-Review mit Screenshots

Claude Code kann eigene Grafik **ansehen**: Ein Playwright-Skript (`npm run shots`) öffnet deterministische Szenen (`?shot=combat&seed=1`) und speichert PNGs, die Claude liest und gegen die Lesbarkeitsregeln prüft. Dazu kommt eine **Galerie** (`?scene=gallery`) mit allen Modellen und Icons nebeneinander. So entsteht die Schleife *bauen → Screenshot → bewerten → verbessern*.

---

## 13. Audio – vollständig aus Code

- **Technik:** WebAudio. Start nach dem ersten Klick (Autoplay-Regeln der Browser).
- **Vorberechnung:** Jeder Effekt wird beim Start per `OfflineAudioContext` in 3–4 Varianten in AudioBuffer gerendert; Abspielen mit ±8 % Tonhöhenvariation. Höchstens 24 gleichzeitige Stimmen.

| Klang | Rezept |
|---|---|
| Schwerthieb | Rauschen durch Bandpass-Sweep 2 kHz → 600 Hz, 120 ms |
| Treffer (Körper) | Rauschstoß + Sinus-„Thump“ bei 90 Hz, 80 ms |
| Treffer (Metall/Knochen) | drei unharmonische Sinustöne 800–2400 Hz, schnelles Abklingen |
| Feuer / Flammenwirbel | Rauschen durch Tiefpass mit LFO, Fauchen |
| Glutnova | tiefer Sinus-Abfall 120 → 30 Hz + Rauschexplosion + Hall |
| Glutfunke einsammeln | Sinus-Glissando 900 → 1400 Hz, 60 ms |
| Beute | Gewöhnlich: dumpfes Klacken · Magisch: heller Ping · Selten: Zweiklang · Glutgeschmiedet: Moll-Akkord + Glocke mit Hall |
| Herzschlag (Dämmer) | zwei tiefe Sinusimpulse bei 55 Hz |
| Schritte | kurzes gefiltertes Rauschen, variiert |
| Stufenaufstieg | aufsteigendes Arpeggio mit Glocke |

- **Atmosphäre:** Drone aus zwei leicht verstimmten Sägezahn-Oszillatoren durch einen Tiefpass (~200 Hz) mit langsamem LFO; Wind = Rauschen durch wandernden Bandpass; Wassertropfen als Sinus-Pings mit Hall alle 3–9 s.
- **Hall:** `ConvolverNode` mit prozedural erzeugter Impulsantwort (exponentiell abklingendes Rauschen, 2,5 s) – „Bergwerkshall“.
- **Musik (ab Phase 1):** generatives Dark Ambient in phrygisch d; langsame Pads, vereinzelte Glockentöne; im Kampf blendet eine Trommelschicht (tiefe Rausch-Toms) ein. *Umgesetzt in V6 (`data/music.ts`, `audio/music.ts`), mit eigener Akkordfolge für Siedlung, Mine und Grubenvogt (ENTSCHEIDUNGEN 50).*
- **Mixer:** Master → Busse für Musik, Effekte und Atmosphäre; Lautstärkeregler; Kompressor am Master gegen Übersteuern in Massenkämpfen.

---

## 14. Technik

### 14.1 Stack

| Bereich | Wahl | Begründung |
|---|---|---|
| Sprache | TypeScript (strict) | Typen helfen Claude Code bei großen Änderungen |
| Build | Vite | schneller Dev-Server, statischer Build |
| Rendering | `three` (WebGLRenderer, WebGL2) – **einzige Laufzeit-Abhängigkeit** | ausgereift; Licht, Nebel, Post-Effekte vorhanden |
| UI | HTML/CSS über dem Canvas, kein Framework | einfach, gut stylebar |
| Tests | Vitest (Logik), Playwright (Smoke-Test, Screenshots) | Logik prüfbar, Grafik sichtbar |
| Auslieferung | statischer Ordner (GitHub Pages, itch.io) | kein Server nötig |

**Warum 3D statt 2D-Sprites?** Ohne Zeichner sind handgemachte Sprites in acht Blickrichtungen kaum konsistent zu erzeugen. Prozedurale 3D-Modelle mit echtem Licht wirken aus jeder Richtung stimmig, und das dynamische Licht ist ohnehin Kern der Spielmechanik.

### 14.2 Ordnerstruktur

```
aschenkrone/
├─ index.html
├─ package.json · tsconfig.json · vite.config.ts
├─ docs/                  Konzept, Prompts
├─ src/
│  ├─ main.ts             Einstieg, Szenenwahl (?scene, ?shot)
│  ├─ core/               Loop (fester Zeitschritt), Input, RNG, Event-Bus, Konfiguration, Debug
│  ├─ world/              Dungeon-Generator, Kachelkarte, Pfadfindung (A*, Flussfeld), Fog of War
│  ├─ game/               Entities, Held, Gegner-KI, Projektile, Glut/Licht-Logik, Spawner, Ebenenablauf
│  ├─ combat/             Schadensformeln, Fertigkeiten, Statuseffekte, Treffererkennung
│  ├─ items/              Gegenstandsgenerator, Affixe, Namen, Inventar, Werte-Aggregation
│  ├─ data/               Tabellen: enemies, skills, bases, affixes, uniques, floors
│  ├─ render/             Szene, Kamera, Lichtpool, Wand-Ausblendung, Post-Effekte, Partikel, Decals
│  ├─ art/                Palette, Materialien, Texturen, Modell-Baukasten, models/, Icons
│  ├─ audio/              Synth-Rezepte, Mixer, Atmosphäre
│  ├─ ui/                 HUD, Inventar, Tooltips, Menüs, Schadenszahlen, Minikarte
│  └─ i18n/de.ts          alle sichtbaren Texte
├─ tests/                 Vitest
├─ e2e/                   Playwright: Smoke-Test, Screenshot-Szenen
└─ scripts/               z. B. check-assets.mjs
```

### 14.3 Architekturprinzipien

- **Simulation und Darstellung getrennt:** `game/`, `combat/`, `items/` und `world/` kennen kein three.js. `render/` liest den Spielzustand und gleicht Meshes ab. So bleibt die Logik testbar, und Balancing-Simulationen laufen ohne Grafik.
- **Fester Zeitschritt** von 1/60 s mit Akkumulator (max. 5 Schritte pro Frame); das Rendern interpoliert. Hitstop hält nur die Simulation an.
- **Datengetrieben:** Ein neuer Gegner oder Gegenstand ist ein Tabelleneintrag in `data/`, wo immer möglich ohne neuen Code.
- **Deterministisch:** seeded RNG (z. B. sfc32) je Subsystem (Welt, Beute, Kampf); `?seed=` macht Fehler reproduzierbar.
- **Event-Bus** für Querschnittsthemen: `hit` → Sound, Partikel, Zahlen, Shake.
- **Objekt-Pools** für Partikel, Projektile, Schadenszahlen und Decals – keine Allokationen pro Frame im Kampf.

### 14.4 Bewegung, Pfade, Kollision

- **Held:** Klick → A* auf dem Kachelgitter (8 Richtungen, keine Eckenschnitte) + Glättung über Sichtlinien.
- **Gegner:** ein **Flussfeld** (Dijkstra ab der Heldenkachel, neu berechnet bei Kachelwechsel, Radius 40 Kacheln) statt A* pro Gegner – skaliert auf Hunderte Gegner.
- **Kollision:** Kreise gegen Gitterwände; Gegner untereinander mit weicher Separation.
- **Zielerfassung:** Bodenpunkt per Strahl gegen die Ebene y = 0; Gegner per Bildschirmabstand zu ihren projizierten Positionen (verzeihender und schneller als Mesh-Raycasts).
- **Wand-Ausblendung:** Wände zwischen Kamera und Held senken sich in 0,15 s auf 25 % Höhe – der Held wird nie verdeckt.

### 14.5 Kamera

PerspectiveCamera mit 35° Sichtfeld, fest aus 45° Gierwinkel und ~55° Neigung, Abstand 20 m (Mausrad 15–26 m), fest auf den Helden (interpolierte Position) ausgerichtet – ohne Vorlauf und Nachführen (Spieltest: die Kamera „justierte nach“, siehe ENTSCHEIDUNGEN 47).

### 14.6 Performance-Budget

| Kennzahl | Ziel |
|---|---|
| Bildrate | 60 FPS auf Mittelklasse-Laptop mit integrierter GPU, 1080p |
| Draw Calls | ≤ 400 im Prototyp mit 60 Gegnern (später ≤ 250 mit instanzierten Rigs) |
| Dynamische Lichter | 8 (Pool) |
| Gleichzeitige Gegner | ≥ 60 aktiv (später ≥ 150) |
| Partikel | ≤ 3000 |
| JS-Bundle | < 400 KB gzip |
| Zeit bis spielbar | < 3 s inklusive Textur- und Klangerzeugung |

Mittel: InstancedMesh für Boden, Wände und Requisiten; Figuren als ein `SkinnedMesh` (ein Draw Call, Geometrie je Typ geteilt), Material pro Figur geklont (nötig für den Treffer-Blitz, ohne neue Shader). Später: **instanzierte Rigs** – ein InstancedMesh pro Gegnertyp und Gelenk, Gelenkmatrizen auf der CPU berechnet.

### 14.7 Speichern & Auslieferung

- **Speichern:** `localStorage`, versioniertes Schema mit Migration; automatisch beim Ebenenwechsel und nach Inventaränderungen.
- **Auslieferung:** `vite build` mit `base: './'`, GitHub-Action veröffentlicht `aschenkrone/dist` auf GitHub Pages.
- **Browser:** aktuelle Versionen von Chrome, Edge, Firefox, Safari; ohne WebGL2 erscheint eine verständliche Meldung.

---

## 15. Balancing: Formeln & Startwerte

### 15.1 Held (Aschenritter)

| Wert | Start | Pro Stufe |
|---|---|---|
| Leben | 120 | +14 |
| Rüstung | 10 | +2 |
| Lauftempo | 5,0 m/s | – |
| Maximale Glut / Startglut | 100 / 60 | – |
| Kritchance / Kritschaden | 5 % / ×1,5 | – |
| Lebensregeneration | 1 %/s nach 5 s ohne Schaden (nicht in Finsternis) | – |
| Heiltränke | Start 3, max. 5; Drop 8 % pro Gegner; Glutschalen füllen auf 3 auf | – |
| Startwaffe | Rostiges Kurzschwert, 5–9 Schaden | – |

### 15.2 Gegner (Grundwerte bei Gegnerstufe 1)

| Gegner | Leben | Schaden | Angriffstakt | Tempo | Reichweite | XP |
|---|---|---|---|---|---|---|
| Aschling | 18 | 7 | 1,0 s | 4,2 m/s | 1,2 m | 6 |
| Salzgräber | 45 | 15,5 (Hieb mit 0,7 s Vorlauf) | 2,0 s | 3,0 m/s | 1,8 m | 14 |
| Kerzenmönch | 30 | 12 (Projektil 9 m/s) | 2,2 s | 2,6 m/s | 10 m | 16 |
| Schattenbrut | 25 | 10,5 | 1,2 s | 5,0 m/s | 1,2 m | 4 |
| Grubenvogt | 2100 bei Stufe 7 | 38 / Stampfen ×1,1 / Ansturm ×1,25 | – | 2,4 m/s (P3: 3,1) | – | 400 |

Schaden seit V7 etwa ×1,75 gegenüber dem ursprünglichen Konzept (4 / 9 / 7 / 6 / 22, Boss 1400 Leben, Stampfen und Ansturm fest 30 / 35), siehe ENTSCHEIDUNGEN 53.

**Skalierung:** Gegnerstufe = 1 + 2 · (Ebene − 1), also 1 / 3 / 5 / 7 / 9 / 11 (Prototyp mit drei Ebenen: 1 + 3 · (Ebene − 1)).
Leben × 1,15^(Stufe−1) · Schaden × 1,15^(Stufe−1) (bis V6: 1,10) · XP × 1,10^(Stufe−1).
**Elites:** Leben ×3,5, Schaden ×1,65, XP ×4 (bis V6: ×3 / ×1,5).

### 15.3 Formeln

| Größe | Formel |
|---|---|
| Schaden | Wurf(min, max) × Fertigkeitsfaktor × (1 + Σ %Schaden) × Krit × 1,15 (geblendet) × 1,25 (verwundbar) |
| Schadensreduktion | Rüstung / (Rüstung + 40 + 12 × Angreiferstufe), höchstens 75 % |
| Waffenschaden nach Gegenstandsstufe | Basis × (1 + 0,12 × (iLvl − 1)) |
| XP bis zur nächsten Stufe | round(50 × Stufe^1,5) |
| Lichtradius | 3 m + 9 m × Glut / MaxGlut |
| Gegenstandsstufe (iLvl) | = Stufe des Gegners bzw. der Truhe |

Gegner haben im Prototyp keine Rüstung, nur Leben.

### 15.4 Beute

| Quelle | Drop |
|---|---|
| Normaler Gegner | 12 % Chance auf einen Gegenstand |
| Elite | 2 Gegenstände, mindestens magisch |
| Truhe | 2–3 Gegenstände |
| Grubenvogt | 4 Gegenstände: Vogtslaterne garantiert, mindestens 1 seltener |

**Seltenheitsgewichte:** 63 / 33 / 3 / 1 (Gewöhnlich / Magisch / Selten / Glutgeschmiedet), ursprünglich 60 / 30 / 9 / 1 (siehe ENTSCHEIDUNGEN 48); **im Prototyp 55 / 30 / 12 / 3**, damit glutgeschmiedete Beute im 15-Minuten-Lauf vorkommt.

### 15.5 Erwarteter Verlauf (Prototyp)

| Ebene | Größe | Gegner (ca.) | XP (ca.) | Heldenstufe am Ende |
|---|---|---|---|---|
| 1 | 48 × 48 | 60 | 540 | 4 |
| 2 | 56 × 56 | 70 | 840 | 5–6 |
| 3 + Boss | 64 × 64 | 80 + Boss | 1300 + 700 | 7–8 |

Zielzeit für einen vollständigen Lauf: **12–20 Minuten**.

---

## 16. Fahrplan

| Phase | Frage | Inhalt | Ergebnis |
|---|---|---|---|
| **0 – Prototyp** | Macht der Kern Spaß? | Aschenritter, 3 Ebenen Salzminen, 4 Gegnertypen + Grubenvogt, Laternen-Mechanik, Beute, Inventar, Stufen 1–10, Audio | spielbarer 15-Minuten-Lauf → [`PROTOTYP-PROMPT.md`](PROTOTYP-PROMPT.md) |
| **1 – Vertical Slice** | Hält es einen Akt lang? | Hub „Letzte Flamme“ mit 4 Figuren, Händlerin, Speichern, Akt 1 mit 6 Ebenen, Glutrunen, Talentbaum Ritter, Tagebuchseiten, Musik | Akt 1 in ~1,5 Stunden |
| **2 – Breite** | Trägt die Mechanik mehrere Klassen? | Lichtweberin, Akt 2, alle Elite-Affixe, 20 Glutgeschmiedete, Schmiede-Crafting | 2 Klassen, 2 Akte |
| **3 – Tiefe** | Gibt es einen Grund weiterzuspielen? | Schattenläufer, Akt 3, Finale mit Wendung, Glutschächte, Neues Spiel+ | inhaltlich vollständig |
| **4 – Feinschliff** | Ist es veröffentlichungsreif? | Optionen, Gamepad, Qualitätsstufen, instanzierte Rigs, Balancing-Simulationen, Barrierefreiheit (Farbenblind-Modus für Seltenheiten), Auslieferung | öffentliche Version |

**Erfolgskriterien des Prototyps:**
- Nach 15 Minuten will man „noch eine Ebene“.
- Testspieler verstehen die Laterne ohne Erklärung innerhalb von 2 Minuten.
- Jede Fertigkeit wird im Lauf benutzt; niemand spielt nur mit der linken Maustaste.

---

## 17. Entwicklung mit Claude Code

1. **Gedächtnis:** Eine `aschenkrone/CLAUDE.md` hält Befehle, harte Regeln, Art-Regeln und den Screenshot-Ablauf fest. Claude Code lädt sie in jeder Sitzung.
2. **Planen vor Bauen:** Größere Schritte im Plan-Modus beginnen, Plan prüfen, dann umsetzen lassen.
3. **Meilensteine:** pro Sitzung ein Meilenstein. Danach immer: Typprüfung, Tests, Build, Screenshots, Selbstprüfung, Commit.
4. **Sehen statt raten:** Claude betrachtet die Screenshots selbst. Eigene Screenshots oder Bildschirmaufnahmen in den Chat zu legen, beschleunigt Korrekturen zusätzlich.
5. **Reproduzierbarkeit:** Fehler immer mit Seed melden („`?seed=42&floor=2`, im zweiten Raum bleiben Aschlinge an der Wand hängen“).
6. **Konkretes Feedback:** „Die Aschlinge heben sich nicht vom Boden ab – mehr Glutrisse, hellere Augen“ statt „sieht nicht gut aus“.
7. **Kontext klein halten:** kleine Module (< ~400 Zeilen), Inhalte in Tabellen; neue Inhalte lassen sich so ohne Lesen der ganzen Engine ergänzen.
8. **Folge-Prompts:** in [`PROTOTYP-PROMPT.md`](PROTOTYP-PROMPT.md) unter „Folge-Prompts“.

---

## 18. Risiken & Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
|---|---|
| Prozedurale Modelle wirken billig | strenger, bewusster Stil (Flat Shading, Palette, Silhouetten); das Licht trägt die Stimmung; Galerie-Review nach jedem Meilenstein |
| Performance bei vielen Figuren und Lichtern | Lichtpool, zusammengeführte Geometrie, Instancing, Draw-Call-Prüfung im Screenshot `bench` |
| Die Laterne frustriert | Grundangriffe erzeugen Glut, Glutschalen als Sicherheitsnetz, Mindestradius 3 m; Werte per Simulation abstimmen |
| Wände verdecken den Helden | Wand-Ausblendung ab dem ersten Meilenstein |
| Umfang wächst unkontrolliert | fester Prototyp-Umfang mit expliziten Nicht-Zielen; Phasenplan |
| Browser blockiert Audio | Audio startet mit dem ersten Klick auf dem Titelbildschirm |
| Software-WebGL in Headless-Tests ist langsam | deterministische, statische Screenshot-Szenen; Performance über Draw Calls (`renderer.info`) statt FPS messen |
| Kontextgrenzen in Claude Code | kleine Module, datengetriebene Inhalte, CLAUDE.md, ein Meilenstein pro Sitzung |
