# Entscheidungen & Abweichungen vom Konzept

Hier steht, wo der Prototyp bewusst vom [Konzept](KONZEPT.md) abweicht – mit Begründung.

| # | Thema | Konzept | Umsetzung | Begründung |
|---|---|---|---|---|
| 1 | Affix „der Wacht“ | Brust, Helm | Brust, Helm, **Stiefel** | Stiefel hätten sonst nur drei mögliche Affixe; seltene Stiefel brauchen bis zu vier. |
| 2 | Laternenlicht | Lichtquelle an der Gürtel-Laterne | Das Pool-Licht sitzt ~3 m über dem Helden, leicht zur Kamera versetzt; die Gürtel-Laterne leuchtet selbst (Emissive + Bloom). | Aus der Draufsicht wurde der Ritter sonst nur von unten beleuchtet und war eine dunkle Silhouette (Lesbarkeitsregel 1). |
| 3 | Echte Schatten | optional in Qualitätsstufe „Hoch“ | nur Blob-Schatten | Spart eine Shadow-Map pro Frame; die Lichtinseln tragen die Stimmung bereits. |
| 4 | Ausgangsabstand | „maximal weit“ (Dijkstra) | Ausgang = begehbare Kachel mit freier 3×3-Umgebung und größter BFS-Distanz zum Start | Der Förderkorb braucht Platz; Luftlinie kann kurz sein, der Weg ist immer lang (Test: > 40 Schritte). |
