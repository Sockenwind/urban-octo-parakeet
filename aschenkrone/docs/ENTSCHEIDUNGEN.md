# Entscheidungen & Abweichungen vom Konzept

Hier steht, wo der Prototyp bewusst vom [Konzept](KONZEPT.md) oder vom [Prototyp-Auftrag](PROTOTYP-PROMPT.md) abweicht, jeweils mit Begründung.

| # | Thema | Konzept / Auftrag | Umsetzung | Begründung |
|---|---|---|---|---|
| 1 | Affix „der Wacht“ | Brust, Helm | Brust, Helm, **Stiefel** | Stiefel hätten sonst nur drei mögliche Affixe, seltene Stiefel brauchen bis zu vier. |
| 2 | Laternenlicht | Lichtquelle an der Gürtel-Laterne | Das Pool-Licht sitzt ~3 m über dem Helden, leicht zur Kamera versetzt (Abfall 1/d). Die Gürtel-Laterne leuchtet selbst (Emissive + Bloom). | Aus der Draufsicht wurde der Ritter sonst nur von unten beleuchtet und war eine dunkle Silhouette (Lesbarkeitsregel 1). |
| 3 | Echte Schatten | optional in Qualitätsstufe „Hoch“ | nur Blob-Schatten | Spart eine Shadow-Map pro Frame. Die Lichtinseln tragen die Stimmung bereits. |
| 4 | Ausgangsabstand | „maximal weit“ (Dijkstra) | Ausgang = begehbare Kachel mit freier 3×3-Umgebung und größter BFS-Distanz zum Start | Der Förderkorb braucht Platz. Die Luftlinie kann kurz sein, der Weg ist immer lang (Test: > 40 Schritte). |
| 5 | Treffer-Blitz | „80 ms weiß (Emissive)“ | Blitz relativ zur Materialfarbe, warm getönt | Rein additives Weiß ließ helle Gegner (Knochen) mit Bloom zu weißen Flecken ausbrennen. |
| 6 | Screenshot-Szene `skills` | eine Szene für Flammenwirbel und Glutnova | zwei Szenen: `skills` (Flammenwirbel) und `nova` (Glutnova) | Beide Effekte im selben Bild wären nicht gleichzeitig „mitten im Effekt“. |
| 7 | Darstellung entfernter Gegner | – | Rigs weiter als ~40 m (Manhattan) vom Helden werden nicht animiert und ausgeblendet | CPU-Ersparnis. Liegt außerhalb des Kamerabilds. |
| 8 | Glutschalen im Bosskampf | „löscht die vier Glutschalen“ | Die Arena-Schalen entzünden sich, sobald der Held die Arena betritt, und erlöschen in Phase 2 | So ist der Wechsel von hell zu dunkel klar erlebbar. Danach lassen sie sich wieder entzünden (1 s). |
| 9 | Ansturm des Bosses | Linien-Telegraph | Telegraph und Schaden umgesetzt, aber **kein Rückstoß** des Helden | Rückstoß am Helden würde eine eigene Kollisions- und Steuerungssperre brauchen. Kandidat für den Feinschliff. |
| 10 | Balancing | Startwerte aus Konzept 15 | **unverändert** übernommen | Die Bot-Simulation (`npm run sim`) trifft die Stufenkurve genau (4 / 6 / 8). Ein „perfekter“ Bot stirbt nie, ein nachlässiger Bot (nur Grundangriff, Trank erst bei 20 %) fällt bis auf 5 % Leben. Erst nach echten Spieltests nachschärfen (z. B. `SCALING.dmg`). |
| 11 | Speichern | optional | nicht umgesetzt | Laut Auftrag optional. Ein Lauf dauert nur 12–20 Minuten. |
| 12 | Kerzenmönch-Licht | „echte kleine Lichtquellen“ | ein Pool-Licht pro Mönch mit niedrigster Priorität, dazu Glow-Sprites an jeder Kerze | Der Lichtpool hat genau 8 Lichter. Mönche bekommen eines nur, wenn eines frei ist. |
| 13 | Schadenszahlen | Krit größer und orange | dazu Brandschaden gelb, Schaden am Helden rot | bessere Lesbarkeit |
| 14 | Heldenmodell | – | Das Modell wird an der x-Achse gespiegelt (`root.scale.x = -1`) | Es war mit dem Waffenarm bei +x gebaut, also auf der *linken* Seite des Ritters. Durch die Spiegelung hält er die Waffe rechts und den Schild links; die Animationen spiegeln sich mit. |
| 15 | Waffenausrichtung | – | Schneiden und Schlagflächen zeigen im Waffenraum nach −y | So führt die Schneide beim Hieb von oben (Axt, Schwert, Hammer). Vorher standen Axtklinge und Hammerkopf quer zur Schlagrichtung. |
| 16 | Tastenkürzel | – | Q, 1–3 und die Leertaste wirken unabhängig von der Mausposition, nur Vollbild-Overlays sperren sie | Vorher wurden Tasten verschluckt, sobald die Maus über HUD, Inventar oder einem Beute-Label lag. |
| 17 | Intro | „Keine Zwischensequenzen“ (Konzept 3, Erzählweise) | ein Intro von ~54 s beim ersten Start, überspringbar, erneut abspielbar | Auf Wunsch ergänzt. Es nutzt die Modelle, Lichter und Partikel des Spiels und lässt sich zusätzlich als Video rendern. |
