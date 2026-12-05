// Longer story texts (German), included in `T` (i18n/de.ts). Kept apart so de.ts stays readable.
import type { QuestId } from '../data/quests';

export interface PageText {
  /** short heading: who wrote it, when */
  head: string;
  text: string;
}

/** Twelve journal pages, two per floor of act 1 (ids 0–11, see data/pages.ts). */
export const PAGE_TEXTS: readonly PageText[] = [
  {
    head: 'Jost · Erste Woche',
    text: 'Mutter sagt, ich soll aufschreiben, was ich sehe, dann verliere ich mich nicht. Also: Stollen drei, acht Stunden Schicht. Die Glut liegt in Adern im Fels, warm wie ein schlafendes Tier. Der Vogt zahlt pünktlich.',
  },
  {
    head: 'Jost · Die Wände',
    text: 'Die Wände atmen. Ehrlich. Wenn man das Ohr an den Fels legt, hört man es. Der alte Matthis lacht darüber – und legt trotzdem jeden Abend einen Splitter auf den Stein am Schacht. Für die, die unten geblieben sind.',
  },
  {
    head: 'Jost · Stollen fünf',
    text: 'Heute ist Stollen fünf eingebrochen. Sechs Mann darin. Der Vogt hat uns nicht graben lassen: „Die Ader geht vor.“ Ich habe die Hacke trotzdem genommen. Zwei haben wir gefunden. Sie waren warm. Zu warm.',
  },
  {
    head: 'Jost · Die Zwei',
    text: 'Die zwei aus Stollen fünf sind heute zur Schicht erschienen. Sie reden nicht, sie essen nicht, sie graben nur. Ihre Augen glimmen wie Kohle im Wind. Der Vogt nennt sie seine besten Leute.',
  },
  {
    head: 'Brief an Mutter',
    text: 'Liebe Mutter, sie haben uns in die Salzkavernen verlegt. Hier ist es so still, dass ich mein Blut höre. Die Mönche mit den Kerzen sagen, die Glut sei ein Gebet, das nie endet. Ich glaube, sie sind verrückt. Schick keine Splitter, ich komme bald. – Dein Jost',
  },
  {
    head: 'Jost · Wachs',
    text: 'Die Kerzenmönche schmelzen. Ich habe es gesehen: Das Wachs läuft ihnen aus den Ärmeln, und sie singen weiter. Einer hat mir eine Kerze geschenkt. Sie brennt nicht herunter. Ich traue mich nicht, sie auszublasen.',
  },
  {
    head: 'Jost · Ohne Tag',
    text: 'Ich weiß nicht mehr, welcher Tag ist. Die Laterne frisst mehr Glut als früher – oder das Dunkel ist hungriger geworden. Wenn das Licht ausgeht, kommen Schatten aus den Ecken, die zu keinem Ding gehören.',
  },
  {
    head: 'Zweiter Brief an Mutter',
    text: 'Mutter, wenn dich dieser Brief erreicht, dann hat ihn jemand gefunden, der tiefer war als ich. Gib ihm etwas Warmes zu essen. Und sag Brann, ihre Hacken halten. Die Leute, die sie tragen, nicht.',
  },
  {
    head: 'Schichtbuch des Vogts · Eintrag 211',
    text: 'Förderung gestiegen. Ausfälle: keine. Die Gezeichneten brauchen weder Schlaf noch Lohn. Die oberen Stollen habe ich versiegeln lassen. Wer hinauf will, hat die Arbeit nicht verstanden.',
  },
  {
    head: 'Jost · Die Laterne des Vogts',
    text: 'Ich habe den Vogt gesehen. Er trägt eine Laterne, die nicht leuchtet, sondern trinkt. Alles Licht in der Halle fließt in sie hinein. Er hat mich bei meinem Namen gerufen. Ich bin gerannt.',
  },
  {
    head: 'Schichtbuch des Vogts · Eintrag 340',
    text: 'Die Sonne ist nicht gefallen. Sie wurde vergraben, und wir graben sie aus. Aber sie will nicht ans Licht. Sie will tiefer. Ich folge ihr. Die Schicht endet nicht, bevor die Ader endet.',
  },
  {
    head: 'Jost · Letzte Seite',
    text: 'Ich höre den Hammer des Vogts durch drei Wände. Die Kerze der Mönche brennt noch. Wer das findet: Nicht der Vogt wartet dort unten. Er hütet nur die Tür. Sag Mutter, ich habe aufgeschrieben, was ich sah. Ich habe mich nicht verloren. – J.',
  },
];

export interface QuestText {
  name: string;
  /** the Chronicler offers the task */
  offer: string;
  /** short goal for the tracker and the journal */
  goal: string;
  /** the Chronicler takes the task back */
  done: string;
}

/** The Chronicler's tasks in act 1 (ids: data/quests.ts). */
export const QUEST_TEXTS = {
  ersteSchicht: {
    name: 'Die erste Schicht',
    offer: 'Jeder Laternenträger fährt einmal ein, um zu sehen, ob er wiederkommt. Steig bis zur zweiten Ebene hinab – und dann komm zurück und erzähl mir davon.',
    goal: 'Erreiche Ebene 2.',
    done: 'Du bist zurückgekommen. Das ist mehr, als die meisten schaffen. Dein Stein bleibt leer – fürs Erste.',
  },
  verloreneWorte: {
    name: 'Verlorene Worte',
    offer: 'Unten liegen Seiten. Ein Hauer namens Jost hat aufgeschrieben, was er sah, bevor die Stollen ihn behielten. Bring mir zwei davon.',
    goal: 'Übergib der Chronistin zwei Tagebuchseiten.',
    done: 'Zwei Seiten, zwei Wahrheiten. Jost hat genauer hingesehen als der Vogt. Bring mir alles, was du von ihm findest.',
  },
  kerzenLoeschen: {
    name: 'Kerzen löschen',
    offer: 'Die Kerzenmönche beten in den Salzkavernen. Ihre Kerzen ziehen die Glut aus den Wänden – und aus den Laternen. Lösche zwölf von ihnen.',
    goal: 'Besiege zwölf Kerzenmönche.',
    done: 'Zwölf Kerzen weniger. Riechst du das? Wachs und Salz. So riecht ein Gebet, das endlich aufhört. Nimm das – es lag bei den Opfergaben.',
  },
  tieferHinab: {
    name: 'Tiefer hinab',
    offer: 'Josts Spur führt hinunter zur tiefen Sohle. Dort hat seit dem Einsturz niemand mehr Licht gesehen. Erreiche die fünfte Ebene.',
    goal: 'Erreiche Ebene 5.',
    done: 'Die tiefe Sohle. Du riechst nach Rost und Schwefel. Unter dir liegt nur noch die Halle des Vogts.',
  },
  gezeichnete: {
    name: 'Die Gezeichneten',
    offer: 'Manche Toten kehren stärker zurück – von der Glut gezeichnet. Solange sie wandern, kommt keiner sicher hinab. Strecke sechs Gezeichnete nieder.',
    goal: 'Besiege sechs Elitegegner.',
    done: 'Sechs Gezeichnete. Brann wird davon hören wollen, Hedda von ihren Splittern. Und das hier gehört jetzt dir.',
  },
  grubenvogt: {
    name: 'Der Grubenvogt',
    offer: 'Der Vogt hat die Schicht nie beendet. Er hütet seine Halle auf der sechsten Ebene. Beende du sie für ihn.',
    goal: 'Besiege den Grubenvogt auf Ebene 6.',
    done: 'Der Grubenvogt ist gefallen. Ich schreibe es auf, mit deinem Namen daneben. Aber Josts letzte Seite lässt mich nicht los: Er hütete nur die Tür.',
  },
} satisfies Record<QuestId, QuestText>;
