import type { Texts } from './de';

// What the settlers of Last Flame say, in English.

export const NPC_TEXTS_EN: Texts['npcs'] = {
  hedda: {
    name: 'Mother Hedda',
    title: 'Merchant',
    lines: [
      'Potions, straps, blades. All paid for honestly – with shards, not with promises.',
      'Whatever you find down there, I’ll buy from you. Whatever you need down there, I’ll sell you.',
      'The shards you bring keep three hearths warm up here. Remember that when you haggle.',
    ],
    boss: 'The Warden is dead, they say. My prices are still alive.',
    saint: 'The Wax Saint, is it? Wax doesn’t sell well up here. Candles, on the other hand … no. Never mind.',
    king: 'The Sun King. As a girl I laid bread before his temple, every noon. He never once said thank you. Now we’re even.',
    letter: 'The Chronicler read Jost’s letter to me. He always wrote too much and ate too little. … Thank you for bringing him up.',
    trade: 'Trade',
  },
  brann: {
    name: 'Brann',
    title: 'Smith',
    lines: [
      'Rusty thing, your weapon. But it has killed before, anyone can see that.',
      'My forge eats ash and ember cores. Bring me whatever you don’t need down below.',
      'Forty years I’ve been forging in the dark. You get used to everything, except the cold.',
    ],
    boss: 'The Warden used to be a shift foreman. I forged him his first pick.',
    saint: 'Your steel smells of incense and candle smoke. Hand it over, I’ll burn that out of it.',
    king: 'Black glass in the notch. That stuff cuts better than my steel. Leave it in, I’ll grind around it.',
  },
  oswin: {
    name: 'Oswin',
    title: 'Lampmaker',
    lines: [
      'A lantern is only as good as the glass around the flame. Take a look at mine.',
      'Down below, the darkness eats your light. A better lantern keeps it hungry for longer.',
      'The ember inside is yours. I only make the casing.',
    ],
    boss: 'The Warden’s Lantern! Might I just once look at the casing … no? Fine, fine.',
    saint: 'Stained glass! Did you bring me stained glass? … Shards. Of course, only shards.',
    king: 'You stood before the one who drinks all light, and your lantern still burns? Then my glass is worth something after all.',
    trade: 'Look at the lanterns',
  },
  chronistin: {
    name: 'The Chronicler',
    title: 'Chronicler',
    byZone: {
      stollen: 'Everyone who goes down gets a stone. I carve the name if they do not come back. Yours is still blank.',
      kavernen: 'In the salt caverns the candle monks are still praying. To whom, nobody remembers.',
      sohle: 'At the very bottom, in the deep workings, the Pit Warden watches over his hall. He never ended his shift.',
      vorhalle: 'Beneath the mine lies the Sun Cathedral. It fell with the sun, the old ones say – and took its faithful with it.',
      schiff: 'The wax acolytes poured candle wax over themselves to keep the light. It kept them. Just not the way they wanted.',
      chor: 'In the choir the Wax Saint is still singing. Whoever listens, melts. Bring fire – wax fears nothing else.',
      schlote: 'Beneath the cathedral the sun’s heart burned its way through the rock. The vents are made of black glass. Down there lie the lantern-bearers who went before you.',
      herz: 'In the heart he sits, the Extinguished. Once he carried the sun; now he drinks every light. Take the crown from him – but ask yourself first who will wear it after.',
    },
    boss: 'The Pit Warden has fallen. I will write it down. But the ember keeps flowing downwards – something is drawing it.',
    saint: 'The Wax Saint has fallen silent. For the first time in forty years I do not hear the deep singing. It is breathing.',
    king: 'The Extinguished has fallen. For forty years I have written names on stones. Today, for the first time, I strike one off.',
    worn: 'It is bright. I had forgotten how the stones look in the light. And you … you are glowing, do you know that? I will not write your name on a stone. Not yet.',
    broken: 'You broke it. Good. Then I write no new king into my book, only lantern-bearers. We need them more than ever.',
    ask: 'Tell me about the mine',
    give: (n: number) => (n === 1 ? 'Hand over a journal page' : `Hand over ${n} journal pages`),
    thanks: 'Jost’s handwriting. I will lay the pages by his stone. He wrote down what he saw – not many do that.',
    thanksAll: 'That is the last page. Jost did not come back, but his words did. I will carve his name – and yours beside it.',
    thanks2: 'New voices from the deep. I will lay Agnes’ pages beside Jost’s. Those two would have liked each other, I think.',
    thanksAll2: 'Every page from the cathedral. Agnes passed on her candle, Jost carried it. Now you carry it – and I will write all three names on one stone.',
    thanks3: 'Black glass between the pages. Mareike was one of us; I sent her down. I will lay her pages with Jost’s.',
    thanksAll3: 'Every page from the core. Jost, Agnes, Mareike – each carried the light a little further than the one before. You carried it to the end.',
    reward: (shards: number, xp: number) => `+${shards} shards · +${xp} experience`,
    lore: [
      'Forty years ago the sun fell. Since then we have dug its heart out of the mountain, shard by shard.',
      'The ember warms, gives light and heals. And it wants to go back into the deep. Nobody told us that.',
      'Whoever stays down too long burns from the inside. The ash keeps walking, as if it still had work to do.',
      'The lantern-bearers are the last who go down. Their order is as old as the darkness.',
    ],
  },
};
