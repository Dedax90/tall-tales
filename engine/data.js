export const RULES = {
  maxHp: 26, startingRep: 10, maxRep: 10, startingItems: 3, inventorySize: 5,
  timelineLength: 10, maxTurns: 10, handSize: 5, parryWindow: 3,
  roadOffers: 3, bossStep: 7, bossWhat: 'duel', lootOffers: 2, marketOffers: 3,
  lieCost: 1, retellExtra: 1, retellLethalExtra: 4, honestRep: 1, requestCount: 3, requestRep: 1,
  // Score = applause: fame of beaten foes + requests + boasts, plus credibility left.
  requestApplause: 10, boastApplause: 3, repScore: 2, deadFactor: 0.5,
  // The tale escalates: later foes hit harder and last longer.
  escalation: [{ from: 3, dmg: 1, hp: 1.35 }, { from: 5, dmg: 2, hp: 1.7 }],
}

// Keys are shared by player cards and foe actions. The first effect is the
// number improved by sharpening.
const action = (name, tu, effects) => ({ name, tu, ...effects })

export const ACTIONS = {
  quickStab: action('Quick Stab', 2, { dmg: 1, first: 1 }),
  throw: action('Throw', 3, { dmg: 3, exhaust: true }),
  heavySwing: action('Heavy Swing', 7, { dmg: 5 }),
  pommel: action('Pommel', 2, { dmg: 1, push: 1 }),
  parry: action('Parry', 2, { parry: 3, w: 3 }),
  shieldBash: action('Shield Bash', 3, { dmg: 2 }),
  blind: action('Blind', 3, { push: 2 }),
  sneezeBomb: action('Sneeze-bomb', 2, { weaken: 2 }),
  swig: action('Swig', 2, { heal: 2 }),
  dutchCourage: action('Dutch Courage', 1, { next: 3 }),
  shot: action('Shot', 8, { dmg: 6 }),
  reload: action('Reload', 2, { draw: 1 }),
  hook: action('Hook', 5, { dmg: 3, push: 1 }),
  keepAway: action('Keep Away', 2, { push: 2 }),
  wall: action('Wall', 4, { parry: 5, w: 5 }),
  brace: action('Brace', 1, { parry: 2, w: 2 }),
  taunt: action('Taunt', 4, { push: 3 }),
  headsOrTails: action('Heads or Tails', 1, { draw: 2 }),
  lunge: action('Lunge', 3, { dmg: 2, first: 2 }),
  riposte: action('Riposte', 3, { dmg: 1, riposte: 4 }),
  duck: action('Duck', 1, { parry: 2, w: 2 }),
  headbutt: action('Headbutt', 3, { dmg: 2, push: 1 }),
  hurl: action('Hurl', 5, { dmg: 4 }),
  hideBehindIt: action('Hide Behind It', 3, { parry: 3, w: 4 }),
  ballad: action('Ballad', 3, { push: 2 }),
  smashLute: action('Smash the Lute', 3, { dmg: 5, exhaust: true }),
  wail: action('Wail', 5, { push: 3, weaken: 1 }),
  chicken: action('Chicken!', 2, { push: 2, weaken: 1 }),
  peck: action('Peck', 1, { dmg: 1 }),
  riggedRoll: action('Rigged Roll', 1, { draw: 2 }),
  cheat: action('Cheat', 1, { next: 2 }),
  poke: action('Poke', 1, { dmg: 1, first: 1 }),
  slap: action('Slap', 2, { dmg: 2 }),
  barrel: action('Barrel', 4, { dmg: 4, exhaust: true }),
  miracle: action('Miracle', 3, { heal: 4, exhaust: true }),
  blessing: action('Blessing', 1, { next: 2 }),
  trip: action('Trip', 5, { push: 4 }),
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

const FAME = {goblins: 5, orc: 7, wolves: 4, gnomeGunner: 5, highwayman: 6, drunkFriar: 6, taxCollector: 5, janissaryBand: 8, hauntedArmour: 9, giantGoose: 4, plagueDoctor: 7, dancingBear: 8, werewolf: 8, captain: 20, rivalStoryteller: 20}
function foe(name, hp, actions, pattern, extra = {}) {
  return { name, hp, tags: ['Foe'], actions, pattern, ...extra }
}

export const FOES = Object.fromEntries(Object.entries({
  goblins: foe('Goblins', 10, {
    stab: action('Stab', 4, { dmg: 2 }), cover: action('Cover', 3, { parry: 2 }),
  }, [['stab', 'stab'], ['cover', 'stab']]),
  orc: foe('Orc', 15, {
    smash: action('Smash', 7, { dmg: 5 }), grunt: action('Grunt', 3, { parry: 2 }),
  }, [['grunt', 'smash'], ['smash']]),
  wolves: foe('Wolves', 8, {
    bite: action('Bite', 2, { dmg: 1 }),
  }, [['bite', 'bite', 'bite', 'bite'], ['bite', 'bite', 'bite']]),
  gnomeGunner: foe('Gnome Gunner', 9, {
    shot: action('Shot', 6, { dmg: 4 }), reload: action('Reload', 3, { wait: 0 }),
  }, [['reload', 'shot'], ['shot']], { tags: ['Foe', 'Gun'] }),
  highwayman: foe('Highwayman', 12, {
    slash: action('Slash', 5, { dmg: 3 }), feint: action('Feint', 3, { push: 2 }),
  }, [['feint', 'slash'], ['slash', 'slash']]),
  drunkFriar: foe('Drunk Friar', 12, {
    bottle: action('Bottle', 4, { dmg: 3 }), sermon: action('Sermon', 3, { push: 2 }),
    swig: action('Swig', 2, { heal: 2 }),
  }, [['bottle', 'sermon', 'swig']], { trait: 'stagger' }),
  taxCollector: foe('Tax Collector', 10, {
    ledger: action('Ledger', 3, { dmg: 1 }), levy: action('Levy', 5, { repLoss: 1, trait: 'levy' }),
  }, [['ledger', 'levy']], { turnLimit: 4 }),
  janissaryBand: foe('Janissary Band', 14, {
    scimitar: action('Scimitar', 5, { dmg: 3 }), drumroll: action('Drumroll', 6, { buff: 1, trait: 'drumroll' }),
  }, [['drumroll'], ['scimitar', 'scimitar']]),
  hauntedArmour: foe('Haunted Armour', 18, {
    swing: action('Great swing', 8, { dmg: 7 }), clank: action('Clank', 4, { parry: 3 }),
  }, [['swing'], ['clank', 'swing']], { trait: 'hollow', armour: 1 }),
  giantGoose: foe('Giant Goose', 9, {
    honk: action('Honk', 1, { push: 1, trait: 'honk' }), peck: action('Peck', 2, { dmg: 2 }),
  }, [['honk', 'peck', 'peck', 'peck']]),
  plagueDoctor: foe('Plague Doctor', 13, {
    scalpel: action('Scalpel', 3, { dmg: 2 }), leeches: action('Leeches', 4, { heal: 3 }),
    miasma: action('Miasma', 3, { weaken: 2, trait: 'miasma' }),
  }, [['scalpel', 'leeches', 'miasma']]),
  dancingBear: foe('Dancing Bear', 16, {
    maul: action('Maul', 5, { dmg: 4 }), twirl: action('Twirl', 2, { push: 1 }),
  }, [['maul', 'twirl']], { trait: 'waltz', injuredPattern: ['twirl', 'twirl', 'twirl', 'twirl', 'twirl'] }),
  werewolf: foe('Werewolf', 14, {
    claw: action('Claw', 3, { dmg: 3 }), howl: action('Howl', 4, { buff: 1, trait: 'howl' }),
  }, [['claw', 'howl', 'claw']]),
  captain: foe('Captain', 30, {
    halberd: action('Halberd', 8, { dmg: 6 }), pikeWall: action('Pike wall', 4, { parry: 3 }),
    shove: action('Shove', 2, { push: 2 }),
  }, [['shove', 'halberd'], ['pikeWall', 'halberd'], ['shove', 'shove', 'pikeWall']], { boss: true }),
  rivalStoryteller: foe('Rival Storyteller', 26, {
    rapier: action('Rapier', 4, { dmg: 3 }), objection: action('Objection!', 5, { replace: 1, trait: 'objection' }),
  }, [['objection', 'rapier'], ['rapier', 'objection']], { boss: true }),
}).map(([id, f]) => [id, { ...f, fame: FAME[id] }]))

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
  who: Object.fromEntries(Object.entries(FOES).map(([id, foe]) => [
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

export function escalation(step = 1) {
  return RULES.escalation.filter(e => step >= e.from).at(-1) ?? { dmg: 0, hp: 1 }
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
