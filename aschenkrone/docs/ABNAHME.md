# Abnahme – Prototyp „Die Salzminen“

Stand nach Meilenstein M6. Geprüft gegen Abschnitt 7 von [`PROTOTYP-PROMPT.md`](PROTOTYP-PROMPT.md).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| `npm install && npm run dev` startet; `typecheck`, `test`, `build` fehlerfrei | ✅ | `npm run check` |
| Keine Asset-Dateien, keine externen URLs | ✅ | `npm run check:assets` → „no asset files, no external URLs“ |
| Unit-Tests: RNG, Dungeon (200 Seeds), Gegenstandsgenerator, Schadensformel, XP-Kurve, Lichtradius, Glut-Zustände | ✅ 29 Tests | `tests/*.test.ts`, zusätzlich Kampf-Simulation, Inventar und ein Bot, der einen kompletten Lauf spielt |
| Playwright-Smoke-Test: Start, 10 s Eingaben ohne Konsolenfehler, Bildmitte nicht schwarz | ✅ | `npm run smoke`; prüft zusätzlich die Pegel aller 31 Klänge (keiner stumm, keiner übersteuert) und den Ebenenwechsel per Förderkorb |
| Shots `gallery`, `dungeon`, `combat`, `dark`, `skills`, `loot`, `boss`, `bench` bestehen die Art-Review-Liste | ✅ (+ `nova`) | `npm run shots`. Jede Aufnahme wurde angesehen und nachgebessert, siehe Commit-Verlauf M1–M6. |
| `bench`: ≤ 400 Draw Calls bei 60 Gegnern mit Effekten | ✅ **309** | `shots/bench.json` (dazu ~3 ms CPU pro Frame) |
| Kompletter Lauf Ebene 1 → Grubenvogt möglich, ca. 12–20 min, Endstufe ca. 7–8 | ✅ / ⚠️ | Der Bot gewinnt auf allen getesteten Seeds, Endstufe 8–9, Stufen an den Förderkörben 4 und 6 wie im Konzept. Der Bot braucht 6–10 min reine Spielzeit. Menschen erkunden, lesen Beute und sterben: Die Zielzeit ist plausibel, aber **noch nicht mit Menschen gemessen**. |
| Laterne spürbar: Radius, Schattenbrut im Dämmer, Gegner im Dunkeln nur als Augen, Glutnova macht dunkel | ✅ | Shots `dark` und `nova`, Tests in `tests/glut.test.ts` |
| Alle vier Seltenheiten droppen (Debug-Taste L); Anlegen ändert Werte und Waffenmodell | ✅ | Shot `loot`, Galerie (vier Waffen am Helden), `tests/items.test.ts` |
| Titelbildschirm lokal in < 3 s | ✅ **0,8 s** | `node e2e/loadtime.mjs` (Zeit ab Navigationsbeginn, gemessen mit Software-WebGL) |

## Bekannte Grenzen

- Bisher nur maschinell getestet (Bot, Screenshots, Smoke-Test). Spielgefühl, Schwierigkeit und Zeit brauchen echte Spieltests.
- Performance nur über Draw Calls und CPU-Zeit gemessen. Echte FPS auf Hardware-GPUs sind noch nicht erfasst; das Debug-Overlay (`?debug=1`) zeigt sie im Browser.
- Der Ansturm des Bosses stößt den Helden nicht zurück (siehe Entscheidung 9).
- Von der Kamera aus abgesenkte Wände lassen Wand-Requisiten wie Stützbalken stehen. Das ist sichtbar, stört aber kaum.
- Kein Speichern, keine Musik, kein Gamepad (laut Auftrag nicht Teil des Prototyps).
