// Longer story texts (German), included in `T` (i18n/de.ts). Kept apart so de.ts stays readable.
import type { QuestId } from '../data/quests';

export interface PageText {
  /** short heading: who wrote it, when */
  head: string;
  text: string;
}

/**
 * Journal pages, two per floor (see data/pages.ts). Act 1 (ids 0–11): the miner Jost and the pit warden's
 * shift book. Act 2 (ids 12–23): Agnes, a novice of the sun cathedral before it sank, Jost's last notes, the
 * bell ringer's book and the choir's litany.
 */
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
  // act 2: the sunken sun cathedral
  {
    head: 'Agnes · Novizin, erster Tag',
    text: 'Heute habe ich das weiße Kleid bekommen. Die Kathedrale hat dreihundert Fenster, und jedes fängt die Sonne anders. Mittags liegt der ganze Boden voller Farben, und wir dürfen nicht darauf treten. Die Oberin sagt, das Licht sei heilig. Ich glaube, sie meint es ernst.',
  },
  {
    head: 'Jost · Hinter der Tür',
    text: 'Hinter der Halle des Vogts führt eine Treppe hinab. Aus Marmor, Mutter. Marmor, hier unten! Die Stufen sind warm und glatt gelaufen, als wären Tausende vor mir gegangen. Die Kerze der Mönche flackert, seit ich hier bin. Sie zieht nach unten, wie die Glut.',
  },
  {
    head: 'Agnes · Der dunkle Mittag',
    text: 'Mittags wurde es Nacht. Erst fiel das Licht, dann fiel die Kathedrale. Der Boden hat uns verschluckt, mit allen Fenstern. Mutter Oberin Odilie ließ jede Kerze anzünden, die wir hatten. „Solange eine brennt, ist die Sonne nicht tot.“ Wir haben die ganze Nacht gesungen. Es wurde nicht Morgen.',
  },
  {
    head: 'Eingeritzt in eine Bank',
    text: 'HIER SASS BRUDER ANSELM. ER HAT NICHT GESUNGEN. ER HAT NICHT GEWACHST. ER HAT GEGESSEN, WAS DA WAR, UND IST HINAUFGEKLETTERT. GOTT SEI SEINER SEELE GNÄDIG, WEIL DIE OBERIN ES NICHT SEIN WIRD.',
  },
  {
    head: 'Agnes · Die erste Weihe',
    text: 'Die Kerzen werden weniger. Die Oberin sagt, wir sollen das Licht in uns bewahren, nicht in Dochten. Heute hat sie Bruder Matthäus mit heißem Wachs übergossen, vom Scheitel bis zu den Füßen. Er hat nicht geschrien. Er hat gelächelt. Jetzt steht er an der Pforte und glimmt, und er braucht kein Brot mehr.',
  },
  {
    head: 'Jost · Die Engel',
    text: 'Die Fenster sind leer. Was in ihnen war, ist herausgestiegen: Engel aus Scherben und Licht, mit Flügeln, die klirren. Sie werfen sich selbst nach mir, Stück für Stück, und die Splitter springen von den Wänden zurück. Ich habe gelernt, mich hinter Säulen zu ducken. Die Säulen haben gelernt, nicht zu fallen.',
  },
  {
    head: 'Glockenbuch · Letzter Eintrag',
    text: 'Ich läute die Stunden weiter, obwohl es keine Stunden mehr gibt. Wer die Glocke hört, bleibt stehen. Das ist gut. Wer steht, kann geweiht werden. Die Oberin hat mir die große Glocke auf den Rücken binden lassen, damit ich sie überallhin tragen kann. Sie ist leicht. Ich bin es, der schwer wird.',
  },
  {
    head: 'Agnes · Meine Hände',
    text: 'Morgen bin ich an der Reihe. Meine Finger sind schon weiß vom Kerzenziehen, ich spüre den Docht nicht mehr. Ich habe eine Kerze versteckt, die nicht für die Oberin brennt. Ich habe sie aus dem letzten Sonnenwachs gezogen, das noch warm war. Sie brennt nicht herunter. Ich gebe sie dem Nächsten, der von oben kommt.',
  },
  {
    head: 'Die Litanei des Chors',
    text: 'Halte das Licht, halte es fest, / gieß es in Wachs, gieß es ins Fleisch. / Was schmilzt, bleibt, was bleibt, singt, / und was singt, stirbt nicht. / Halte das Licht, halte es fest. / Lass nichts hinab. Lass nichts hinab. Lass nichts hinab.',
  },
  {
    head: 'Jost · Feuer',
    text: 'Im Chor steht sie: die Oberin, oder was das Wachs von ihr übrig gelassen hat. Sie ist größer als das Tor und singt mit hundert Stimmen. Wo sie hingeht, kriecht das Wachs hinterher. Aber eine Glutschale habe ich angezündet, nur eine, und für einen Atemzug hat sie aufgehört zu singen.',
  },
  {
    head: 'Agnes · Unter dem Altar',
    text: 'Ich habe es gesehen, bevor sie mich geweiht haben. Die Oberin hält die Sonne nicht fest. Die Sonne hält sie. Unter dem Altar ist noch eine Tür, und dahinter atmet etwas, das größer ist als die Kathedrale. Die Oberin singt, damit es schläft. Sie singt seit vierzig Jahren.',
  },
  {
    head: 'Jost · Wirklich die letzte Seite',
    text: 'Mutter, ich habe gelogen, die letzte Seite war nicht die letzte. Die Kerze der Mönche ist Agnes\' Kerze. Sie brennt noch und zeigt nach unten, auf die Tür unter dem Altar. Ich gehe hindurch. Wenn die Kerze dort unten noch brennt, komme ich zurück. Wenn nicht, hat sie wenigstens jemandem den Weg gezeigt. – J.',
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

/** The Chronicler's tasks in acts 1 and 2 (ids: data/quests.ts). */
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
    offer: 'Manche Toten kehren stärker zurück – von der Glut gezeichnet. Solange sie wandern, kommt keiner sicher hinab. Strecke vier Gezeichnete nieder.',
    goal: 'Besiege vier Elitegegner.',
    done: 'Vier Gezeichnete. Brann wird davon hören wollen, Hedda von ihren Splittern. Und das hier gehört jetzt dir.',
  },
  grubenvogt: {
    name: 'Der Grubenvogt',
    offer: 'Der Vogt hat die Schicht nie beendet. Er hütet seine Halle auf der sechsten Ebene. Beende du sie für ihn.',
    goal: 'Besiege den Grubenvogt auf Ebene 6.',
    done: 'Der Grubenvogt ist gefallen. Ich schreibe es auf, mit deinem Namen daneben. Aber Josts letzte Seite lässt mich nicht los: Er hütete nur die Tür.',
  },
  dieTreppe: {
    name: 'Die Marmortreppe',
    offer: 'Hinter der Halle des Vogts führt eine Treppe hinab, sagen Josts Seiten. Niemand hier oben hat sie je gesehen. Steig hinunter, bis die Vorhalle hinter dir liegt.',
    goal: 'Erreiche Ebene 8.',
    done: 'Marmor und Wachs. Du riechst wie eine Kirche nach dem Brand. Die Alten haben recht gehabt: Die Kathedrale ist mit der Sonne gefallen.',
  },
  scherbenlese: {
    name: 'Scherbenlese',
    offer: 'Die Glasengel waren einmal Fenster. Jetzt schneiden sie jeden, der zu ihnen aufsieht. Zerschlag fünfzehn von ihnen – und hüte dich vor den Splittern, die von den Wänden springen.',
    goal: 'Besiege fünfzehn Glasengel.',
    done: 'Fünfzehn Fenster weniger. Oswin wird jammern, dass so gutes Glas verloren ist. Nimm das – es lag zwischen den Scherben.',
  },
  stilleGlocken: {
    name: 'Stille Glocken',
    offer: 'Wer die Glocken im versunkenen Schiff hört, bleibt stehen. Und wer steht, wird übergossen. Bring die Glockenträger zum Schweigen. Sechs sollten reichen.',
    goal: 'Besiege sechs Glockenträger.',
    done: 'Es ist still unten, sagst du? Still ist gut. In der Stille hört man, was darunter atmet.',
  },
  derChor: {
    name: 'Der Wachschor',
    offer: 'Der Gesang kommt aus dem Chor, ganz unten. Jost ist ihm gefolgt. Folge du ihm auch – aber stopf dir die Ohren mit Asche, wenn es sein muss.',
    goal: 'Erreiche Ebene 11.',
    done: 'Der Chor. Du hast sie singen hören, ich seh es dir an. Niemand kommt von dort zurück, ohne ein paar Töne mitzunehmen.',
  },
  wachsheilige: {
    name: 'Die Wachsheilige',
    offer: 'Mutter Oberin Odilie hat ihre Gläubigen in Wachs gegossen, um das Licht zu halten. Sie singt auf der zwölften Ebene am Altar. Lass sie verstummen.',
    goal: 'Besiege die Wachsheilige auf Ebene 12.',
    done: 'Sie ist verstummt. Ich schreibe Agnes\' Namen neben deinen, und den von Jost daneben. Aber unter dem Altar ist noch eine Tür, und dahinter atmet etwas. Ich höre es von hier oben.',
  },
} satisfies Record<QuestId, QuestText>;
