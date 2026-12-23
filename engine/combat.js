import { CARDS, FOES, ITEMS, RULES, cardAction, inventory, modifiers } from './data.js?v=1798012890'
import { createRng } from './rng.js?v=1798012890'

export function timelineLength(event) {
  const lengths = modifiers(event).map(m => m.timelineLength).filter(Boolean)
  return lengths.length ? Math.min(...lengths) : RULES.timelineLength
}

// Independent turn streams keep previews, saves and rewinds deterministic.
function turnRng(combat, stream) {
  return createRng(combat.seed + Math.imul(4 * combat.turn + stream, 0x9e3779b9))
}

function maxFoeHp(event, id) {
  return FOES[id].hp + (CARDS.where[event.where].modifiers.foeHp?.[id] ?? 0)
}

function freshFoe(combat, id) {
  const maxHp = maxFoeHp(combat.event, id)
  const { sets } = FOES[id]
  const traits = { bonus: 0 }
  if (sets) traits.set = turnRng(combat, 3).int(0, sets.length - 1)
  return { id, hp: maxHp, maxHp, weaken: 0, traits }
}

function foeActions(combat) {
  const { event, foe, turn, patternStartTurn, L } = combat
  const enemy = FOES[foe.id]
  const { actions, trait, injuredPattern } = enemy
  const pattern = enemy.sets?.[foe.traits.set] ?? enemy.pattern
  let ids = pattern[(turn - patternStartTurn) % pattern.length]
  if (trait === 'stagger') ids = turnRng(combat, 1).shuffle(ids)
  if (injuredPattern && foe.hp * 2 < foe.maxHp) ids = injuredPattern

  const [what, when, where] = modifiers(event)
  const advance = turn === 1 ? what.firstTurnAdvance ?? 0 : 0
  let time = (turn % 2 ? -1 : 1) * (where.rock ?? 0) - advance
  const plan = []
  for (const [i, id] of ids.entries()) {
    const action = actions[id]
    time += action.tu
    const offset = i === 0 ? (when.firstDelay ?? 0) - (enemy.firstAdvance ?? 0) : 0
    const t = Math.max(1, time + offset)
    if (t <= L) plan.push({ action, t })
  }
  return plan
}

function revealPlan(combat) {
  const { when, where } = combat.event
  const plan = foeActions(combat)
  const dark = CARDS.when[when].tags.includes('Dark') || CARDS.where[where].tags.includes('Dark')
  return dark ? plan.map(({ t }) => ({ t, hidden: true })) : plan
}

// Snapshot only the current turn. Never link to an earlier snapshot.
export function checkpoint(combat) {
  const { snapshot, ...start } = combat
  return { ...start, snapshot: start }
}

function deal(combat, bonus = 0) {
  const rng = turnRng(combat, 0)
  const count = (CARDS.when[combat.event.when].modifiers.handSize ?? RULES.handSize) + bonus
  let draw = [...combat.draw]
  let discard = combat.discard
  const hand = []
  while (hand.length < count && (draw.length || discard.length)) {
    if (!draw.length) {
      draw = rng.shuffle(discard)
      discard = []
    }
    hand.push(draw.pop())
  }
  return checkpoint({ ...combat, hand, draw, discard, foePlan: revealPlan(combat) })
}

export function startCombat(event, player, seed = 0) {
  const { cards, deck } = player.deck ? player : inventory(player.items)
  return deal({
    seed, event: { ...event }, turn: 1, patternStartTurn: 1, L: timelineLength(event),
    foe: freshFoe({ seed, turn: 1, event }, FOES[event.who].guard ?? event.who),
    enemyBonus: player.step >= 5 && player.step < RULES.bossStep ? RULES.lateDamage : 0,
    player: { hp: player.hp, maxHp: player.maxHp ?? RULES.maxHp, rep: player.rep ?? RULES.startingRep, weaken: 0 },
    cards, draw: createRng(seed).shuffle(deck), discard: [], exhausted: [],
    playerPlan: [], parries: [], log: [], over: null,
  })
}

function requirePlanning(combat) {
  if (combat.over) throw new Error('Combat has ended')
}

export function placeAction(combat, uid) {
  requirePlanning(combat)
  if (!combat.hand.includes(uid)) throw new Error('Card is not in hand')
  const t = (combat.playerPlan.at(-1)?.t ?? 0) + cardAction(combat, uid).tu
  if (t > combat.L) throw new Error('Action exceeds the timeline length')
  return {
    ...combat, hand: combat.hand.filter(card => card !== uid),
    playerPlan: [...combat.playerPlan, { uid, t }],
  }
}

export function removeAction(combat, index) {
  requirePlanning(combat)
  const removed = combat.playerPlan[index]
  if (!Number.isInteger(index) || !removed) throw new Error('Invalid action index')
  const cost = cardAction(combat, removed.uid).tu
  const playerPlan = combat.playerPlan.filter((_, i) => i !== index)
    .map((entry, i) => i < index ? entry : { ...entry, t: entry.t - cost })
  return { ...combat, playerPlan, hand: [...combat.hand, removed.uid] }
}

export function swapCard(combat, deck, id) {
  requirePlanning(combat)
  const event = { ...combat.event, [deck]: id }
  const foe = deck === 'who' ? freshFoe({ ...combat, event }, id) : combat.foe
  const maxHp = maxFoeHp(event, foe.id)
  const hp = Math.ceil(combat.foe.hp * maxHp / combat.foe.maxHp)
  const next = {
    ...combat, event, L: timelineLength(event),
    hand: [...combat.hand, ...combat.playerPlan.map(entry => entry.uid)], playerPlan: [],
    foe: { ...foe, hp, maxHp },
  }
  if (deck === 'who') next.patternStartTurn = combat.turn
  return { ...next, foePlan: revealPlan(next) }
}

const priority = { parry: 0, push: 1, attack: 2 }
const keywords = ['parry', 'push', 'dmg', 'heal', 'next', 'draw', 'weaken', 'wait', 'buff', 'repLoss', 'replace', 'hex']

function entryFor(who, t, action, uid = null) {
  const effects = keywords.filter(key => key in action).map(key => key === 'dmg' ? 'attack' : key)
  return { who, t, action, uid, kind: effects[0], remaining: effects.slice(1) }
}

function order(a, b) {
  return a.t - b.t || (priority[a.kind] ?? 3) - (priority[b.kind] ?? 3)
    || Number(a.who === 'foe') - Number(b.who === 'foe')
}

function eventFor({ who, t, kind, action, uid }) {
  const event = {
    t, who, kind, action: action.name, value: action[kind === 'attack' ? 'dmg' : kind],
    absorbed: 0, damage: 0, cancelled: false, fell: false,
  }
  if (uid) event.card = uid
  if (action.trait) event.trait = action.trait
  return event
}

function attackValue(combat, entry, actor, bonus) {
  const [what, when, where] = modifiers(combat.event)
  const { foe } = combat
  const fromFoe = entry.who === 'foe'
  const tags = fromFoe ? entry.action.tags ?? FOES[foe.id].tags : ITEMS[combat.cards[entry.uid].item]?.tags ?? []
  if (tags.includes(when.misfire)) return 0
  let value = entry.action.dmg + bonus
  if (fromFoe) {
    value += actor.traits.bonus + (what.enemyBonus ?? 0) + combat.enemyBonus
      + (when.foeDamage?.[foe.id] ?? 0) + (where.foeDamage?.[foe.id] ?? 0)
  }
  for (const tag of tags) value += where.tagDamage?.[tag] ?? 0
  if (when.attackPenalty) value = Math.max(1, value - when.attackPenalty)
  return Math.max(0, value - actor.weaken - (fromFoe ? 0 : FOES[foe.id].armour ?? 0))
}

function hurt(target, amount) {
  const lost = Math.min(amount, target.hp)
  target.hp -= lost
  return lost
}

function strike(event, target, windows, skin) {
  for (const window of windows) {
    if (event.t > window.t + window.w) continue
    const caught = Math.min(window.left, event.value - event.absorbed)
    window.left -= caught
    event.absorbed += caught
  }
  if (skin && event.value > event.absorbed) {
    event.trait = 'toughSkin'
    event.absorbed++
  }
  event.damage = hurt(target, event.value - event.absorbed)
}

function delay(pending, event, target, limit, fall, events) {
  return pending.filter(entry => {
    if (entry.who === event.who || entry.started) return true
    entry.t += event.value
    if (entry.t <= limit) return true
    const cancelled = { ...eventFor(entry), t: event.t, cancelled: true, fell: !!fall }
    if (fall) cancelled.damage = hurt(target, fall)
    events.push(cancelled)
    return false
  })
}

function outcome(combat, player, foe) {
  const [what] = modifiers(combat.event)
  if (!player.hp || !player.rep) return 'lose'
  if (!foe.hp || combat.turn >= what.survive) return 'win'
  const limit = Math.min(RULES.maxTurns, what.turnLimit ?? RULES.maxTurns, FOES[foe.id].turnLimit ?? RULES.maxTurns)
  return combat.turn >= limit ? 'fled' : null
}

export function resolveTurn(combat) {
  requirePlanning(combat)
  const [what] = modifiers(combat.event)
  const player = { ...combat.player }
  let foe = { ...combat.foe, traits: { ...combat.foe.traits } }
  const enemy = FOES[foe.id]
  let skin = enemy.trait === 'toughSkin'
  const windows = { player: [], foe: [] }
  const events = []
  const draw = [...combat.draw]
  const dealt = new Set([...combat.hand, ...combat.playerPlan.map(e => e.uid)])
  const used = new Set()
  const rng = turnRng(combat, 2)
  let extraDraw = 0
  let nextBonus = 0
  let attacked = false
  let parried = false
  let pending = [
    ...combat.playerPlan.map(({ uid, t }) => entryFor('player', t, cardAction(combat, uid), uid)),
    ...foeActions(combat).map(({ action, t }) => entryFor('foe', t, action)),
  ]

  while (pending.length && player.hp && player.rep && foe.hp) {
    pending.sort(order)
    const where = CARDS.where[combat.event.where].modifiers
    const entry = pending.shift()
    const { action, t, who, kind, uid, remaining } = entry
    const other = who === 'player' ? 'foe' : 'player'
    const actor = who === 'player' ? player : foe
    const target = who === 'player' ? foe : player
    const event = eventFor(entry)
    events.push(event)
    if (uid) used.add(uid)

    // Once a card triggers, its other same-TU effects cannot be pushed apart.
    if (remaining.length) pending.push({ ...entry, kind: remaining[0], remaining: remaining.slice(1), started: true })
    if (kind === 'parry') {
      const w = action.w ?? RULES.parryWindow
      event.parry = { t, w, n: event.value }
      windows[who].push({ t, w, left: event.value })
    } else if (kind === 'push') {
      event.value += (what.push ?? 0) + (where.push ?? 0)
      pending = delay(pending, event, target, combat.L, where.fall, events)
    } else if (kind === 'attack') {
      const bonus = who === 'player' ? nextBonus + (attacked ? 0 : action.first ?? 0)
        + (parried ? action.riposte ?? 0 : 0) : 0
      event.value = attackValue(combat, entry, actor, bonus)
      actor.weaken = 0
      strike(event, target, windows[other], who === 'player' && skin)
      if (event.trait === 'toughSkin') skin = false
      if (who === 'foe') {
        attacked = true
        if (event.absorbed) parried = true
      } else {
        nextBonus = 0
        if (action.hits && !entry.repeat) {
          const last = action.hits === 'remaining' ? combat.L : Math.min(combat.L, t + action.hits - 1)
          for (let time = t + 1; time <= last; time++) pending.push({ ...entry, t: time, repeat: true })
        }
      }
    } else if (kind === 'hex') {
      const deck = rng.pick(['when', 'where'])
      const from = combat.event[deck]
      const to = rng.pick(Object.keys(CARDS[deck]).filter(id => id !== from))
      Object.assign(event, { deck, from, to })
      const changed = { ...combat.event, [deck]: to }
      combat = { ...combat, event: changed, L: timelineLength(changed) }
      // Existing triggers keep their times, but a shorter timeline can cut them off.
      pending = pending.filter(e => {
        if (e.t <= combat.L) return true
        events.push({ ...eventFor(e), t, cancelled: true })
        return false
      })
    } else if (kind === 'heal') {
      if (who === 'player') event.value += where.healBonus ?? 0
      actor.hp = Math.min(actor.maxHp, actor.hp + event.value)
    } else if (kind === 'draw') extraDraw += event.value
    else if (kind === 'next') nextBonus += event.value
    else if (kind === 'weaken') target.weaken += event.value
    else if (kind === 'repLoss') target.rep = Math.max(0, target.rep - event.value)
    else if (kind === 'buff') actor.traits.bonus += event.value
    else if (kind === 'replace' && draw.length) {
      const index = pending.findIndex(e => e.uid && !e.started && !e.repeat)
      if (index >= 0) {
        const original = pending[index]
        const slot = rng.int(0, draw.length - 1)
        const replacement = draw[slot]
        draw[slot] = original.uid
        dealt.delete(original.uid)
        dealt.add(replacement)
        pending[index] = entryFor('player', original.t, cardAction(combat, replacement), replacement)
        event.replaced = original.uid
        event.replacement = replacement
      }
    }
    if (enemy.trait === 'waltz' && foe.hp * 2 < foe.maxHp) {
      for (const e of pending) {
        if (e.who === 'foe' && e.kind === 'attack') {
          Object.assign(e, entryFor('foe', e.t, enemy.actions[enemy.injuredPattern[0]]))
        }
      }
    }
  }

  // Keep the boss WHO for fame, lies and history. The Duke starts next turn.
  if (!foe.hp && enemy.phaseOnly) {
    events.push({ kind: 'phase', from: foe.id, to: combat.event.who, t: events.at(-1).t, who: 'foe' })
    foe = freshFoe(combat, combat.event.who)
    combat = { ...combat, patternStartTurn: combat.turn + 1 }
  }

  const exhausted = [...combat.exhausted]
  const discard = [...combat.discard]
  for (const uid of dealt) {
    if (used.has(uid) && cardAction(combat, uid).exhaust) exhausted.push(uid)
    else discard.push(uid)
  }
  const over = outcome(combat, player, foe)
  const next = {
    ...combat, player, foe, over, draw, exhausted, discard, hand: [],
    turn: combat.turn + Number(!over), playerPlan: [], foePlan: [], parries: [],
    log: [...combat.log, ...events],
  }
  return { combat: over ? next : deal(next, extraDraw), events }
}
