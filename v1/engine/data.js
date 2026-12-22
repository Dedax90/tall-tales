export const RULES = {
  maxHp: 30,
  startingRep: 5,
  startingItems: 3,
  inventorySize: 4,
  timelineLength: 10,
  maxTurns: 10,
  roadOffers: 3,
  bossStep: 6,
  lootOffers: 2,
  lieCost: 1,
  repScore: 3,
  bossScore: 10,
}

function card(name, tags, modifiers = {}) {
  return { name, tags, modifiers }
}

const action = (name, tu, kind, value, extra = {}) => ({ name, tu, kind, value, ...extra })

export const FOES = {
  goblins: {
    name: 'Goblins', hp: 10, tags: ['Foe'],
    actions: { stab: action('Stab', 4, 'attack', 2), cover: action('Cover', 3, 'block', 1) },
    pattern: [['stab', 'stab'], ['cover', 'stab']],
  },
  orc: {
    name: 'Orc', hp: 15, tags: ['Foe'],
    actions: { smash: action('Smash', 7, 'attack', 5), grunt: action('Grunt', 3, 'block', 2) },
    pattern: [['grunt', 'smash'], ['smash']],
  },
  wolves: {
    name: 'Wolves', hp: 8, tags: ['Foe'],
    actions: { bite: action('Bite', 2, 'attack', 1) },
    pattern: [['bite', 'bite', 'bite', 'bite'], ['bite', 'bite', 'bite']],
  },
  gnomeGunner: {
    name: 'Gnome Gunner', hp: 9, tags: ['Foe', 'Gun'],
    actions: { shot: action('Shot', 6, 'attack', 4), reload: action('Reload', 3, 'wait', 0) },
    pattern: [['reload', 'shot'], ['shot']],
  },
  highwayman: {
    name: 'Highwayman', hp: 12, tags: ['Foe'],
    actions: { slash: action('Slash', 5, 'attack', 3), feint: action('Feint', 3, 'push', 2) },
    pattern: [['feint', 'slash'], ['slash', 'slash']],
  },
  captain: {
    name: 'Captain', hp: 30, tags: ['Foe'], boss: true,
    actions: {
      halberd: action('Halberd', 8, 'attack', 6),
      pikeWall: action('Pike wall', 4, 'block', 3),
      shove: action('Shove', 2, 'push', 2),
    },
    pattern: [['shove', 'halberd'], ['pikeWall', 'halberd'], ['shove', 'shove', 'pikeWall']],
  },
}

export const CARDS = {
  what: {
    fight: card('Fight', ['Combat'], { turnLimit: 6 }),
    duel: card('Duel', ['Combat'], { winRep: 1 }),
    ambush: card('Ambush', ['Combat'], { firstTurnAdvance: 2 }),
    rest: card('Rest', ['Rest'], { heal: 8, cozyHeal: 4, darkHeal: -4, minHeal: 2 }),
  },
  who: Object.fromEntries(Object.entries(FOES).map(([id, foe]) => [
    id, { ...card(foe.name, foe.tags), ...(foe.boss ? { boss: true } : {}) },
  ])),
  when: {
    morning: card('Morning', ['Light']),
    afternoon: card('Afternoon', ['Light']),
    night: card('Night', ['Dark'], { hideIntents: true }),
    coolBreeze: card('Cool Breeze', ['Light'], { timelineLength: 12 }),
  },
  where: {
    forest: card('Forest', ['Outdoor'], { foeDamage: { goblins: 1, wolves: 1 } }),
    cave: card('Cave', ['Indoor', 'Harsh'], { foeDamage: { goblins: 1 }, tagDamage: { Gun: -1 } }),
    marsh: card('Marsh', ['Outdoor', 'Harsh'], { timelineLength: 8 }),
    tavern: card('Tavern', ['Indoor', 'Cozy'], { foeDamage: { orc: -1 } }),
  },
}

function item(name, tags, pool, itemAction) {
  return { name, tags, pool, action: itemAction }
}

export const ITEMS = {
  dagger: item('Dagger', ['Blade'], 'starter', action('Quick stab', 2, 'attack', 1)),
  zweihander: item('Zweihänder', ['Blade'], 'starter', action('Heavy swing', 7, 'attack', 5)),
  buckler: item('Buckler', ['Shield'], 'starter', action('Block', 3, 'block', 2)),
  pepperPouch: item('Pepper pouch', ['Trick'], 'starter', action('Blind', 3, 'push', 2)),
  arquebus: item('Arquebus', ['Gun'], 'loot', action('Shot', 8, 'attack', 6)),
  halberd: item('Halberd', ['Blade'], 'loot', action('Hook', 5, 'attack', 3, { push: 1 })),
  pavise: item('Pavise', ['Shield'], 'loot', action('Wall', 4, 'block', 4)),
  luckyCoin: item('Lucky coin', ['Trick'], 'loot', action('Taunt', 4, 'push', 3)),
  rapier: item('Rapier', ['Blade'], 'loot', action('Lunge', 3, 'attack', 2)),
  kettleHelm: item('Kettle helm', ['Shield'], 'loot', action('Brace', 1, 'block', 1)),
}
