import type { UniqueEffect } from '../items/types';

/** Names and effects of the glutgeschmiedete items (data/uniques.ts). */
export const UNIQUE_TEXTS: Record<UniqueEffect, { name: string; text: string }> = {
  vogtslaterne: { name: 'Vogtslaterne', text: 'Glut verfällt nicht mehr. Lichtradius +2 m.' },
  aschegang: { name: 'Aschegang', text: 'Die Ausweichrolle hinterlässt 3 s lang eine brennende Spur.' },
  kohlenzahn: { name: 'Kohlenzahn', text: 'Glutschlag kostet 5 Glut statt sie zu erzeugen, verursacht +80 % Schaden und setzt in Brand.' },
  stillerMond: { name: 'Ring des stillen Mondes', text: 'Gegner außerhalb des Lichts erleiden +40 % Schaden. Lichtradius −2 m.' },
  grubenglocke: { name: 'Grubenglocke', text: 'Aschenschrei vernichtet Schattenbrut sofort und gibt +20 Glut.' },
  sonnensplitter: { name: 'Sonnensplitter', text: 'Bei Lodern löst jeder dritte Treffer eine kleine Glutnova aus.' },
  letzteWacht: { name: 'Die letzte Wacht', text: 'Fällt die Glut auf 0, wird sie einmal pro 60 s auf 50 gesetzt.' },
  heiligenschein: { name: 'Schein der Heiligen', text: 'Immun gegen Betäubung und klebendes Wachs. Brand verursacht +40 % Schaden.' },
  // V10
  glockenschlag: { name: 'Glockenschlag', text: 'Glutschlag trifft im vollen Kreis um dich, schlägt aber 25 % langsamer.' },
  sonnenweg: { name: 'Der Sonnenweg', text: 'Glutschlag schickt eine Glutwelle 7 m geradeaus, die jeden Gegner auf ihrem Weg trifft (60 % Schaden). Kostet 4 Glut je Welle.' },
  spiegelschild: { name: 'Spiegel der Kathedrale', text: 'Geblockte Nahkampfschläge schlagen zurück: der Angreifer erleidet 150 % Waffenschaden als Feuer.' },
  wanderfeuer: { name: 'Wanderfeuer', text: 'Flammenwirbel trägt dich bis zu 4 m auf das Ziel zu und trifft zweimal mit je 70 % Schaden.' },
  durchbruch: { name: 'Durchbruch', text: 'Schildsturm bricht durch Gegner hindurch, trifft jeden auf dem Weg und schleudert ihn zur Seite. Nur Wände halten dich auf.' },
  lockruf: { name: 'Lockruf', text: 'Aschenschrei reicht 10 m weit und reißt alle Gegner zu dir heran.' },
  blutglut: { name: 'Ring der Blutglut', text: 'Glutnova verbrennt 20 % deines Lebens statt Glut und wirkt immer wie mit 100 Glut.' },
  notlicht: { name: 'Heddas Notlicht', text: 'Heiltränke heilen nur halb so viel, füllen aber deine Glut und lösen eine Glutnova aus.' },
  schattenmantel: { name: 'Schattenmantel', text: 'Gegner im Dunkeln bemerken dich nicht, solange du sie nicht angreifst. Lichtradius −1 m.' },
  mittagssonne: { name: 'Mittagssonne', text: 'Bei Lodern brennt jeder Gegner in deinem Licht (25 % Waffenschaden pro Sekunde). Glut verfällt 50 % schneller.' },
  kopfgeld: { name: 'Kopfgeldring', text: 'Elitegegner und Bosse erleiden +30 % Schaden. Fällt ein Elitegegner, füllt sich deine Glut und du heilst 20 % Leben.' },
  erloschenesHerz: { name: 'Herz des Erloschenen', text: 'Fällt ein Gegner außerhalb deines Lichts, verschlingst du, was in ihm glomm: +12 Glut und 4 % Leben. Lichtradius −1 m.' },
  schattensprung: { name: 'Schattensprung', text: 'Die Ausweichrolle reicht doppelt so weit, und wo du landest, bricht eine kleine Glutnova los. Abklingzeit +2 s.' },
};
