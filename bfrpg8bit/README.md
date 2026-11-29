# Basic Fantasy 8-Bit

Ein rundenbasiertes Retro-Rollenspiel im Stil der NES-Ära (*Dragon Warrior*, *Final Fantasy I*),
umgesetzt nach den Regeln des **Basic Fantasy Role-Playing Game (3rd Edition, r107)**.
Reines HTML5 + Vanilla JavaScript, Canvas mit 256×240 Pixeln, Chiptune-Sound über die Web Audio API.
Keine Frameworks, keine Bilddateien: alle Grafiken sind Pixel-Arrays im Code.

![Titel, Oberwelt, Eichenfurt, Dungeon mit Fackel-Sichtfeld, Kampf und Menü](screenshots.png)

## Starten

* **Direkt:** `bfrpg8bit/index.html` im Browser öffnen (funktioniert auch per `file://`).
* **Eine einzige Datei:** `node bfrpg8bit/build.js` erzeugt `bfrpg8bit/dist/basic-fantasy-8bit.html`.
* **Tests:** `node bfrpg8bit/tests/run_tests.js` (Würfelparser, Regeln, Spielstand, Kampf, Karten, Grafikdaten).

## Steuerung

| Taste | Funktion |
|---|---|
| Pfeiltasten / WASD | bewegen, Menücursor |
| Enter / Leertaste / Z | bestätigen, sprechen, untersuchen (ohne Ziel: Menü öffnen) |
| Esc / X / Backspace | zurück, in der Erkundung: Menü |
| M | Musik an/aus |

Auf Touch-Geräten erscheinen ein Steuerkreuz sowie A- und B-Tasten.

## Spielablauf (Demo-Welt)

1. **Titel:** Neues Spiel → *Vorgefertigte Gruppe* (Darion, Ilsa, Pip, Elandra) oder *Eigene Gruppe erstellen*
   (3W6 pro Attribut, Volk, Klasse, Name, TP-Wurf, Startgold 3W6×10 GM mit automatischem Ausrüstungskauf).
2. **Eichenfurt:** Waffenschmied, Krämer, Gasthaus *Zum Hinkenden Greif*, Tempel; Bürger geben Hinweise.
3. **Oberwelt:** Ebene, Wald, Hügel, Gebirge, Sumpf, Wüste, Meer; Zufallsbegegnungen je nach Gelände.
   Der Weg zu den Höhlen führt über die Brücke nach Nordosten.
4. **Grauwacht-Höhlen (2 Ebenen):** Fackel-Timer und Sichtfeld, Geheimtüren (Menü → *Suchen*),
   versteckte Fallen, verschlossene Tür, Fallentruhe, Fluchrune, Schatztruhen und der Bosskampf
   gegen **Grukk den Grottenschrat-Häuptling**. Die Truhe hinter seinem Thron beendet das Abenteuer.

Die **Monster-Arena** im Titelmenü startet einen Testkampf gegen jedes Monster der Datenbank.

## Architektur

```
index.html            Canvas, Touch-Steuerung, Skript-Reihenfolge
js/db.js              GAME_DB (unverändert wie vorgegeben) + Engine-Erweiterungen + deutsche Texte
js/dice.js            Seedbarer RNG und Würfelparser rollDice("2d6+1")
js/rules.js           BFRPG-Regeln: Attribute, Völker, Klassen, TP, AB, RK, Rettungswürfe,
                      Diebesfertigkeiten, Zauberslots, Traglast, EP/Stufen, Untote vertreiben, Monster
js/state.js           Spielstand: Gruppe, Gepäck, Gold (in Kupfer), Zeit, Licht, Vorräte, Speichern
js/combat.js          Kampf-Engine (reine Logik, ereignisbasiert, ohne Grafik testbar)
js/maps.js            Oberwelt, Stadt, 2 Dungeon-Ebenen (ASCII-Karten), Begegnungstabellen
js/font.js            5×8-Pixelfont inkl. Umlauten
js/gfx.js             NES-Palette, Sprite-Cache mit Varianten, Text, Fenster
js/sprites.js         16×16-Pixel-Arrays: Helden, Waffen-Overlays, NPCs, 12 Monster, Tiles
js/audio.js           Chiptune-Synthesizer: Puls/Dreieck/Rauschen, 8 Musikstücke, Soundeffekte
js/input.js, ui.js    Eingabe, Menüs, Textboxen, Szenen-Basis
js/main.js            Spielschleife, Szenenstapel (State Machine), Überblendungen, Debug-Hilfen
js/scene_*.js         TITLE_SCREEN, OVERWORLD_MAP / TOWN_EXPLORATION / DUNGEON_EXPLORATION,
                      COMBAT_SCREEN, MENU_OVERLAY, Stadtdienste
```

### Würfelparser

`rollDice(expr, ctx)` versteht alle Notationen der Datenbank: `1d8`, `2d6+1`, `18+1d6`, `1d4hp`,
`d%`, `1d6/level` (Stufe × W6, z. B. Feuerball), `6+1/level`, `5/level` und freie Ausdrücke wie
`1 + floor((level-1)/3)`. `BF.Dice.range()` liefert exakte Minimum-/Maximumwerte.

## Regelumsetzung

* **Attribute** 3W6, Modifikatoren laut Tabelle; Volks- und Klassenbedingungen werden geprüft.
* **Völker:** Menschen +10 % EP; Zwerge, Elfen, Halblinge mit Dunkelsicht, Rettungswurf-Boni,
  Waffenbeschränkungen, Suchchancen, Elfen-Kombiklassen (Kämpfer/Magier, Magier/Dieb).
* **Kampf:** Überraschung (1W6, Elf −1, Grottenschrate 1–3), Initiative 1W6 + DEX (Halbling +1,
  Zombies zuletzt, Gleichstand gleichzeitig), Treffer W20 + AB + STR/DEX ≥ RK, natürliche 1/20,
  Schaden + STR (mind. 1), Moraltests bei Unterzahl und bei 50 % Verlusten, Hinterhalt des Diebs
  (+4, doppelter Schaden), Untote vertreiben, alle Zauber der Datenbank, Weihwasser, brennendes Öl.
  Monster-Spezialregeln: Krankheit, Lähmung (Elfen immun gegen Ghule), halber Schaden durch Klingen
  bei Skeletten, Umklammern, Regeneration, Feuerodem.
* **EP & Stufen:** EP für besiegte Monster, geteilt durch die Überlebenden; neue Trefferwürfel
  (ab Stufe 10 feste TP), neue Zauberslots, Magier lernen neue Zauber; höchstens eine Stufe pro Vergabe.
* **Erkundung:** 1 Turn = 10 Minuten; Bewegung pro Turn = 3 × Rundenbewegung (1 Feld = 10 Fuß).
  Fackel 1W4+4 Turns, Laterne 18+1W6 Turns pro Ölflasche, Lichtradius 30', Dunkelsicht 60'.
  60 Kampfrunden zählen ebenfalls als ein Turn.
* **Traglast** nach STR (Halblinge eigene Tabelle), Rüstung bestimmt die Bewegung (leicht/schwer).
* **Heilung:** 1 TP pro Tag Schlaf, 2 TP bei Bettruhe; ohne Rationen und Wasser keine Heilung und −1 TP.

### Bewusste Vereinfachungen

* Zauber werden wie bei *Final Fantasy I* über Slots pro Grad gewirkt (kein tägliches Einprägen);
  Rasten (8 Std.) oder das Gasthaus erneuert sie. Kleriker kennen alle Zauber ihrer Grade.
* Das Gruppengepäck und die Münzen werden für die Traglast gleichmäßig auf die Helden verteilt.
* Munition wird nicht gezählt; Fernkampf nutzt DEX, die Armbrust braucht jede zweite Runde zum Nachladen.
* *Abwehr* gibt +2 RK für eine Runde; Lähmungen dauern 2W4 Runden statt Turns.
* Taschendiebstahl, Schleichen, Klettern und Lauschen werden angezeigt, haben aber noch keine
  eigene Spielmechanik; Schlösser öffnen, Fallen entfernen und Verstecken sind voll eingebunden.
* **Optionen:** *EP-Faktor* (Standard ×5 für die Demo, ×1 = BFRPG-Standard) und *Schatz-EP*
  (1 GM = 1 EP, klassische Old-School-Option) sind im Optionsmenü umschaltbar.

## Lizenz

Spielregeln und Datenbankwerte stammen aus dem *Basic Fantasy Role-Playing Game*
(Open Game License v1.0a). Grafik, Musik und Code dieses Projekts sind Eigenentwicklungen.
