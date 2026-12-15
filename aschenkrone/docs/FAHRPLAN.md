# Fahrplan: vom Prototyp zum fertigen Spiel

**Entscheidung (Dezember 2026):** Zuerst wird das Spiel fertig gebaut, mit Steam als Ziel im Hinterkopf. Die Steam-Umstellung selbst (Desktop-Build, Steamworks, Shopseite) folgt in Phase 4. Jede Entscheidung bis dahin soll diesen Schritt billig halten; dafür gelten die **Steam-Leitplanken** unten.

Grundlage: [`KONZEPT.md`](KONZEPT.md), Abschnitt 16. Stand: Phase 0 (Prototyp) ist abgeschlossen, siehe [`ABNAHME.md`](ABNAHME.md).

## Steam-Leitplanken (gelten ab sofort für jede Änderung)

| # | Leitplanke | Warum | Wie |
|---|---|---|---|
| L1 | **Plattformneutral speichern** | Steam Cloud synchronisiert Dateien, keine Browser-Speicher. | Alles Persistente läuft über `src/platform/storage.ts`. Nie direkt `localStorage` benutzen. Spielstände als *eine* kleine, versionierte JSON-Datei. |
| L2 | **Eingaben als Aktionen** | Für das Steam Deck braucht es Gamepad-Steuerung. | Neue Bedienung nicht an rohe Tasten oder Hover koppeln. Tooltips und Menüs müssen später auch per Fokus bzw. Auswahl erreichbar sein. |
| L3 | **UI für 1280×800 bis 4K** | Das Steam Deck hat 1280×800 (16:10). | Layouts mit relativen Größen, Text bei 1280×800 nicht unter 12 px. Shots zusätzlich in 1280×800 prüfen. |
| L4 | **Alle Texte in `T`** (`i18n/de*.ts`, `i18n/en*.ts`) | Englisch ist für Steam Pflicht-Reichweite, weitere Sprachen sollen nur Textdateien kosten. | Keine Texte in Bildern, Icons oder Shadern. Satzbau nicht in Code zusammenstückeln, außer über Funktionen in `T` (auch Zahlen und Daten: `T.num`, `T.date`). Jeder neue Text auch auf Englisch; der Typ `Texts` lässt keinen fehlenden Schlüssel durch. `T` nie beim Laden eines Moduls auswerten, sondern erst beim Gebrauch (ENTSCHEIDUNGEN 79). |
| L5 | **Erfolge als Daten** | Steam-Errungenschaften brauchen später nur ein Mapping. | Erfolge in `data/achievements.ts`, ausgelöst über `game.bus`-Ereignisse. Vorerst lokal gespeichert. |
| L6 | **Keine Web-only-Abhängigkeiten** | Electron bzw. der Desktop-Build soll ohne Umbau laufen. | Keine externen URLs, keine Service Worker, kein `window.open`. Vollbild, Beenden und Fenster laufen über ein späteres `platform`-Modul. |
| L7 | **Leistungsbudget Steam Deck** | Das Deck hat eine schwache GPU. | Bench-Szene: ≤ 400 Draw Calls, ≤ 5 ms CPU pro Frame. Qualitätsstufe „Niedrig“ muss flüssig sein. |
| L8 | **Herkunft dokumentieren** | Steam-Fragebogen zu KI-Inhalten, Rechteprüfung. | Neue Inhalte (Texte, Grafik, Klang) entstehen im Code durch Claude; Fremdmaterial gibt es nicht. In `ENTSCHEIDUNGEN.md` festhalten, falls sich das ändert. |
| L9 | **Shop-Material aus dem Code** | Kapselbilder, Screenshots und Trailer müssen konsistent sein. | Render-Pipeline (`e2e/shots.mjs` mit `--size=1920x1080`, `e2e/render-intro.mjs`, `e2e/render-trailer.mjs`, `e2e/render-cover.mjs`) pflegen statt Einzelbilder von Hand zu bauen. |

## Offene Punkte (später)

| Punkt | Gemeldet | Hinweise |
|---|---|---|
| **Spieltest der Schwierigkeit (V7, V8, Beute & Schilde)** | Dezember 2026 | Werte stammen aus dem Bot (ENTSCHEIDUNGEN 53, 64, 66). Ist es für Menschen zu hart oder zu leicht, zuerst `ENEMIES[*].dmg` (Grundschaden) bzw. `SCALING.dmg` ändern und mit `npm run tune` gegenprüfen. Akt 2 zusätzlich: `enemyLevelForFloor`, `SAINT` (Wachsheilige). Beute und Blockchance: `LOOT`, `ECONOMY`, `HERO.blockCap`, Schild-Grundtypen in `data/bases.ts`. |

## Phase 1 – Vertical Slice „Akt 1“ (Ziel: Demo-tauglich)

| Meilenstein | Inhalt | Fertig, wenn … |
|---|---|---|
| ✅ **V1 Spielstände** | Speicher-Abstraktion (L1), Spielstand (Held, Inventar, Ausrüstung, Fortschritt), automatisches Speichern, Titelmenü mit „Fortsetzen“/„Neues Spiel“, Einstellungen über dieselbe Abstraktion | Neu laden setzt Stufe, Beute und Ebene korrekt fort; beschädigte Stände werden abgefangen; Tests grün |
| ✅ **V2 Hub „Letzte Flamme“** | begehbare Siedlung (aus dem Intro-Set), vier Figuren mit Dialogen, Händlerin (Tränke, Ausrüstung, Verkauf), Währung „Splitter“, Förderkorb mit Wegpunkten | Man kann zwischen Läufen im Hub einkaufen und an erreichten Wegpunkten weitermachen |
| ✅ **V3 Akt 1 vollständig** | 6 Ebenen statt 3, Wegpunkte alle 2 Ebenen, Tagebuchseiten, mehr Raum-/Deko-Vielfalt, Boss auf Ebene 6, einfache Aufträge der Chronistin | Akt 1 dauert ca. 1,5 h; Bot-Simulation trifft die Kurve — *Simulation: zwei Stufen pro Ebene, alle Seeds gewonnen; Spieldauer geschätzt 1–1,5 h (ENTSCHEIDUNGEN 33), Spieltest steht aus* |
| ✅ **V4 Heldenaufstieg: Glutrunen & Talentbaum** | Fertigkeiten nach Stufe, 3 Runen pro Fertigkeit (gefunden, nicht gekauft), Talentbaum Aschenritter (3 Zweige à 8 Knoten, ein Punkt pro Stufe), Heldenbuch (T), Umlernen bei der Chronistin, datengetrieben | Jede Rune verändert sichtbar das Spiel; Tests für Werte-Aggregation — *Tests für Freischaltung, Talentregeln, Werte, Runen, Spielstand v4; Simulation weiter ohne Tode (ENTSCHEIDUNGEN 34–39)* |
| ✅ **V5 Schmiedin & Lampenmacher** | Zerlegen → Asche/Glutkerne, Affix umschmieden, Laternen-Upgrades | Crafting-Schleife funktioniert und ist balanciert — *zuerst die Wirtschaft gestrafft (Tränke teurer, halb so viele Splitter, Seltenheiten nach Konzept). Umschmieden: eine Eigenschaft je Gegenstand, Werte nie über der Gegenstandsstufe, steigende Kosten. Fassungen als Abwägung. Gieriger Schmiede-Bot: Schaden ±0, Zähigkeit ca. +10 %, schwache Läufe werden besser, starke nicht (ENTSCHEIDUNGEN 40–46)* |
| ✅ **V6 Musik & Atmosphäre** | generative Musik (phrygisch d, Kampfschicht), Hub-Atmosphäre | Musik reagiert auf Kampf/Ruhe; Lautstärkeregler — *Flächen, Glocken und Akkordfolge je Ort (Siedlung, Mine, Grubenvogt), Trommeln und Puls nach Zahl der jagenden Gegner, dünner in der Finsternis. Siedlung: offener Wind, großes Feuer nach Entfernung, Branns Amboss im Takt seiner Animation. Eigener Musikregler, Hall je Bus. Tests: Tonart und Muster (Unit), Pegel, Ortswechsel, Trommeln, Regler (`e2e/music.mjs`); ENTSCHEIDUNGEN 50–52* |
| ✅ **V7 Erfolge, Balancing, Feinschliff** | lokale Erfolge (L5), Balancing per Bot, Spieltests, Bugfixes | Akt 1 ist als **Steam-Demo** vorzeigbar — *27 Erfolge im Profil (Einblendung, Liste im Pausenmenü und auf dem Titel), Schwierigkeit deutlich erhöht (Gegnerschaden ×1,75 auf Ebene 1 bis ×2,7 auf Ebene 6, stärkere Elites und Grubenvogt, Tränke beim Wiederbeleben), Bot-Fehler bei Glutschalen und Truhen behoben, Schrift in kleinen Fenstern, Siegbildschirm als Ende von Akt 1; Grafik-Feinschliff (Glutschalen-Feuer, Schulterplatten, Laternen-Anzeige, Titel ohne HUD); Tests: Erfolge (Unit, `e2e/achievements.mjs`), Layout (`e2e/layout.mjs`); ENTSCHEIDUNGEN 53–58. **Offen: Spieltest der neuen Schwierigkeit durch Menschen.*** |

## Phase 2 – Breite

**Akt 2** (Versunkene Sonnenkathedrale, Boss Wachsheilige), alle Elite-Affixe, 20 glutgeschmiedete Gegenstände. Das Spiel bleibt bei einer Klasse, dem Aschenritter (ENTSCHEIDUNGEN 69). Kein Tutorial und keine Einsteigerhinweise (Wunsch des Inhabers).

| Meilenstein | Inhalt | Fertig, wenn … |
|---|---|---|
| ✅ **V8 Akt 2 „Die versunkene Sonnenkathedrale“** | Ebenen 7–12 im Kathedralen-Stil, drei neue Gegner, Bosskampf gegen die Wachsheilige, Beute ab Stufe 12, Seiten, Aufträge, Musik, Erfolge | Akt 2 ist von der Siedlung aus spielbar und schließt mit eigenem Ende; Bot gewinnt beide Akte — *Kathedralen-Generator (symmetrische Räume, Säulenhallen, Bänke, Sarkophage, Buntglas, Wachs), Marmor und Quadermauern aus dem Code; Wachsgeweihte, Glasengel, Glockenträger; Wachsheilige mit kriechendem Wachs, das nur Glutschalen schmelzen; Unikat „Schein der Heiligen“, sechs neue Grundtypen, vierte Affixstufe; zwölf Seiten, fünf Aufträge, Kathedralen-Musik und -Atmosphäre, acht Erfolge, Spielstand v6. Bot: 6/6 Siege, 1–4 Tode über beide Akte (ENTSCHEIDUNGEN 59–64). **Offen: Spieltest durch Menschen.*** |
| ✅ **Beute & Schilde** (Spieltest-Rückmeldung) | Schilde für Einhandwaffen, Hämmer zweihändig, Fertigkeiten nach Schaden pro Sekunde, halb so viel Beute, schwächere blaue Gegenstände, kürzerer Tooltip-Vergleich | Einhand- und Zweihandwaffen sind eine echte Wahl; es fällt spürbar weniger, beide Akte bleiben schaffbar — *Schildplatz, fünf Grundtypen (rund, Drachen-, Turmschild), Block bis 40 %, Bodeneffekte und große Bossangriffe unblockbar, Startschild, Schildsturm betäubt nur mit Schild, Modell am Arm, Spielstand v7. Beute je Akt etwa halbiert (60 statt 120 Gegenstände, 10 statt 14 Tränke, 590/1000 statt 940/1730 Splitter), blau meist eine Eigenschaft und ein Viertel schwächer. Bot: 6/6 Siege, 1–5 Tode, nachlässig 3–16 (ENTSCHEIDUNGEN 65–66). **Offen: Spieltest durch Menschen.*** |
| ✅ **Figuren modelliert** (Spieltest-Rückmeldung) | Alle Figuren modelliert statt aus Grundkörpern gesteckt: Held, Gegner beider Akte mit den Bossen, die vier Figuren der Siedlung | Die Figuren wirken gearbeitet statt gebaut; die Leistung bleibt im Budget (L7) — *Modellierer aus Formfeldern (facettierte Prismen, Schnitte, Bemalung), Vernetzung mit scharfen Kanten, Vereinfachung, Schattierung je Fläche, ein Draw Call je Figur; Gefertigtes (Glocke, Glas, Kerzen, Werkzeug) als harte Teile; Vernetzen beim Laden in Workern. Alte Baukasten-Figuren entfernt. Nicht umgestellt: die Dorfbewohner im Intro, die nur als Silhouetten in der Ferne stehen (ENTSCHEIDUNGEN 67–68).* |
| ~~V9 Zweite Klasse „Lichtweberin“~~ | *gestrichen* | Die Lichtweberin war gebaut, trug spielerisch aber nicht und ist wieder entfernt (ENTSCHEIDUNGEN 69). |
| ✅ **V10 Elite-Affixe & Glutgeschmiedete** | alle Elite-Affixe aus dem Konzept, 20 glutgeschmiedete Gegenstände | Jede Elite-Eigenschaft hat eine lesbare Ankündigung; Unikate verändern das Spiel sichtbar — *neun Affixe, Ebene für Ebene eingeführt (neu Gepanzert, Spaltend, Berstend, Fesselnd, Schirmend); die Gegnerleiste kündigt jedes Elite mit Name und Wirkung je Affix an, mehrere nacheinander; je Affix ein Ring in seiner Farbe am Boden. Dabei behoben: Bodenquads (Schatten, Decals, Bodenleuchten) waren seit M1 unsichtbar. Zwölf neue Glutgeschmiedete, zusammen zwanzig, jeder ändert eine Fertigkeit, das Licht oder einen Kampf, viele mit Preis; Akt-2-Unikate erst in Akt 2. Bot: 6/6 Siege, 0–9 Tode, nachlässig 6/6 mit 6–20 (ENTSCHEIDUNGEN 70–71). **Offen: Spieltest durch Menschen.*** |

## Phase 3 – Tiefe

**Akt 3** (Der Kern, Boss Der Erloschene), Finale mit Wendung, **Glutschächte** (Endgame), **Englisch**. Neues Spiel+ ist gestrichen (ENTSCHEIDUNGEN 78).

| Meilenstein | Inhalt | Fertig, wenn … |
|---|---|---|
| ✅ **V11 Akt 3 „Der Kern“** | Ebenen 13–16 als Höhlen aus Obsidian und erstarrter Glut, drei neue Gegner, Bosskampf gegen den Erloschenen, Finale mit der Wahl über die Krone, Seiten, Aufträge, Musik, Erfolge, Beute ab Stufe 18 | Akt 3 ist von der Siedlung aus spielbar und endet mit der Wahl; Bot gewinnt alle drei Akte — *Höhlen-Generator (zellulärer Automat) mit Schloten, Glutbecken, Asche und eigenen Raum-Themen; Leerenwandler, Sonnenreste, Gefallene Aschenritter; der Erloschene saugt die Laterne aus, liegt nur am Feuer offen, Schalen lassen sich gegen ihn zünden, er löscht sie, in der dritten Phase alle zugleich; Krone tragen oder zerbrechen mit eigenem Epilog, Spielstand mit `ending`; acht Seiten, fünf Aufträge, Musik und Atmosphäre des Kerns, elf Erfolge, acht Grundtypen und das Herz des Erloschenen. Bot durch alle drei Akte: 6/6 Siege in 52–68 min, 1–16 Tode; nachlässig 6/6 mit 14–48, am Thron 3–13; seine beschworenen Gefallenen sind halb verbrannt und verschwinden, wenn der Held fällt (ENTSCHEIDUNGEN 72–75). **Offen: Spieltest durch Menschen.*** |
| ✅ **V12 Glutschächte** | Endgame nach dem Zerbrechen der Krone (KONZEPT 9.3; seit V13 nach beiden Enden) | Endlose Ebenen mit Modifikatoren, Zufallsboss alle fünf Ebenen, Beute nach Tiefe, lokale Bestenliste — *jede Fahrt ein neuer Abstieg aus Zonen aller drei Akte (Stufe 20 + 1 je Ebene), acht Modifikatoren (einer mehr alle vier Ebenen, höchstens vier), Uhr und Modifikatoren im HUD, angeglichene Bosse, Beute +5 % je Tiefe und +20 % je Modifikator, Bestenliste der zehn tiefsten Abstiege im Profil (Förderkorb, Pausenmenü, Titel), fünf Erfolge. Bot mit Helden vom Ende von Akt 3 in 60 Minuten: Glutschacht 5–8, 0–2 Bosse (ENTSCHEIDUNGEN 76–77). **Offen: Spieltest durch Menschen.*** |
| ~~V13 Neues Spiel+~~ | *gestrichen* | Die Glutschächte sind schon der Modus zum Weiterspielen; ein zweiter Durchgang mit stärkeren Gegnern brächte wenig Neues (ENTSCHEIDUNGEN 78). |
| ✅ **V13 Englisch** | Das ganze Spiel auf Englisch, Sprachwahl auf dem Titel und im Pausenmenü (vorher Phase 4) | Alle Texte, Namen und Zahlen erscheinen in der gewählten Sprache; Spielstände und Erfolge überstehen den Wechsel — *`i18n/en.ts` mit sieben Teildateien wie im Deutschen, `T` wird beim Start gesetzt (`?lang=`, sonst die gespeicherte Wahl, sonst die Systemsprache, sonst Englisch); ein Wechsel speichert und lädt neu. Gegenstandsnamen entstehen aus ihren Teilen und werden beim Laden neu gebildet, alte deutsche Namen werden erkannt. Zahlen und Daten je Sprache (`T.num`, `T.date`), Untertitel des Intros nach Zeilennummer. Glossar und Regeln in ENTSCHEIDUNGEN 79–80. Die Glutschächte öffnen jetzt nach beiden Enden (ENTSCHEIDUNGEN 78). Tests: gleiche Gestalt beider Sprachen, kein Deutsch im Englischen, kein `T` beim Laden eines Moduls (Unit), Sprachwechsel (`e2e/language.mjs`), Layout in beiden Sprachen (`e2e/layout.mjs`), Shots mit `--lang=en`.* |

## Phase 4 – Steam

| Schritt | Inhalt |
|---|---|
| Desktop-Build | Electron (gleiches Chromium auf allen Systemen), Fenster/Vollbild, Beenden, Spielstände als Datei im Nutzerordner |
| Steamworks | `steamworks.js`: Erfolge (Mapping aus L5), Steam Cloud (Spielstand-Datei), Spielsprache von Steam statt vom Browser (`platform/language.ts`), Overlay testen |
| Steam Deck | Gamepad-Steuerung (L2), 1280×800-Layout (L3), Leistung (L7) |
| Shop | Kapselbilder, Screenshots, Trailer aus der Render-Pipeline (L9); KI-Offenlegung im Inhalts-Fragebogen (L8) |
| Veröffentlichung | „Demnächst“-Seite mit Demo → Wunschlisten (z. B. Steam Next Fest) → Early Access oder Vollversion |

**Was nur der Inhaber erledigen kann:** Steamworks-Konto, Steam-Direct-Gebühr (100 US-Dollar pro Spiel), Steuer-/Bankdaten, App-ID, Altersfreigabe, Preis, Markenprüfung „Aschenkrone“. Fristen (Wartezeit nach Gebührenzahlung, Mindestlaufzeit der „Demnächst“-Seite) vor der Planung im Steamworks-Partnerbereich prüfen.
