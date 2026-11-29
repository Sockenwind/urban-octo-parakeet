/* =====================================================================
 * db.js — Zentrale Spieldatenbank (GAME_DB) + Engine-Erweiterungen
 * ---------------------------------------------------------------------
 * GAME_DB ist exakt die vorgegebene JSON-Struktur (BFRPG 3rd Ed, r107).
 * Alles, was die Engine zusätzlich braucht (Volksregeln, Traglast-
 * tabellen, deutsche Texte, Sprite-Zuordnungen …), steht getrennt in
 * BF.EXT bzw. BF.T, damit GAME_DB unverändert bleibt.
 *
 * Alle Dateien nutzen das Muster (function (BF) {...})(globalThis.BF)
 * und laufen so sowohl im Browser (klassische <script>-Tags, auch per
 * file://) als auch in Node (Tests).
 * ===================================================================== */
(function (BF) {
  'use strict';

  BF.GAME_DB = {
    "meta": {
      "system": "Basic Fantasy RPG 3rd Ed (r107)",
      "license": "OGL v1.0a",
      "base_ac": 11,
      "ability_modifiers": {
        "3": -3, "4": -2, "5": -2, "6": -1, "7": -1, "8": -1,
        "9": 0, "10": 0, "11": 0, "12": 0,
        "13": 1, "14": 1, "15": 1, "16": 2, "17": 2, "18": 3
      }
    },
    "classes": {
      "Fighter": {
        "prime_req": "STR",
        "hit_die": 8,
        "post_9_hp": 2,
        "armor": ["all"],
        "weapons": ["all"],
        "xp_table": [0, 2000, 4000, 8000, 16000, 32000, 64000, 120000, 240000, 360000],
        "attack_bonus_by_level": [1, 1, 2, 2, 3, 4, 4, 5, 6, 6, 6],
        "saves_by_level": {
          "1": {"death_poison": 12, "wands": 13, "paralysis_petrify": 14, "dragon_breath": 15, "spells": 17},
          "2-3": {"death_poison": 11, "wands": 12, "paralysis_petrify": 14, "dragon_breath": 15, "spells": 16},
          "4-5": {"death_poison": 11, "wands": 11, "paralysis_petrify": 13, "dragon_breath": 14, "spells": 15},
          "6-7": {"death_poison": 10, "wands": 11, "paralysis_petrify": 12, "dragon_breath": 14, "spells": 15},
          "8-9": {"death_poison": 9, "wands": 10, "paralysis_petrify": 12, "dragon_breath": 13, "spells": 14}
        }
      },
      "Cleric": {
        "prime_req": "WIS",
        "hit_die": 6,
        "post_9_hp": 1,
        "armor": ["all"],
        "weapons": ["Warhammer", "Mace", "Maul", "Club", "Quarterstaff", "Sling"],
        "xp_table": [0, 1500, 3000, 6000, 12000, 24000, 48000, 90000, 180000, 270000],
        "attack_bonus_by_level": [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
        "spell_slots": {
          "1": [0,0,0], "2": [1,0,0], "3": [2,0,0], "4": [2,1,0], "5": [2,2,0],
          "6": [2,2,1], "7": [3,2,2], "8": [3,2,2,1], "9": [3,3,2,2], "10": [3,3,2,2,1]
        },
        "saves_by_level": {
          "1": {"death_poison": 11, "wands": 12, "paralysis_petrify": 14, "dragon_breath": 16, "spells": 15},
          "2-3": {"death_poison": 10, "wands": 11, "paralysis_petrify": 13, "dragon_breath": 15, "spells": 14},
          "4-5": {"death_poison": 9, "wands": 10, "paralysis_petrify": 13, "dragon_breath": 15, "spells": 14},
          "6-7": {"death_poison": 9, "wands": 10, "paralysis_petrify": 12, "dragon_breath": 14, "spells": 13},
          "8-9": {"death_poison": 8, "wands": 9, "paralysis_petrify": 12, "dragon_breath": 14, "spells": 13}
        },
        "turn_undead": {
          "1": {"Skeleton": 13, "Zombie": 17, "Ghoul": 19, "Wight": null},
          "2": {"Skeleton": 11, "Zombie": 15, "Ghoul": 18, "Wight": 20},
          "3": {"Skeleton": 9, "Zombie": 13, "Ghoul": 17, "Wight": 19},
          "4": {"Skeleton": 7, "Zombie": 11, "Ghoul": 15, "Wight": 18},
          "5": {"Skeleton": 5, "Zombie": 9, "Ghoul": 13, "Wight": 17}
        }
      },
      "Magic-User": {
        "prime_req": "INT",
        "hit_die": 4,
        "post_9_hp": 1,
        "armor": [],
        "weapons": ["Dagger", "Walking Staff"],
        "xp_table": [0, 2500, 5000, 10000, 20000, 40000, 80000, 150000, 300000, 450000],
        "attack_bonus_by_level": [0, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4],
        "spell_slots": {
          "1": [1,0,0], "2": [2,0,0], "3": [2,1,0], "4": [2,2,0], "5": [2,2,1],
          "6": [3,2,2], "7": [3,2,2,1], "8": [3,3,2,2], "9": [3,3,2,2,1], "10": [4,3,3,2,2]
        },
        "saves_by_level": {
          "1": {"death_poison": 13, "wands": 14, "paralysis_petrify": 13, "dragon_breath": 16, "spells": 15},
          "2-3": {"death_poison": 13, "wands": 14, "paralysis_petrify": 13, "dragon_breath": 15, "spells": 14},
          "4-5": {"death_poison": 12, "wands": 13, "paralysis_petrify": 12, "dragon_breath": 15, "spells": 13},
          "6-7": {"death_poison": 12, "wands": 12, "paralysis_petrify": 11, "dragon_breath": 14, "spells": 13},
          "8-9": {"death_poison": 11, "wands": 11, "paralysis_petrify": 10, "dragon_breath": 14, "spells": 12}
        }
      },
      "Thief": {
        "prime_req": "DEX",
        "hit_die": 4,
        "post_9_hp": 2,
        "armor": ["Leather Armor"],
        "weapons": ["all"],
        "xp_table": [0, 1250, 2500, 5000, 10000, 20000, 40000, 75000, 150000, 225000],
        "attack_bonus_by_level": [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
        "thief_skills": {
          "1": {"open_locks": 25, "remove_traps": 20, "pick_pockets": 30, "move_silently": 25, "climb_walls": 80, "hide": 10, "listen": 30},
          "2": {"open_locks": 30, "remove_traps": 25, "pick_pockets": 35, "move_silently": 30, "climb_walls": 81, "hide": 15, "listen": 34},
          "3": {"open_locks": 35, "remove_traps": 30, "pick_pockets": 40, "move_silently": 35, "climb_walls": 82, "hide": 20, "listen": 38},
          "4": {"open_locks": 40, "remove_traps": 35, "pick_pockets": 45, "move_silently": 40, "climb_walls": 83, "hide": 25, "listen": 42},
          "5": {"open_locks": 45, "remove_traps": 40, "pick_pockets": 50, "move_silently": 45, "climb_walls": 84, "hide": 30, "listen": 46}
        },
        "saves_by_level": {
          "1": {"death_poison": 13, "wands": 14, "paralysis_petrify": 13, "dragon_breath": 16, "spells": 15},
          "2-3": {"death_poison": 12, "wands": 14, "paralysis_petrify": 12, "dragon_breath": 15, "spells": 14},
          "4-5": {"death_poison": 11, "wands": 13, "paralysis_petrify": 12, "dragon_breath": 14, "spells": 13},
          "6-7": {"death_poison": 11, "wands": 13, "paralysis_petrify": 11, "dragon_breath": 13, "spells": 13},
          "8-9": {"death_poison": 10, "wands": 12, "paralysis_petrify": 11, "dragon_breath": 12, "spells": 12}
        }
      }
    },
    "equipment": {
      "weapons": [
        {"name": "Dagger", "price": 2, "size": "S", "weight": 1, "damage": "1d4", "type": "melee_thrown", "range": [10, 20, 30]},
        {"name": "Shortsword", "price": 6, "size": "S", "weight": 3, "damage": "1d6", "type": "melee"},
        {"name": "Longsword", "price": 10, "size": "M", "weight": 4, "damage": "1d8", "type": "melee"},
        {"name": "Two-Handed Sword", "price": 18, "size": "L", "weight": 10, "damage": "1d10", "type": "melee"},
        {"name": "Hand Axe", "price": 4, "size": "S", "weight": 5, "damage": "1d6", "type": "melee_thrown", "range": [10, 20, 30]},
        {"name": "Battle Axe", "price": 7, "size": "M", "weight": 7, "damage": "1d8", "type": "melee"},
        {"name": "Great Axe", "price": 14, "size": "L", "weight": 15, "damage": "1d10", "type": "melee"},
        {"name": "Warhammer", "price": 4, "size": "S", "weight": 6, "damage": "1d6", "type": "melee_thrown", "range": [10, 20, 30]},
        {"name": "Mace", "price": 6, "size": "M", "weight": 10, "damage": "1d8", "type": "melee"},
        {"name": "Maul", "price": 10, "size": "L", "weight": 16, "damage": "1d10", "type": "melee"},
        {"name": "Walking Staff", "price": 0.2, "size": "M", "weight": 1, "damage": "1d4", "type": "melee"},
        {"name": "Quarterstaff", "price": 2, "size": "L", "weight": 4, "damage": "1d6", "type": "melee"},
        {"name": "Spear", "price": 5, "size": "M", "weight": 5, "damage": "1d6", "type": "melee_thrown", "range": [10, 20, 30]},
        {"name": "Sling", "price": 1, "size": "S", "weight": 0.1, "damage": "1d4", "type": "ranged", "range": [30, 60, 90]},
        {"name": "Shortbow", "price": 25, "size": "M", "weight": 2, "damage": "1d6", "type": "ranged", "range": [50, 100, 150]},
        {"name": "Longbow", "price": 60, "size": "L", "weight": 3, "damage": "1d8", "type": "ranged", "range": [70, 140, 210]},
        {"name": "Light Crossbow", "price": 30, "size": "M", "weight": 7, "damage": "1d6", "type": "ranged", "range": [60, 120, 180], "rof": 0.5}
      ],
      "armor": [
        {"name": "No Armor", "price": 0, "weight": 0, "ac": 11, "move_light": 40, "move_heavy": 30},
        {"name": "Leather Armor", "price": 20, "weight": 15, "ac": 13, "move_light": 30, "move_heavy": 20},
        {"name": "Chain Mail", "price": 60, "weight": 40, "ac": 15, "move_light": 20, "move_heavy": 10},
        {"name": "Plate Mail", "price": 300, "weight": 50, "ac": 17, "move_light": 20, "move_heavy": 10},
        {"name": "Shield", "price": 7, "weight": 5, "ac_bonus": 1}
      ],
      "items": [
        {"name": "Torch", "price": 0.16, "weight": 0.16, "effect": "light_30ft", "duration_turns": "1d4+4"},
        {"name": "Lantern", "price": 5, "weight": 2, "effect": "light_30ft", "requires": "Oil"},
        {"name": "Oil Flask", "price": 1, "weight": 1, "effect": "fuel_or_fire_1d8", "duration_turns": "18+1d6"},
        {"name": "Holy Water", "price": 10, "weight": 0.1, "effect": "undead_damage_1d8"},
        {"name": "Rations (7 days)", "price": 10, "weight": 14, "effect": "food_7_days"},
        {"name": "Waterskin", "price": 1, "weight": 2, "effect": "water_1_day"},
        {"name": "Thieves' Picks", "price": 25, "weight": 1, "effect": "enables_thief_locks_traps"},
        {"name": "Potion of Healing", "price": 100, "weight": 0.1, "effect": "heal_1d6+1"}
      ]
    },
    "spells": {
      "Cleric": {
        "1": [
          {"name": "Cure Light Wounds", "target": "ally", "effect": "heal", "dice": "1d6+1", "reversible": "Cause Light Wounds"},
          {"name": "Protection from Evil", "target": "ally", "effect": "buff_ac_saves", "bonus": 2, "duration_turns": "1/level"},
          {"name": "Light", "target": "area", "effect": "illuminate_30ft", "duration_turns": "6+1/level"},
          {"name": "Remove Fear", "target": "ally", "effect": "cure_fear"}
        ],
        "2": [
          {"name": "Bless", "target": "party", "effect": "buff_attack_morale", "bonus": 1, "duration_rounds": "6/level"},
          {"name": "Hold Person", "target": "enemy_group", "max_targets": "1d4", "save": "spells", "effect": "paralyze"},
          {"name": "Silence 15' Radius", "target": "area", "effect": "prevent_casting", "duration_rounds": "2/level"},
          {"name": "Spiritual Hammer", "target": "enemy", "effect": "summon_weapon", "dice": "1d6+1", "duration_rounds": "1/level"}
        ]
      },
      "Magic-User": {
        "1": [
          {"name": "Magic Missile", "target": "enemy", "effect": "auto_hit_damage", "dice": "1d6+1", "missiles": "1 + floor((level-1)/3)"},
          {"name": "Sleep", "target": "enemy_group", "max_hd": 3, "save": "spells", "effect": "sleep", "duration_rounds": "5/level"},
          {"name": "Shield", "target": "self", "effect": "set_ac_14_melee_17_ranged", "duration_rounds": "5+1/level"},
          {"name": "Charm Person", "target": "humanoid", "max_hd": 4, "save": "spells", "effect": "ally_control"}
        ],
        "2": [
          {"name": "Web", "target": "area", "save": "death_poison", "effect": "entangle", "duration_turns": "2/level"},
          {"name": "Invisibility", "target": "ally", "effect": "invisible_until_attack"},
          {"name": "Mirror Image", "target": "self", "effect": "decoys_1d4+1", "duration_turns": "1/level"},
          {"name": "Knock", "target": "door_chest", "effect": "auto_unlock"}
        ],
        "3": [
          {"name": "Fireball", "target": "aoe_20ft", "save": "spells", "save_effect": "half", "dice": "1d6/level"},
          {"name": "Lightning Bolt", "target": "line_60ft", "save": "spells", "save_effect": "half", "dice": "1d6/level"},
          {"name": "Haste", "target": "party", "effect": "double_attacks_move", "duration_rounds": "1/level"}
        ]
      }
    },
    "monsters": [
      {"name": "Giant Rat", "ac": 13, "hd": "1d4hp", "ab": 0, "attacks": ["1d3"], "move": 40, "morale": 8, "xp": 10, "special": "disease_5pct"},
      {"name": "Kobold", "ac": 13, "hd": "1d4hp", "ab": 0, "attacks": ["1d4"], "move": 30, "morale": 6, "xp": 10, "special": "darkvision_30"},
      {"name": "Goblin", "ac": 14, "hd": "1-1", "ab": 0, "attacks": ["1d6"], "move": 30, "morale": 7, "xp": 10, "special": "sunlight_-1"},
      {"name": "Skeleton", "ac": 13, "hd": "1", "ab": 1, "attacks": ["1d6"], "move": 40, "morale": 12, "xp": 25, "special": "undead, half_damage_edged"},
      {"name": "Zombie", "ac": 12, "hd": "2", "ab": 2, "attacks": ["1d8"], "move": 20, "morale": 12, "xp": 75, "special": "undead, always_last_init"},
      {"name": "Orc", "ac": 14, "hd": "1", "ab": 1, "attacks": ["1d8"], "move": 40, "morale": 8, "xp": 25, "special": "darkvision_30"},
      {"name": "Ghoul", "ac": 14, "hd": "2", "ab": 2, "attacks": ["1d4", "1d4", "1d4"], "move": 30, "morale": 9, "xp": 100, "special": "undead, paralysis_save"},
      {"name": "Bugbear", "ac": 15, "hd": "3+1", "ab": 3, "attacks": ["1d8+1"], "move": 30, "morale": 9, "xp": 145, "special": "surprise_1_to_3"},
      {"name": "Gelatinous Cube", "ac": 12, "hd": "4", "ab": 4, "attacks": ["2d4"], "move": 20, "morale": 12, "xp": 280, "special": "paralysis_save"},
      {"name": "Owlbear", "ac": 15, "hd": "5", "ab": 5, "attacks": ["1d8", "1d8", "1d8"], "move": 40, "morale": 9, "xp": 360, "special": "hug_2d8_on_double_claw"},
      {"name": "Troll", "ac": 16, "hd": "6+3", "ab": 6, "attacks": ["1d6", "1d6", "1d10"], "move": 40, "morale": 10, "xp": 610, "special": "regenerate_3hp_round_except_fire_acid"},
      {"name": "Red Dragon", "ac": 21, "hd": "10", "ab": 9, "attacks": ["1d8", "1d8", "4d8"], "move": 30, "morale": 8, "xp": 1480, "special": "fire_breath_10d8_save_half, fire_immune"}
    ]
  };

  /* ===================================================================
   * Engine-Erweiterungen (Regeldetails, die nicht in GAME_DB stehen)
   * =================================================================== */
  BF.EXT = {
    /* Völker — Mindest-/Höchstwerte, Rettungswurf-Boni, Sonderregeln */
    races: {
      Human: {
        min: {}, max: {}, maxHitDie: null, darkvision: 0, xpBonus: 0.10,
        saveBonus: {},
        classes: ['Fighter', 'Cleric', 'Magic-User', 'Thief'],
        searchDoors: 1, searchTraps: 1
      },
      Dwarf: {
        min: { CON: 9 }, max: { CHA: 17 }, maxHitDie: null, darkvision: 60, xpBonus: 0,
        saveBonus: { death_poison: 4, wands: 4, paralysis_petrify: 4, spells: 4, dragon_breath: 3 },
        classes: ['Fighter', 'Cleric', 'Thief'],
        // "Keine großen Waffen (>4 Fuß)": Zweihänder, Langbogen (Stangenwaffen gibt es nicht)
        forbiddenWeapons: ['Two-Handed Sword', 'Longbow'],
        searchDoors: 2, searchTraps: 2            // Steinfallen/Geheimgänge 1–2 auf 1W6
      },
      Elf: {
        min: { INT: 9 }, max: { CON: 17 }, maxHitDie: 6, darkvision: 60, xpBonus: 0,
        saveBonus: { paralysis_petrify: 1, wands: 2, spells: 2 },
        classes: ['Fighter', 'Cleric', 'Magic-User', 'Thief', 'Fighter/Magic-User', 'Magic-User/Thief'],
        ghoulImmune: true, surpriseReduce: 1,
        searchDoors: 2, passiveDoors: 1, searchTraps: 1
      },
      Halfling: {
        min: { DEX: 9 }, max: { STR: 17 }, maxHitDie: 6, darkvision: 0, xpBonus: 0,
        saveBonus: { death_poison: 4, wands: 4, paralysis_petrify: 4, spells: 4, dragon_breath: 3 },
        classes: ['Fighter', 'Cleric', 'Thief'],
        noLargeWeapons: true, mediumTwoHanded: true,
        rangedBonus: 1, acVsLarge: 2, initBonus: 1,
        hide: { outdoor: 90, dungeon: 70 },
        searchDoors: 1, searchTraps: 1
      }
    },
    raceOrder: ['Human', 'Dwarf', 'Elf', 'Halfling'],
    classOrder: ['Fighter', 'Cleric', 'Magic-User', 'Thief', 'Fighter/Magic-User', 'Magic-User/Thief'],

    /* Kombinationsklassen der Elfen */
    combos: {
      'Fighter/Magic-User': ['Fighter', 'Magic-User'],
      'Magic-User/Thief': ['Magic-User', 'Thief']
    },

    /* Traglast in Pfund: [max. STR-Wert, leichte Last, schwere Last] */
    encumbrance: {
      normal:   [[3, 25, 60], [5, 35, 90], [8, 50, 120], [12, 60, 150], [15, 65, 165], [17, 70, 180], [18, 80, 195]],
      halfling: [[3, 20, 40], [5, 30, 60], [8, 40, 80], [12, 50, 100], [15, 55, 110], [17, 60, 120], [18, 65, 130]]
    },
    coinsPerPound: 10,

    bluntWeapons: ['Warhammer', 'Mace', 'Maul', 'Club', 'Quarterstaff', 'Walking Staff', 'Sling'],
    twoHanded: ['Two-Handed Sword', 'Great Axe', 'Maul', 'Quarterstaff', 'Shortbow', 'Longbow', 'Light Crossbow'],
    unarmed: { name: 'Fists', damage: '1d2', type: 'melee', size: 'S', weight: 0, magic: 0 },

    /* Zusätzliche Monster-Infos (Sprite, Typ) */
    monsterInfo: {
      'Giant Rat':       { sprite: 'm_rat',      noGold: true,  size: 'S' },
      'Kobold':          { sprite: 'm_kobold',   humanoid: true, weapon: 'w_spear' },
      'Goblin':          { sprite: 'm_goblin',   humanoid: true, weapon: 'w_dagger' },
      'Skeleton':        { sprite: 'm_skeleton', undead: 'Skeleton', weapon: 'w_sword' },
      'Zombie':          { sprite: 'm_zombie',   undead: 'Zombie' },
      'Orc':             { sprite: 'm_orc',      humanoid: true, weapon: 'w_axe' },
      'Ghoul':           { sprite: 'm_ghoul',    undead: 'Ghoul' },
      'Bugbear':         { sprite: 'm_bugbear',  humanoid: true, large: true, weapon: 'w_mace' },
      'Gelatinous Cube': { sprite: 'm_cube',     large: true, translucent: true },
      'Owlbear':         { sprite: 'm_owlbear',  large: true, noGold: true },
      'Troll':           { sprite: 'm_troll',    large: true },
      'Red Dragon':      { sprite: 'm_dragon',   large: true }
    },

    /* Zauber, die nicht in GAME_DB stehen (MU startet mit Read Magic) */
    extraSpells: {
      'Magic-User': {
        '1': [{ name: 'Read Magic', target: 'none', effect: 'read_scrolls', fieldOnly: true }]
      }
    },

    /* Schriftrollen und magische Gegenstände (Funde im Dungeon) */
    scrolls: {
      'Scroll: Sleep': { spell: 'Sleep', weight: 0.1, price: 50 },
      'Scroll: Shield': { spell: 'Shield', weight: 0.1, price: 50 }
    },

    /* Natürliche Heilung, Zeit */
    turnsPerDay: 144,              // 24 h × 6 Turns (à 10 Minuten)
    overworldTurnsPerStep: 12,     // 1 Feld Oberwelt ≈ 2 Stunden Reise
    lightRadiusTiles: 3,           // 30' Lichtradius (1 Feld = 10')
    darkvisionTiles: 6             // 60' Dunkelsicht
  };

  /* ===================================================================
   * Deutsche Texte
   * =================================================================== */
  BF.T = {
    cls: {
      'Fighter': 'Kämpfer', 'Cleric': 'Kleriker', 'Magic-User': 'Magier', 'Thief': 'Dieb',
      'Fighter/Magic-User': 'Kämpfer/Magier', 'Magic-User/Thief': 'Magier/Dieb'
    },
    clsShort: {
      'Fighter': 'KÄ', 'Cleric': 'KL', 'Magic-User': 'MA', 'Thief': 'DI',
      'Fighter/Magic-User': 'KM', 'Magic-User/Thief': 'MD'
    },
    race: { Human: 'Mensch', Dwarf: 'Zwerg', Elf: 'Elf', Halfling: 'Halbling' },
    item: {
      'Dagger': 'Dolch', 'Shortsword': 'Kurzschwert', 'Longsword': 'Langschwert',
      'Two-Handed Sword': 'Zweihänder', 'Hand Axe': 'Handbeil', 'Battle Axe': 'Streitaxt',
      'Great Axe': 'Großaxt', 'Warhammer': 'Kriegshammer', 'Mace': 'Streitkolben',
      'Maul': 'Zweihandhammer', 'Walking Staff': 'Wanderstab', 'Quarterstaff': 'Kampfstab',
      'Spear': 'Speer', 'Sling': 'Schleuder', 'Shortbow': 'Kurzbogen', 'Longbow': 'Langbogen',
      'Light Crossbow': 'L. Armbrust', 'Club': 'Keule', 'Fists': 'Fäuste',
      'No Armor': 'Keine Rüstung', 'Leather Armor': 'Lederrüstung', 'Chain Mail': 'Kettenhemd',
      'Plate Mail': 'Plattenpanzer', 'Shield': 'Schild',
      'Torch': 'Fackel', 'Lantern': 'Laterne', 'Oil Flask': 'Ölflasche', 'Holy Water': 'Weihwasser',
      'Rations (7 days)': 'Rationen (7 T.)', 'Waterskin': 'Wasserschlauch',
      "Thieves' Picks": 'Diebeswerkzeug', 'Potion of Healing': 'Heiltrank',
      'Scroll: Sleep': 'Rolle: Schlaf', 'Scroll: Shield': 'Rolle: Schild'
    },
    monster: {
      'Giant Rat': 'Riesenratte', 'Kobold': 'Kobold', 'Goblin': 'Goblin', 'Skeleton': 'Skelett',
      'Zombie': 'Zombie', 'Orc': 'Ork', 'Ghoul': 'Ghul', 'Bugbear': 'Grottenschrat',
      'Gelatinous Cube': 'Gallertwürfel', 'Owlbear': 'Eulenbär', 'Troll': 'Troll', 'Red Dragon': 'Roter Drache'
    },
    monsterPl: {
      'Giant Rat': 'Riesenratten', 'Kobold': 'Kobolde', 'Goblin': 'Goblins', 'Skeleton': 'Skelette',
      'Zombie': 'Zombies', 'Orc': 'Orks', 'Ghoul': 'Ghule', 'Bugbear': 'Grottenschrate',
      'Gelatinous Cube': 'Gallertwürfel', 'Owlbear': 'Eulenbären', 'Troll': 'Trolle', 'Red Dragon': 'Rote Drachen'
    },
    monsterFem: { 'Giant Rat': true },
    spell: {
      'Cure Light Wounds': 'Leichte Wunden heilen', 'Protection from Evil': 'Schutz vor Bösem',
      'Light': 'Licht', 'Remove Fear': 'Furcht bannen', 'Bless': 'Segen',
      'Hold Person': 'Person festhalten', "Silence 15' Radius": "Stille 15'",
      'Spiritual Hammer': 'Spiritueller Hammer', 'Magic Missile': 'Magisches Geschoss',
      'Sleep': 'Schlaf', 'Shield': 'Schildzauber', 'Charm Person': 'Person bezaubern',
      'Web': 'Netz', 'Invisibility': 'Unsichtbarkeit', 'Mirror Image': 'Spiegelbilder',
      'Knock': 'Klopfen', 'Fireball': 'Feuerball', 'Lightning Bolt': 'Blitzstrahl',
      'Haste': 'Hast', 'Read Magic': 'Magie lesen'
    },
    save: {
      death_poison: 'Tod/Gift', wands: 'Zauberstäbe', paralysis_petrify: 'Lähmung/Verst.',
      dragon_breath: 'Drachenodem', spells: 'Zauber'
    },
    skill: {
      open_locks: 'Schlösser öffnen', remove_traps: 'Fallen entfernen', pick_pockets: 'Taschendieb.',
      move_silently: 'Schleichen', climb_walls: 'Klettern', hide: 'Verstecken', listen: 'Lauschen'
    },
    stat: { STR: 'STR', INT: 'INT', WIS: 'WIS', DEX: 'DEX', CON: 'CON', CHA: 'CHA' }
  };

  /** Übersetzt einen Datenbank-Namen (mit Unterstützung für "+1"-Gegenstände). */
  BF.tr = function (cat, key) {
    const table = BF.T[cat] || {};
    if (table[key]) return table[key];
    const m = /^(.*) \+(\d+)$/.exec(String(key));
    if (m && table[m[1]]) return table[m[1]] + ' +' + m[2];
    return key;
  };
})(globalThis.BF = globalThis.BF || {});
