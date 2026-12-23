export const RULES = {
  maxHp: 22, startingRep: 10, maxRep: 10, startingItems: 3, inventorySize: 5,
  timelineLength: 10, maxTurns: 10, handSize: 5, parryWindow: 3,
  roadOffers: 3, bossStep: 7, bossWhat: 'duel', lootOffers: 2, marketOffers: 3,
  lieCost: 1, retellExtra: 1, retellLethalExtra: 4, honestRep: 1, requestCount: 3, requestRep: 1,
  // Score = applause: fame of beaten foes + requests + boasts, plus credibility left.
  requestApplause: 10, boastApplause: 3, repScore: 2, deadFactor: 0.5,
  lateDamage: 2,
}

const costs = {
  dmg: [0, 2, 3, 5, 6, 7, 8, 9, 10],
  parry: [0, 3, 5, 8],
  push: [0, 3, 5, 7, 9],
}

// Price the largest component first. Window, tags and trait names are metadata.
export function price(effects) {
  const components = Object.keys(costs).filter(key => effects[key])
  const base = Math.max(...components.map(key => costs[key][effects[key]]))
  if (!Number.isFinite(base)) throw new RangeError('Expected an effect on the TU curve')
  const extras = components.length - 1 + ['first', 'weaken', 'next', 'draw', 'heal', 'riposte', 'hits']
    .filter(key => effects[key]).length
  return Math.max(1, base + extras - Number(!!effects.exhaust))
}

// Keys are shared by player cards and foe actions. The first effect is the
// number improved by sharpening.
const action = (name, tu, effects) => ({ name, tu, ...effects })

const priced = (name, effects) => action(name, price(effects), effects)

export const ACTIONS = {
  quickStab: priced('Quick Stab', { dmg: 1, first: 1 }),
  throw: priced('Throw', { dmg: 3, exhaust: true }),
  heavySwing: priced('Heavy Swing', { dmg: 5 }),
  pommel: priced('Pommel', { dmg: 1, push: 1 }),
  parry: priced('Parry', { parry: 1, w: 3 }),
  shieldBash: priced('Shield Bash', { dmg: 2 }),
  blind: priced('Blind', { push: 2 }),
  sneezeBomb: action('Sneeze-bomb', 2, { weaken: 2 }),
  swig: action('Swig', 2, { heal: 2 }),
  dutchCourage: action('Dutch Courage', 1, { next: 3 }),
  shot: priced('Shot', { dmg: 6 }),
  reload: action('Reload', 2, { draw: 1 }),
  hook: priced('Hook', { dmg: 3, push: 1 }),
  keepAway: priced('Keep Away', { push: 2 }),
  wall: priced('Wall', { parry: 2, w: 3 }),
  brace: priced('Brace', { parry: 2, w: 3 }),
  taunt: priced('Taunt', { push: 3 }),
  headsOrTails: action('Heads or Tails', 1, { draw: 2 }),
  lunge: priced('Lunge', { dmg: 2, first: 2 }),
  riposte: action('Riposte', 3, { dmg: 1, riposte: 4 }),
  duck: priced('Duck', { parry: 2, w: 3 }),
  headbutt: priced('Headbutt', { dmg: 2, push: 1 }),
  hurl: priced('Hurl', { dmg: 4 }),
  hideBehindIt: priced('Hide Behind It', { parry: 3, w: 3 }),
  ballad: priced('Ballad', { push: 2 }),
  smashLute: priced('Smash the Lute', { dmg: 5, exhaust: true }),
  wail: priced('Wail', { push: 3, weaken: 1 }),
  chicken: priced('Chicken!', { push: 2, weaken: 1 }),
  peck: priced('Peck', { dmg: 1 }),
  riggedRoll: action('Rigged Roll', 1, { draw: 2 }),
  cheat: action('Cheat', 1, { next: 2 }),
  poke: priced('Poke', { dmg: 1, first: 1 }),
  slap: priced('Slap', { dmg: 2 }),
  barrel: priced('Barrel', { dmg: 4, exhaust: true }),
  miracle: action('Miracle', 3, { heal: 4, exhaust: true }),
  blessing: action('Blessing', 1, { next: 2 }),
  trip: priced('Trip', { push: 4 }),
  lasso: action('Lasso', 2, { weaken: 2 }),
}

const item = (name, tag, cards, pool = 'loot') => ({ name, tags: [tag], cards, pool })
export const ITEMS = {
  dagger: item('Dagger', 'Blade', ['quickStab', 'throw'], 'starter'),
  zweihander: item('Zweihänder', 'Blade', ['heavySwing', 'pommel'], 'starter'),
  buckler: item('Buckler', 'Shield', ['parry', 'shieldBash'], 'starter'),
  pepperPouch: item('Pepper Pouch', 'Trick', ['blind', 'sneezeBomb'], 'starter'),
  wineFlask: item('Wine Flask', 'Drink', ['swig', 'dutchCourage'], 'starter'),
  arquebus: item('Arquebus', 'Gun', ['shot', 'reload']),
  halberd: item('Halberd', 'Blade', ['hook', 'keepAway']),
  pavise: item('Pavise', 'Shield', ['wall', 'brace']),
  luckyCoin: item('Lucky Coin', 'Trick', ['taunt', 'headsOrTails']),
  rapier: item('Rapier', 'Blade', ['lunge', 'riposte']),
  kettleHelm: item('Kettle Helm', 'Shield', ['duck', 'headbutt']),
  cheeseWheel: item('Wheel of Cheese', 'Food', ['hurl', 'hideBehindIt']),
  lute: item('Lute', 'Music', ['ballad', 'smashLute']),
  bagpipes: item('Bagpipes', 'Music', ['wail']),
  liveChicken: item('Live Chicken', 'Trick', ['chicken', 'peck']),
  loadedDice: item('Loaded Dice', 'Trick', ['riggedRoll', 'cheat']),
  sausage: item('Metre of Sausage', 'Food', ['poke', 'slap']),
  tripleArquebus: item('Three-barrel Arquebus', 'Gun', ['barrel', 'barrel', 'barrel']),
  fakeRelic: item('Fake Relic', 'Trick', ['miracle', 'blessing']),
  rope: item('Rope', 'Trick', ['trip', 'lasso']),
}

function boast(name, tu, cost, effects, line) {
  return { ...action(name, tu, effects), cost, exhaust: true, line }
}

export const EXAGGERATIONS = {
  cannonBoot: boast('Cannon in my Boot', 6, 2, { dmg: 12 }, 'Then I pulled the cannon out of my boot.'),
  dragonFriend: boast('My Friend the Dragon', 5, 3, { dmg: 8, push: 2 }, 'My old friend the dragon stopped by for a bite.'),
  charlemagneSword: boast('Sword of Charlemagne', 3, 2, { dmg: 7 }, 'I drew the sword Charlemagne lent me.'),
  thousandArrows: boast('A Thousand Arrows', 2, 2, { dmg: 1, hits: 'remaining' }, 'I loosed a thousand arrows in one breath.'),
  saintFlorian: boast('Saint Florian Intervenes', 2, 2, { heal: 6 }, 'Saint Florian himself bandaged my wounds.'),
  neverThere: boast('I Was Never There', 3, 2, { push: 6 }, 'In fact, I was never there.'),
  bearHug: boast('Bear Hug', 4, 2, { dmg: 6, parry: 4 }, 'I gave them a hug that would flatten a bear.'),
  seventeenCousins: boast('Seventeen Cousins', 4, 2, { dmg: 3, hits: 3 }, 'All seventeen of my cousins piled in.'),
}

// Slot-based UIDs distinguish identical cards, including the three barrels.
// A replacement rebuilds only its slot, leaving other upgrades intact.
export function inventory(items, previous = {}, replacedSlot = -1) {
  const cards = {}
  items.forEach((item, slot) => {
    ITEMS[item].cards.forEach((id, index) => {
      const uid = slot + '-' + index + '-' + id
      cards[uid] = (slot !== replacedSlot && previous[uid]) || { id, item, sharpened: false }
    })
  })
  return { items: [...items], cards, deck: Object.keys(cards) }
}

export function cardAction(state, uid) {
  const { id, sharpened } = state.cards[uid]
  const base = ACTIONS[id] ?? EXAGGERATIONS[id]
  if (!sharpened) return base
  if (sharpened === 'tu') return { ...base, tu: Math.max(1, base.tu - 1) }
  const main = Object.keys(base).find(key => key !== 'name' && key !== 'tu')
  return { ...base, [main]: base[main] + 1 }
}

function foe(name, hp, fame, tier, actions, pattern, extra = {}) {
  const rank = tier ? { tier } : { boss: !extra.phaseOnly }
  return { name, hp, fame, ...rank, tags: ['Foe'], actions, pattern: pattern ?? extra.sets[0], ...extra }
}

const shiv = priced('Shiv', { dmg: 1 })
const dagger = priced('Dagger', { dmg: 2 })
const buckler = priced('Buckler', { parry: 1 })
const halberd = priced('Halberd', { dmg: 5 })
const rapier = priced('Rapier', { dmg: 3 })
const roundShield = priced('Round shield', { parry: 2 })

export const FOES = {
  wolves: foe('Wolves', 6, 4, 1, {
    bite: priced('Bite', { dmg: 1 }),
  }, [['bite', 'bite', 'bite', 'bite'], ['bite', 'bite', 'bite']]),
  goblins: foe('Goblins', 8, 5, 1, {
    shiv, dagger, buckler, flintlock: priced('Flintlock', { dmg: 3, tags: ['Gun'] }),
    net: priced('Net', { push: 2 }),
  }, null, { sets: [
    [['shiv', 'flintlock'], ['net', 'flintlock']],
    [['dagger', 'flintlock'], ['buckler', 'dagger', 'dagger']],
  ] }),
  giantGoose: foe('Giant Goose', 7, 4, 1, {
    honk: priced('Honk', { push: 1, trait: 'honk' }), peck: priced('Peck', { dmg: 2 }),
  }, [['honk', 'peck', 'peck']], { firstAdvance: 2 }),
  drunkFriar: foe('Drunk Friar', 10, 6, 1, {
    bottle: priced('Bottle', { dmg: 3 }), sermon: priced('Sermon', { push: 2 }),
    swig: action('Swig', 2, { heal: 2 }),
  }, [['bottle', 'sermon', 'swig']], { trait: 'stagger' }),
  taxCollector: foe('Tax Collector', 8, 5, 1, {
    ledger: priced('Ledger', { dmg: 1 }), levy: action('Levy', 5, { repLoss: 1, trait: 'levy' }),
  }, [['ledger', 'levy']], { turnLimit: 4 }),

  gnomeGunner: foe('Gnome Gunner', 9, 5, 2, {
    shot: priced('Shot', { dmg: 4 }), reload: action('Reload', 3, { wait: 0 }),
  }, [['reload', 'shot'], ['shot']], { tags: ['Foe', 'Gun'] }),
  highwayman: foe('Highwayman', 12, 6, 2, {
    slash: priced('Slash', { dmg: 3 }), feint: priced('Feint', { push: 2 }),
  }, [['feint', 'slash'], ['slash', 'slash']]),
  plagueDoctor: foe('Plague Doctor', 13, 7, 2, {
    scalpel: priced('Scalpel', { dmg: 2 }), leeches: action('Leeches', 4, { heal: 3 }),
    miasma: action('Miasma', 3, { weaken: 2, trait: 'miasma' }),
  }, [['scalpel', 'leeches', 'miasma']]),
  sharpshooter: foe('Sharpshooter', 15, 7, 2, {
    arquebus: priced('Arquebus', { dmg: 7 }), buckler,
  }, [['arquebus'], ['buckler']], { tags: ['Foe', 'Gun'] }),
  orc: foe('Orc', 20, 7, 2, {
    dagger, greatsword: priced('Greatsword', { dmg: 6 }),
  }, [['dagger', 'dagger'], ['greatsword']], { trait: 'toughSkin' }),

  janissaryBand: foe('Janissary Band', 19, 8, 3, {
    scimitar: priced('Scimitar', { dmg: 3 }), drumroll: action('Drumroll', 6, { buff: 1, trait: 'drumroll' }),
  }, [['drumroll'], ['scimitar', 'scimitar']]),
  hauntedArmour: foe('Haunted Armour', 24, 9, 3, {
    swing: priced('Great swing', { dmg: 7 }), clank: priced('Clank', { parry: 3 }),
  }, [['swing'], ['clank']], { trait: 'hollow', armour: 1 }),
  dancingBear: foe('Dancing Bear', 22, 8, 3, {
    maul: priced('Maul', { dmg: 4 }), twirl: priced('Twirl', { push: 1 }),
  }, [['maul', 'twirl']], { trait: 'waltz', injuredPattern: ['twirl', 'twirl', 'twirl'] }),
  werewolf: foe('Werewolf', 19, 8, 3, {
    claw: priced('Claw', { dmg: 3 }), howl: action('Howl', 4, { buff: 1, trait: 'howl' }),
  }, [['claw', 'howl'], ['claw', 'claw']]),
  shinyKnight: foe('Shiny Knight', 20, 9, 3, {
    shiv, halberd, plate: priced('Plate armor', { parry: 3 }),
    dagger, longSword: priced('Long sword', { dmg: 3 }), roundShield,
  }, null, { sets: [
    [['shiv', 'halberd'], ['plate', 'shiv']],
    [['dagger', 'longSword'], ['roundShield', 'longSword']],
  ] }),

  captain: foe('Captain', 59, 22, null, {
    halberd: priced('Halberd', { dmg: 6 }), pikeWall: priced('Pike wall', { parry: 3 }),
    shove: priced('Shove', { push: 2 }),
  }, [['halberd'], ['shove', 'shove'], ['halberd'], ['pikeWall']], { trait: 'pikeWall' }),
  rivalStoryteller: foe('Rival Storyteller', 69, 25, null, {
    rapier, objection: action('Objection!', 5, { replace: 1, trait: 'objection' }),
  }, [['objection', 'rapier'], ['rapier', 'rapier']], { trait: 'objection' }),
  dragon: foe('The Dragon', 59, 24, null, {
    breath: priced('Fire breath', { dmg: 8 }), tail: priced('Tail swipe', { push: 3 }),
    claw: priced('Claw', { dmg: 3 }),
  }, [['breath'], ['tail']], { trait: 'enrage', injuredPattern: ['claw', 'claw'] }),
  marshWitch: foe('The Marsh Witch', 43, 23, null, {
    hex: action('Hex', 2, { hex: true, trait: 'hex' }),
    sting: priced('Sting', { dmg: 2 }), brew: action('Brew', 2, { heal: 3 }),
  }, [['hex', 'sting', 'sting', 'brew'], ['sting', 'sting', 'sting']], { trait: 'hex' }),
  dukesGuard: foe("The Duke's Guard", 17, 0, null, {
    halberd, roundShield,
  }, [['halberd'], ['roundShield']], { trait: 'twoPhases', phaseOnly: true }),
  grandDuke: foe('The Grand Duke', 32, 20, null, {
    rapier, execution: priced('Off with his head!', { dmg: 8 }),
  }, [['rapier', 'rapier'], ['execution']], { trait: 'twoPhases', guard: 'dukesGuard' }),
}

const card = (name, tags, modifiers = {}) => ({ name, tags, modifiers })
export const CARDS = {
  what: {
    fight: card('Fight', ['Combat'], { turnLimit: 6 }),
    duel: card('Duel', ['Combat'], { winRep: 1 }),
    ambush: card('Ambush', ['Combat'], { firstTurnAdvance: 2 }),
    brawl: card('Brawl', ['Combat'], { push: 1, lootOffers: 3 }),
    chase: card('Chase', ['Combat'], { survive: 4, enemyBonus: 1 }),
    rest: card('Rest', ['Rest'], { heal: 6 }),
    market: card('Market', ['Market']),
  },
  who: Object.fromEntries(Object.entries(FOES).filter(([, foe]) => !foe.phaseOnly).map(([id, foe]) => [
    id, { ...card(foe.name, foe.tags), boss: !!foe.boss },
  ])),
  when: {
    morning: card('Morning', ['Light']),
    afternoon: card('Afternoon', ['Light']),
    night: card('Night', ['Dark']),
    coolBreeze: card('Cool Breeze', ['Light'], { timelineLength: 12 }),
    fullMoon: card('Full Moon', ['Dark'], { foeDamage: { wolves: 2, werewolf: 2 }, discount: 1 }),
    thunderstorm: card('Thunderstorm', ['Dark'], { misfire: 'Gun', timelineLength: 9 }),
    siesta: card('Siesta', ['Light'], { firstDelay: 2 }),
    carnival: card('Carnival', ['Light'], { attackPenalty: 1, requestExtra: 1 }),
    sundayMass: card('Sunday Mass', ['Light'], { lieExtra: 1, honestRep: 2 }),
    hangoverDawn: card('Hangover Dawn', ['Light'], { handSize: 4 }),
  },
  where: {
    forest: card('Forest', ['Outdoor'], { foeDamage: { goblins: 1, wolves: 1 } }),
    cave: card('Cave', ['Indoor', 'Harsh'], { foeDamage: { goblins: 1 }, tagDamage: { Gun: -1 } }),
    marsh: card('Marsh', ['Outdoor', 'Harsh'], { timelineLength: 8 }),
    tavern: card('Tavern', ['Indoor', 'Cozy'], { foeDamage: { orc: -1 }, restHeal: 4 }),
    narrowBridge: card('Narrow Bridge', ['Outdoor'], { fall: 3 }),
    monasteryCellar: card('Monastery Cellar', ['Indoor', 'Cozy'], { healBonus: 2, foeHp: { drunkFriar: 3 } }),
    pirateShip: card('Pirate Ship', ['Outdoor'], { rock: 1 }),
    royalCourt: card('Royal Court', ['Indoor'], { lieMultiplier: 2, requestMultiplier: 2 }),
    graveyard: card('Graveyard', ['Outdoor', 'Dark'], { foeHp: { hauntedArmour: 5 } }),
    villageFair: card('Village Fair', ['Outdoor'], { winRep: 1 }),
    battlefield: card('Battlefield', ['Outdoor', 'Harsh'], { lootOffers: 3 }),
    windmill: card('Windmill', ['Indoor'], { timelineLength: 9, push: 1 }),
  },
}

export function modifiers(event) {
  return ['what', 'when', 'where'].map(deck => CARDS[deck][event[deck]].modifiers)
}

export const REQUESTS = {
  night: { name: 'A fight at Night', match: { when: 'night' } },
  duel: { name: 'A Duel', match: { what: 'duel' } },
  tavern: { name: 'Something in the Tavern', match: { where: 'tavern' } },
  orc: { name: 'An Orc!', match: { who: 'orc' } },
  moonWolves: { name: 'Wolves under a Full Moon', match: { who: 'wolves', when: 'fullMoon' } },
  cannon: { name: 'A Cannon!', use: 'cannonBoot' },
  dragon: { name: 'A Dragon!', use: 'dragonFriend' },
  pirateShip: { name: 'A fight on a Pirate Ship', match: { where: 'pirateShip' } },
  honest: { name: 'An honest fight', honest: true },
  oneTurn: { name: 'Win in one turn', turns: 1 },
  taxCollector: { name: 'Beat the Tax Collector', match: { who: 'taxCollector' } },
  royalCourt: { name: 'Something at the Royal Court', match: { where: 'royalCourt' } },
}
