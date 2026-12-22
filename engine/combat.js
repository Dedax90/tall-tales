import { CARDS, FOES, ITEMS, RULES } from './data.js?v=1797939208'
import { createRng } from './rng.js?v=1797939208'

const priority = { block: 0, push: 1, attack: 2, wait: 3 }

export function timelineLength(event) {
  return CARDS.where[event.where].modifiers.timelineLength
    ?? CARDS.when[event.when].modifiers.timelineLength
    ?? RULES.timelineLength
}

function foeActions(combat) {
  const { event, foe, turn, patternStartTurn, L } = combat
  const { actions, pattern } = FOES[foe.id]
  const intent = pattern[(turn - patternStartTurn) % pattern.length]
  const advance = turn === 1 ? CARDS.what[event.what].modifiers.firstTurnAdvance ?? 0 : 0
  let total = 0
  const plan = []
  for (const id of intent) {
    const action = actions[id]
    total += action.tu
    if (total > L) break
    plan.push({ action, t: Math.max(1, total - advance) })
  }
  return plan
}

function revealPlan(combat) {
  const plan = foeActions(combat)
  const { hideIntents } = CARDS.when[combat.event.when].modifiers
  return hideIntents ? plan.map(({ t }) => ({ t, hidden: true })) : plan
}

export function startCombat(event, player, seed) {
  const { hp } = FOES[event.who]
  const combat = {
    event: { ...event },
    turn: 1,
    patternStartTurn: 1,
    L: timelineLength(event),
    foe: { id: event.who, hp, maxHp: hp, block: 0 },
    player: { hp: player.hp, block: 0 },
    items: [...player.items],
    foePlan: [],
    playerPlan: [],
    log: [],
    over: null,
    lie: null,
  }
  return { ...combat, foePlan: revealPlan(combat) }
}

function requirePlanning(combat) {
  if (combat.over) throw new Error('Combat has ended')
}

export function placeAction(combat, itemId) {
  requirePlanning(combat)
  if (!combat.items.includes(itemId)) throw new Error('Item is not in the inventory')
  const { action } = ITEMS[itemId]
  const t = (combat.playerPlan.at(-1)?.t ?? 0) + action.tu
  if (t > combat.L) throw new Error('Action exceeds the timeline length')
  return { ...combat, playerPlan: [...combat.playerPlan, { itemId, action, t }] }
}

export function removeAction(combat, index) {
  requirePlanning(combat)
  const removed = combat.playerPlan[index]
  if (!Number.isInteger(index) || !removed) throw new Error('Invalid action index')
  const playerPlan = combat.playerPlan
    .filter((_, i) => i !== index)
    .map((entry, i) => i < index ? entry : { ...entry, t: entry.t - removed.action.tu })
  return { ...combat, playerPlan }
}

function attackDamage(combat, entry) {
  const { foeDamage, tagDamage } = CARDS.where[combat.event.where].modifiers
  const fromFoe = entry.who === 'foe'
  const source = fromFoe ? FOES[combat.foe.id] : ITEMS[entry.itemId]
  const bonus = fromFoe ? foeDamage?.[combat.foe.id] ?? 0 : 0
  const tagBonus = source.tags.reduce((sum, tag) => sum + (tagDamage?.[tag] ?? 0), 0)
  return Math.max(0, entry.action.value + bonus + tagBonus)
}

function sortActions(a, b) {
  return a.t - b.t || priority[a.kind] - priority[b.kind]
    || Number(a.who === 'foe') - Number(b.who === 'foe') || a.index - b.index
}

export function resolveTurn(combat) {
  requirePlanning(combat)
  const player = { ...combat.player }
  const foe = { ...combat.foe }
  const events = []
  const queue = (plan, who) => plan.map((entry, index) => ({
    ...entry, who, index, kind: entry.action.push ? 'push' : entry.action.kind,
  }))
  let pending = [...queue(combat.playerPlan, 'player'), ...queue(foeActions(combat), 'foe')]

  while (pending.length && player.hp > 0 && foe.hp > 0) {
    pending.sort(sortActions)
    const entry = pending.shift()
    const { action, t, who, kind } = entry
    const actor = who === 'player' ? player : foe
    const target = who === 'player' ? foe : player
    const event = { t, who, kind, value: action.value, action: action.name }

    if (kind === 'block') actor.block += action.value
    if (kind === 'push') {
      event.value = action.push ?? action.value
      pending = pending
        .map(next => next.who === who || next.started ? next : { ...next, t: next.t + event.value })
        .filter(next => next.t <= combat.L)
      // Hook starts in the push phase and deals its damage in the attack phase.
      if (action.push) pending.push({ ...entry, kind: action.kind, started: true })
    }
    if (kind === 'attack') {
      event.value = attackDamage(combat, entry)
      event.absorbed = Math.min(target.block, event.value)
      target.block -= event.absorbed
      const hpBefore = target.hp
      target.hp = Math.max(0, target.hp - (event.value - event.absorbed))
      event.damage = hpBefore - target.hp
    }
    events.push(event)
  }

  player.block = 0
  foe.block = 0
  const turnLimit = CARDS.what[combat.event.what].modifiers.turnLimit ?? RULES.maxTurns
  let over = null
  if (player.hp === 0) over = 'lose'
  else if (foe.hp === 0) over = 'win'
  else if (combat.turn === turnLimit) over = 'fled'

  const next = {
    ...combat, player, foe, over,
    turn: combat.turn + Number(over === null),
    playerPlan: [],
    foePlan: [],
    log: [...combat.log, ...events],
  }
  return { combat: over ? next : { ...next, foePlan: revealPlan(next) }, events }
}

export function swapCard(combat, event, deck, seed) {
  requirePlanning(combat)
  if (combat.lie) throw new Error('You can only lie once per event')
  if (!['who', 'when', 'where'].includes(deck)) throw new Error('That deck cannot be swapped')
  if (deck === 'who' && CARDS.who[event.who].boss) throw new Error('The boss cannot be swapped')

  const candidates = Object.keys(CARDS[deck]).filter(id => id !== event[deck] && !CARDS[deck][id].boss)
  const updatedEvent = { ...event, [deck]: createRng(seed).pick(candidates) }
  const lie = { deck, from: event[deck], to: updatedEvent[deck] }
  const next = {
    ...combat, event: updatedEvent, L: timelineLength(updatedEvent), playerPlan: [], lie,
  }
  if (deck === 'who') {
    const { hp, maxHp } = combat.foe
    const id = updatedEvent.who
    const newMaxHp = FOES[id].hp
    next.foe = { id, hp: Math.max(1, Math.ceil(hp * newMaxHp / maxHp)), maxHp: newMaxHp, block: 0 }
    next.player = { ...combat.player, block: 0 }
    next.patternStartTurn = combat.turn
  }
  next.foePlan = revealPlan(next)
  return { combat: next, event: updatedEvent }
}
