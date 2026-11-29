/* =====================================================================
 * maps.js — Spielbare Demo-Welt
 * ---------------------------------------------------------------------
 *  overworld  Grenzland (48×40): Ebene, Wald, Hügel, Gebirge, Sumpf,
 *             Wüste, Meer, Fluss mit Brücke, Stadt C, Dungeon D
 *  town       Eichenfurt (26×22): Waffenschmied, Krämer, Tempel,
 *             Gasthaus, Bürger mit Hinweisen
 *  dungeon1   Grauwacht-Höhlen, Ebene 1 (32×24): Falle, Geheimtür,
 *             verschlossene Tür, drei Truhen
 *  dungeon2   Grauwacht-Höhlen, Ebene 2 (32×24): Krypta, Geheimgänge,
 *             Fallentruhe, Fluchrune, Thronsaal mit Bosskampf
 * Ein Feld entspricht 10 Fuß (Dungeon) bzw. etwa 2 Stunden Reise.
 * ===================================================================== */
(function (BF) {
  'use strict';

  const OVERWORLD = [
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~TTT~~~..~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~TTTTTTTTTT..~~~~~~~~^^^^~~~~~~~~~~~",
    "~~~~~~~~~~~~.TTTTTT^^TTT.~.~~.^^^^^^^~~~~~~~~~~~",
    "~~~~~~~~~~~~..TTTT^^^^^.~..~...^^^^^^^^^^^~~~~~~",
    "~~~~~~~~~~~~..TTT^^^^^^~.hhhhh....^^^^^^^^~~~~~~",
    "~~~~~~~~~~~~~TT.^^^^^^^~^hhhhhhT.......^^^~~~~~~",
    "~~~~~~~~~~~~TTTT.^^^^^^~.hhhhhTTTTT....^^^^~~~~~",
    "~~~~~~~~~~~~TTTTT^^^^^^~....TTTTTTTTT..^^^^^~~~~",
    "~~~~~~~~~TTTTTTTTT.....~....TTT-DTTTT.^^^^^^.~~~",
    "~~~~~~~~~TTTTTTTT......~....TTT-TTTTTT.^^^^^~~~~",
    "~~~~~~~~TTTTTTTTTT......~...TTT-TTTTT..^^^^^~~~~",
    "~~~~~TTTTTTTTTTTTT.......~..TTT-TTTTT.^^^^^~~~~~",
    "~~~~~TTT~TTTTTTT~~~......~....T-TTTT...^^^^^~~~~",
    "~~~~~TT~~TTTTTT~~~~~.....~.....-TT.....^^^^^~~~~",
    "~~~~~~TTTTTTTTT.~~~......~.....-.......^^^^^~~~~",
    "~~~~~~TTTTTTTT...........~.....-.......^^^^^~~~~",
    "~~~~~.......T...........~......-........^^^~~~~~",
    "~~~~~...................~......-........^~~~~~~~",
    "~~~~~.........C--------=--------.........~~.~~~~",
    "~~~~~..................~.................~~..~~~",
    "~~~~~~.................~....................~~~~",
    "~~~~~~.................~..................~~~~~~",
    "~~~~~....:.............~......,,,,,,,,,...~~~~~~",
    "~~~~..:::::::...........~....,,,,,,,,,,,,.~~~~~~",
    "~~~..:::::::::..........~...,,,,,,,,,,,,,..~~~~~",
    "~~~.:::::::::::..........~..,,,,,,,,,,,,,,..~~~~",
    "~~~.:::::::::::..........~.,,,,,,,,,,,,,,,.~~~~~",
    "~~~.::::::::::::.........~..,,,,,,,,,,,,,..~~~~~",
    "~~~::::::::::::.......~~.~..,,,,,,,,,,,,,.~~~~~~",
    "~~~.:::::::::::.......~~.~...,,,,,,,,,,,..~~~~~~",
    "~~~~.:::::::::...~~~~.~~~..~~~,,,,,,,,.~~~~~~~~~",
    "~~~~~.:::::::...~~~~~.~~~~~~~~~....,,~~~~~~~~~~~",
    "~~~~~~~~..:..~~~~~~~~~~~~~~~~~~.~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
  ];

  const TOWN = [
    "##########################",
    "#,,T,,,,,,BBBHBBB,,,,T,,,#",
    "#,BBBWBBB,BffaffB,BBBSBBB#",
    "#,BfffffB,BfffffB,BfffffB#",
    "#,Bf===fB,Bf===fB,Bf===fB#",
    "#,BfffffB,BfffffB,BfffffB#",
    "#,BkfffkB,BfffffB,BkfffkB#",
    "#,BBBdBBB,BBBdBBB,BBBdBBB#",
    "#,,,...,,,,,...,,,,,..,,,#",
    "#T,,,....................#",
    "#,,o,,,,,,.wFFw.,,,o,,,,T#",
    "#,,,,,,,,,.wFFw.,,,,,,,,,#",
    "#,BBBBIBBBB.....,BBBBBBB,#",
    "#,BbfbfffkB.,,o.,BfffbfB,#",
    "#,BfffffffB.,,,.,BfffffB,#",
    "#,Bf=====fB.T,,.,BkfffbB,#",
    "#,BfffffffB.,,,.,BBBdBBB,#",
    "#,BbfffffbB.,o,.....,,,,,#",
    "#,BBBBdBBBB.,,,.,,,,,,,T,#",
    "#,,,,,....,....,,,o,,,,,,#",
    "#T,,,,,,,,,,..,,,,,,,,,,T#",
    "############..############"
  ];

  const DUNGEON1 = [
    "#####T########T############T####",
    "#......###..........####.......#",
    "#.<....###..p....p..####.....C.#",
    "#......+...............+.......#",
    "#......###..........####...k...#",
    "#......###..p....p..####.......#",
    "###.######..........#####+######",
    "###.###########.#########.######",
    "###+###########^#########S######",
    "#.......#######.##T####.....####",
    "#.....k.###.........###..C..####",
    "T.......###.........###.....####",
    "#.k.......+..^......###.....####",
    "#.......###.....k...############",
    "#.......###..............#######",
    "####.######.........####+#######",
    "####L#################.........#",
    "#........#############.........#",
    "#........#############...^.....#",
    "#........#############.........T",
    "#........#############......>..#",
    "#.C....k.#############.k.......#",
    "#........#############.........#",
    "################################"
  ];

  const DUNGEON2 = [
    "####T#######T######T########T###",
    "#......##..............###.....#",
    "#.<....##..t..t..t..t..###...C.#",
    "#......+.................L.....#",
    "#......##..............###.....#",
    "#......########.##########.....#",
    "###.###########^##########..k..#",
    "###+###########+##########.....#",
    "#.......##...........#####.....#",
    "#....k..##........k..###########",
    "#.......##...........###########",
    "T........+................######",
    "#..ww...##..k........####.######",
    "#..ww...##...........####.######",
    "#.....^.#####S###########+######",
    "#.......#####.#######..........#",
    "#############+#######.p..a..pC.#",
    "###########.....#####..........#",
    "###########.....#####....B.....T",
    "###########..C..+...S..........#",
    "###########...k.#####..k.......T",
    "###########.....#####.p.....p..#",
    "#####################..........#",
    "################################"
  ];

  /* --------- Legenden: Zeichen → Tile-Eigenschaften --------- */
  const legend = {
    overworld: {
      '~': { sprite: 't_water', pass: false, water: true },
      '.': { sprite: 't_grass', pass: true, rate: 1 / 26, terrain: 'plains' },
      'T': { sprite: 't_forest', pass: true, rate: 1 / 14, terrain: 'forest' },
      '^': { sprite: 't_mountain', pass: false },
      'h': { sprite: 't_hills', pass: true, rate: 1 / 14, terrain: 'hills' },
      ',': { sprite: 't_swamp', pass: true, rate: 1 / 11, terrain: 'swamp' },
      ':': { sprite: 't_desert', pass: true, rate: 1 / 16, terrain: 'desert' },
      '-': { sprite: 't_road', pass: true, rate: 1 / 45, terrain: 'plains' },
      '=': { sprite: 't_bridge', pass: true, rate: 0 },
      'C': { sprite: 't_town', pass: true, enter: true },
      'D': { sprite: 't_cave', pass: true, enter: true }
    },
    town: {
      '#': { sprite: 't_twall', pass: false },
      '.': { sprite: 't_cobble', pass: true },
      ',': { sprite: 't_tgrass', pass: true },
      'T': { sprite: 't_tree', pass: false },
      'w': { sprite: 't_water', pass: false, water: true },
      'B': { sprite: 't_brick', pass: false },
      'f': { sprite: 't_wood', pass: true },
      '=': { sprite: 't_counter', pass: false, counter: true },
      'd': { sprite: 't_doorway', pass: true },
      'F': { sprite: 't_fountain', pass: false, water: true },
      'o': { sprite: 't_flowers', pass: true },
      'a': { sprite: 't_altar', pass: false },
      'b': { sprite: 't_bed', pass: false },
      'k': { sprite: 't_barrel', pass: false },
      'W': { sprite: 't_sign_weapon', pass: false },
      'S': { sprite: 't_sign_item', pass: false },
      'I': { sprite: 't_sign_inn', pass: false },
      'H': { sprite: 't_sign_temple', pass: false }
    },
    dungeon: {
      '#': { sprite: 't_dwall', pass: false, opaque: true },
      '.': { sprite: 't_dfloor', pass: true },
      '+': { sprite: 't_door', pass: false, opaque: true, door: true },
      '/': { sprite: 't_door_open', pass: true },
      'L': { sprite: 't_door_locked', pass: false, opaque: true, locked: true },
      'S': { sprite: 't_dwall', pass: false, opaque: true, secret: true },
      '<': { sprite: 't_stairs_up', pass: true, stairs: 'up' },
      '>': { sprite: 't_stairs_down', pass: true, stairs: 'down' },
      'C': { sprite: 't_chest', pass: false, chest: true },
      'c': { sprite: 't_chest_open', pass: false },
      '^': { sprite: 't_dfloor', pass: true, trap: true },
      'x': { sprite: 't_trap', pass: true, knownTrap: true },
      'B': { sprite: 't_dfloor', pass: false, boss: true },
      'p': { sprite: 't_pillar', pass: false, opaque: true },
      't': { sprite: 't_tomb', pass: false },
      'a': { sprite: 't_throne', pass: false },
      'w': { sprite: 't_dwater', pass: false, water: true },
      'k': { sprite: 't_bones', pass: true },
      'T': { sprite: 't_sconce', pass: false, opaque: true }
    }
  };

  /* --------- Begegnungstabellen ---------
   * count = Würfelausdruck (max. 6 Gegner), w = Gewichtung */
  const E = (monster, count, w) => ({ monster, count, w });
  const encounters = {
    plains: [E('Goblin', '1d4+1', 3), E('Kobold', '1d4+2', 3), E('Giant Rat', '1d6', 2), E('Orc', '1d3', 2)],
    forest: [E('Goblin', '1d4+2', 3), E('Orc', '1d4', 2), E('Giant Rat', '2d3', 1), E('Bugbear', '1', 1)],
    hills: [E('Orc', '1d4+1', 3), E('Kobold', '2d3', 2), E('Bugbear', '1', 1)],
    swamp: [E('Zombie', '1d3', 2), E('Giant Rat', '2d3', 2), E('Ghoul', '1', 1)],
    desert: [E('Kobold', '2d3', 3), E('Orc', '1d4', 2), E('Skeleton', '1d4', 1)],
    dungeon1: [E('Giant Rat', '1d6', 3), E('Kobold', '1d4+2', 3), E('Goblin', '1d4+1', 3), E('Skeleton', '1d3', 1)],
    dungeon2: [E('Skeleton', '1d4+1', 3), E('Zombie', '1d3', 2), E('Orc', '1d4+1', 2), E('Ghoul', '1', 1), E('Gelatinous Cube', '1', 0.5)]
  };

  /* --------- Karten --------- */
  const defs = {
    overworld: {
      id: 'overworld', type: 'overworld', name: 'Das Grenzland', music: 'overworld',
      rows: OVERWORLD,
      start: { x: 14, y: 23 },
      links: {
        '14,22': { map: 'town', x: 12, y: 20, text: 'Eichenfurt' },
        '32,12': { map: 'dungeon1', x: 2, y: 2, text: 'Grauwacht-Höhlen' }
      }
    },

    town: {
      id: 'town', type: 'town', name: 'Eichenfurt', music: 'town',
      rows: TOWN,
      start: { x: 13, y: 9 },
      exit: { map: 'overworld', x: 14, y: 22 },
      npcs: [
        { id: 'smith', x: 5, y: 3, sprite: 'npc_smith', name: 'Brakk', action: 'shop_weapons',
          text: ['Brakk der Schmied: "Klingen, Äxte, Rüstungen! Was darf\'s sein?"'] },
        { id: 'priest', x: 13, y: 3, sprite: 'npc_priest', name: 'Bruder Aldo', action: 'temple',
          text: ['Bruder Aldo: "Das Licht sei mit euch. Wie kann der Tempel helfen?"'] },
        { id: 'merchant', x: 21, y: 3, sprite: 'npc_merchant', name: 'Mara', action: 'shop_items',
          text: ['Mara die Krämerin: "Fackeln, Öl, Proviant - alles für Abenteurer!"'] },
        { id: 'innkeeper', x: 6, y: 14, sprite: 'npc_inn', name: 'Hanno', action: 'inn',
          text: ['Wirt Hanno: "Willkommen im Hinkenden Greif! Ein Bett gefällig?"'] },
        { id: 'guard1', x: 11, y: 20, sprite: 'npc_guard',
          text: ['Wache: "Die Grauwacht-Höhlen liegen im Nordosten, jenseits der Brücke."',
                 '"Seit Grukk der Grottenschrat dort haust, wagt sich keiner mehr hin."'] },
        { id: 'guard2', x: 14, y: 20, sprite: 'npc_guard',
          text: ['Wache: "Nehmt genug Fackeln mit! Eine Fackel brennt kaum eine Stunde."',
                 '"In schwerer Rüstung kommt ihr langsam voran - und das Licht brennt weiter."'] },
        { id: 'sage', x: 16, y: 10, sprite: 'npc_sage', wander: true,
          text: ['Alter Gelehrter: "Elfen und Zwerge entdecken Geheimtüren leichter."',
                 '"Endet ein Gang vor einer kahlen Wand? Durchsucht sie! (Menü: Suchen)"'] },
        { id: 'woman', x: 19, y: 14, sprite: 'npc_woman', wander: true,
          text: ['Bürgerin: "Mein Bruder trat in den Höhlen in eine Falle."',
                 '"Ein geschickter Dieb hätte sie aufspüren und entschärfen können."'] },
        { id: 'boy', x: 7, y: 9, sprite: 'npc_villager', wander: true,
          text: ['Junge: "Skelette hassen stumpfe Waffen! Schwerter prallen an ihnen ab."',
                 '"Und ein Kleriker kann Untote mit seinem heiligen Symbol vertreiben!"'] },
        { id: 'farmer', x: 4, y: 19, sprite: 'npc_farmer', wander: true,
          text: ['Bauer: "Wer zu viel schleppt, kommt kaum voran. (Menü: Traglast)"',
                 '"Und vergesst Rationen und Wasser nicht - sonst heilt nichts!"'] }
      ]
    },

    dungeon1: {
      id: 'dungeon1', type: 'dungeon', floor: 1, name: 'Grauwacht-Höhlen E1', music: 'dungeon',
      rows: DUNGEON1,
      rate: 1 / 20,
      encounters: 'dungeon1',
      stairs: {
        up: { map: 'overworld', x: 32, y: 12 },
        down: { map: 'dungeon2', x: 2, y: 2 }
      },
      chests: {
        '29,2': { gold: 35, items: { 'Torch': 4, 'Potion of Healing': 1 } },
        '25,10': { gold: 180, items: { 'Holy Water': 2, 'Scroll: Sleep': 1 } },
        '2,21': { gold: 90, items: { 'Oil Flask': 2, 'Rations (7 days)': 1 } }
      },
      traps: {
        '15,8': { kind: 'pit' },
        '13,12': { kind: 'darts' },
        '25,18': { kind: 'pit' }
      }
    },

    dungeon2: {
      id: 'dungeon2', type: 'dungeon', floor: 2, name: 'Grauwacht-Höhlen E2', music: 'dungeon',
      rows: DUNGEON2,
      rate: 1 / 18,
      encounters: 'dungeon2',
      stairs: { up: { map: 'dungeon1', x: 28, y: 20 } },
      chests: {
        '29,2': { gold: 250, items: { 'Longsword +1': 1 }, trap: 'needle' },
        '13,19': { gold: 150, items: { 'Potion of Healing': 2, 'Scroll: Shield': 1 }, locked: true },
        '29,16': { gold: 1000, items: { 'Potion of Healing': 1 }, final: true }
      },
      traps: {
        '15,6': { kind: 'darts' },
        '6,14': { kind: 'rune' }
      },
      boss: {
        x: 25, y: 18, sprite: 'm_bugbear', flag: 'bossDefeated',
        speech: ['Ein riesiger Grottenschrat erhebt sich vom Thron:',
                 '"WER WAGT ES, GRUKKS HALLE ZU BETRETEN?!"',
                 '"Eure Knochen werden meinen Thron schmücken!"'],
        intro: 'Grukk der Häuptling und seine Leibwache!',
        group: [
          { monster: 'Bugbear', display: 'Grukk', boss: true, hp: 26, ab: 4, attacks: ['1d8+2'], morale: 12, xpMult: 3 },
          { monster: 'Orc' },
          { monster: 'Orc' }
        ]
      }
    }
  };

  /* --------- Hilfsfunktionen --------- */
  function get(id) { return defs[id]; }
  function size(m) { return { w: m.rows[0].length, h: m.rows.length }; }
  function baseTile(m, x, y) {
    if (y < 0 || y >= m.rows.length || x < 0 || x >= m.rows[0].length) return null;
    return m.rows[y][x];
  }
  function find(m, ch) {
    for (let y = 0; y < m.rows.length; y++) {
      const x = m.rows[y].indexOf(ch);
      if (x >= 0) return { x, y };
    }
    return null;
  }

  /** Wählt eine Begegnung aus einer Tabelle → [{monster, …}] */
  function rollEncounter(tableId) {
    const t = encounters[tableId];
    if (!t) return null;
    const total = t.reduce((s, e) => s + e.w, 0);
    let r = BF.RNG.random() * total;
    let e = t[0];
    for (const x of t) { r -= x.w; if (r <= 0) { e = x; break; } }
    const n = Math.max(1, Math.min(6, BF.Dice.rollDice(e.count)));
    return Array.from({ length: n }, () => ({ monster: e.monster }));
  }

  /* --------- Validierung (Tests): Maße, Legende, Erreichbarkeit --------- */
  function bfs(m, start, passFn) {
    const { w, h } = size(m);
    const seen = new Set([start.x + ',' + start.y]);
    const q = [start];
    while (q.length) {
      const p = q.shift();
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const x = p.x + dx, y = p.y + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const k = x + ',' + y;
        if (seen.has(k) || !passFn(m.rows[y][x], x, y)) return;
        seen.add(k);
        q.push({ x, y });
      });
    }
    return seen;
  }
  const adjReach = (seen, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has((x + dx) + ',' + (y + dy)));

  function validate() {
    const errors = [];
    Object.keys(defs).forEach(id => {
      const m = defs[id];
      const L = legend[m.type];
      const w = m.rows[0].length;
      m.rows.forEach((r, y) => {
        if (r.length !== w) errors.push(`${id}: Zeile ${y} Länge ${r.length}`);
        for (let x = 0; x < r.length; x++) if (!L[r[x]]) errors.push(`${id}: Zeichen '${r[x]}' bei ${x},${y}`);
      });
    });
    // Oberwelt: Stadt ↔ Dungeon
    const ow = defs.overworld;
    const owSeen = bfs(ow, ow.start, c => legend.overworld[c].pass);
    Object.keys(ow.links).forEach(k => { if (!owSeen.has(k)) errors.push('Oberwelt: ' + k + ' nicht erreichbar'); });
    // Stadt: alle NPC-Gesprächsfelder und Ausgang
    const tw = defs.town;
    const twSeen = bfs(tw, tw.start, c => legend.town[c].pass);
    tw.npcs.forEach(n => {
      const ok = adjReach(twSeen, n.x, n.y) || (tw.rows[n.y + 1][n.x] === '=' && twSeen.has(n.x + ',' + (n.y + 2)));
      if (!ok) errors.push('Stadt: NPC ' + n.id + ' nicht ansprechbar');
    });
    if (!twSeen.has('12,21')) errors.push('Stadt: Tor nicht erreichbar');
    // Dungeons: Hauptweg ohne Geheimtüren/Schlösser, Truhen mit allen Mitteln
    ['dungeon1', 'dungeon2'].forEach(id => {
      const m = defs[id];
      const up = find(m, '<');
      const main = bfs(m, up, c => legend.dungeon[c].pass || c === '+');
      const all = bfs(m, up, c => legend.dungeon[c].pass || c === '+' || c === 'S' || c === 'L');
      const down = find(m, '>');
      if (down && !main.has(down.x + ',' + down.y)) errors.push(id + ': Treppe nach unten nicht ohne Geheimtür erreichbar');
      if (m.boss && !adjReach(main, m.boss.x, m.boss.y)) errors.push(id + ': Boss nicht erreichbar');
      Object.keys(m.chests).forEach(k => {
        const [x, y] = k.split(',').map(Number);
        if (m.rows[y][x] !== 'C') errors.push(`${id}: keine Truhe bei ${k}`);
        if (!adjReach(all, x, y)) errors.push(`${id}: Truhe ${k} unerreichbar`);
      });
      Object.keys(m.traps).forEach(k => {
        const [x, y] = k.split(',').map(Number);
        if (m.rows[y][x] !== '^') errors.push(`${id}: keine Falle bei ${k}`);
      });
    });
    return { errors };
  }

  BF.Maps = { defs, legend, encounters, get, size, baseTile, find, rollEncounter, validate };
})(globalThis.BF = globalThis.BF || {});
