import { CARDS, EXAGGERATIONS, FOES, ITEMS, REQUESTS, RULES, inventory, modifiers } from './data.js?v=1798012890'
import { createRng } from './rng.js?v=1798012890'
import { checkpoint, startCombat, placeAction, removeAction, resolveTurn, swapCard } from './combat.js?v=1798012890'

const itemPools = { starter: [], loot: [] }
for (const [id, item] of Object.entries(ITEMS)) itemPools[item.pool].push(id)
const roadFoes = Object.keys(CARDS.who).filter(id => !CARDS.who[id].boss)
const bosses = Object.keys(CARDS.who).filter(id => CARDS.who[id].boss)
const lieDecks = ['who', 'when', 'where']

function stepRng(run, stream) {
  return createRng(run.seed + Math.imul(run.step * 256 + stream, 0x9e3779b9))
}

function road(run, step) {
  const rng = stepRng({ ...run, step }, 0)
  const boss = step === RULES.bossStep
  const pool = boss ? rng.shuffle(bosses) : roadFoes.filter(id => FOES[id].tier === Math.ceil(step / 2))
  // The tale opens on the road: no resting before anything has happened.
  const whats = Object.keys(CARDS.what).filter(id => !(step === 1 && CARDS.what[id].tags.includes('Rest')))
  const offers = Array.from({ length: boss ? 2 : RULES.roadOffers }, (_, i) => {
    const what = boss ? RULES.bossWhat : rng.pick(whats)
    return {
      what, who: boss ? pool[i] : CARDS.what[what].tags.includes('Combat') ? rng.pick(pool) : null,
      when: rng.pick(Object.keys(CARDS.when)), where: rng.pick(Object.keys(CARDS.where)),
    }
  })
  return { ...run, step, phase: 'road', offers, current: null, loot: null, rewind: null, exaggeratedThisTurn: false }
}

export function newRun(seed) {
  const rng = createRng(seed)
  const items = rng.shuffle(itemPools.starter).slice(0, RULES.startingItems)
  const requests = rng.shuffle(Object.keys(REQUESTS)).slice(0, RULES.requestCount).map(id => ({ id, done: false }))
  return road({
    seed, hp: RULES.maxHp, maxHp: RULES.maxHp, rep: RULES.startingRep,
    ...inventory(items), requests, history: [], ending: null,
  }, 1)
}

function requirePhase(run, phase) {
  if (run.phase !== phase) throw new Error(`Action requires the ${phase} phase`)
}

function record(run, result, detail = {}) {
  const { event, changes = [] } = run.current
  const entry = {
    step: run.step, event, changes, lies: changes.filter(change => change.deck),
    result, hpAfter: run.hp, ...detail,
  }
  const cards = Object.fromEntries(run.deck.map(uid => [uid, run.cards[uid]]))
  return { ...run, cards, current: null, history: [...run.history, entry], exaggeratedThisTurn: false }
}

function itemOffers(run, count) {
  return stepRng(run, 2).shuffle(itemPools.loot.filter(id => !run.items.includes(id))).slice(0, count)
}

export function chooseOffer(run, i) {
  requirePhase(run, 'road')
  const event = run.offers[i]
  if (!Number.isInteger(i) || !event) throw new Error('Invalid offer index')
  const next = { ...run, offers: null, rewind: null, current: { event } }
  const { tags } = CARDS.what[event.what]
  if (tags.includes('Rest')) return { ...next, phase: 'rest' }
  if (tags.includes('Market')) return { ...next, phase: 'market', offers: itemOffers(run, RULES.marketOffers) }

  const combat = startCombat(event, run, stepRng(run, 1).int(0, 0xffffffff))
  return {
    ...next, phase: 'combat',
    current: { event, combat, changes: [], lies: [], turnStart: 0 },
  }
}

export function rest(run, choice) {
  requirePhase(run, 'rest')
  let next = run
  let detail
  if (choice === 'heal') {
    const [what, when, where] = modifiers(run.current.event)
    const heal = what.heal + (when.restHeal ?? 0) + (where.restHeal ?? 0)
    next = { ...run, hp: Math.min(run.maxHp, run.hp + heal) }
    detail = { healed: next.hp - run.hp }
  } else {
    const uid = choice?.sharpen
    if (!run.deck.includes(uid)) throw new Error('Choose a card in the deck')
    if (run.cards[uid].sharpened) throw new Error('Card already sharpened')
    const upgrade = choice.mode ?? 'value'
    if (!['value', 'tu'].includes(upgrade)) throw new Error('Invalid sharpen mode')
    const card = { ...run.cards[uid], sharpened: upgrade }
    next = { ...run, cards: { ...run.cards, [uid]: card } }
    detail = { sharpen: uid, item: card.item, upgrade }
  }
  return road(record(next, 'rest', detail), run.step + 1)
}

function equip(run, item, index) {
  const items = [...run.items]
  items[index] = item
  return { ...run, ...inventory(items, run.cards, index) }
}

export function market(run, giveItem, takeItem) {
  requirePhase(run, 'market')
  const slot = run.items.indexOf(giveItem)
  if (slot < 0 || !run.offers.includes(takeItem)) throw new Error('Invalid market swap')
  const next = equip(run, takeItem, slot)
  return road(record(next, 'market', { giveItem, takeItem }), run.step + 1)
}

export function takeLoot(run, itemId, replaceIndex) {
  requirePhase(run, 'loot')
  if (itemId === null) return road(run, run.step + 1)
  if (!run.loot.includes(itemId)) throw new Error('Item is not offered as loot')
  const slot = run.items.length < RULES.inventorySize ? run.items.length : replaceIndex
  if (!Number.isInteger(slot) || slot < 0 || slot >= RULES.inventorySize) {
    throw new Error('Choose an inventory slot to replace')
  }
  return road(equip(run, itemId, slot), run.step + 1)
}

function withCombat(run, combat) {
  return {
    ...run, hp: combat.player.hp, rep: combat.player.rep, cards: combat.cards, rewind: null,
    current: { ...run.current, combat, event: combat.event },
  }
}

export function place(run, uid) {
  requirePhase(run, 'combat')
  return withCombat(run, placeAction(run.current.combat, uid))
}

export function unplace(run, index) {
  requirePhase(run, 'combat')
  return withCombat(run, removeAction(run.current.combat, index))
}

function finish(run, ending) {
  return { ...run, phase: 'end', ending }
}

// Keep one bounded checkpoint even if resolution moved on to loot, the road
// or a terminal state. Planning and committing a new choice close this window.
function rewindPoint(run) {
  const { combat, changes, turnStart } = run.current
  return {
    combat: combat.snapshot, changes: changes.slice(0, turnStart), retold: !!run.current.retold,
    step: run.step, requests: run.requests, historyLength: run.history.length,
  }
}

function restore(run) {
  const { combat, changes, step, requests, historyLength, retold } = run.rewind
  return withCombat({
    ...run, phase: 'combat', step, requests, ending: null, offers: null, loot: null,
    history: run.history.slice(0, historyLength), exaggeratedThisTurn: false,
    current: { changes, lies: changes.filter(c => c.deck), turnStart: changes.length, retold },
  }, checkpoint(combat))
}

export function lieCost(run, rewind = run.phase !== 'combat') {
  const state = rewind ? run.rewind : run.current
  const [, when, where] = modifiers(state.combat.event)
  const count = state.changes.filter(change => change.deck).length
  return (RULES.lieCost + count + (when.lieExtra ?? 0)) * (where.lieMultiplier ?? 1)
    + (rewind ? RULES.retellExtra + (run.ending === 'dead' ? RULES.retellLethalExtra : 0) : 0)
}

// "No, wait…" — once per event, dearer when it saves your life.
export function canRetell(run) {
  return !!run.rewind && !run.rewind.retold && run.rewind.combat.player.rep >= lieCost(run, true)
}

export function lieOptions(run, deck) {
  if (!lieDecks.includes(deck)) throw new Error('That deck cannot be swapped')
  const state = run.phase === 'combat' ? run.current : run.rewind
  if (!state) return []
  const { event } = state.combat
  if (deck === 'who' && CARDS.who[event.who].boss) return []
  // Immediately after resolve the same two choices work for a new lie and
  // for Retell, even if the player changed this deck during the last turn.
  const pool = Object.keys(CARDS[deck]).filter(id =>
    id !== event[deck] && id !== run.rewind?.combat.event[deck] && (deck !== 'who' || FOES[id].tier === FOES[event.who].tier))
  const stream = 10 + lieDecks.indexOf(deck) + 3 * state.changes.length
  return stepRng({ ...run, step: run.rewind?.step ?? run.step }, stream).shuffle(pool).slice(0, 2)
}

function spend(run, combat, change, cost) {
  if (cost > run.rep) throw new Error('Not enough Reputation')
  const rep = run.rep - cost
  const next = withCombat(run, { ...combat, player: { ...combat.player, rep } })
  next.current.changes = [...run.current.changes, change]
  if (change.deck) next.current.lies = [...run.current.lies, change]
  else next.exaggeratedThisTurn = true
  return rep ? next : finish(record(next, 'lose'), 'booed')
}

function rewrite(run, deck, id, rewind) {
  if (!lieOptions(run, deck).includes(id)) throw new Error('Invalid lie option or protected boss')
  const cost = lieCost(run, rewind)
  const state = rewind ? restore(run) : run
  const { combat, event } = state.current
  const change = { deck, from: event[deck], to: id, retell: rewind, turn: combat.turn }
  const next = spend(state, swapCard(combat, deck, id), change, cost)
  if (rewind && next.phase === 'combat') {
    next.current.retold = true
    next.current.turnStart = next.current.changes.length
    next.current.combat = checkpoint(next.current.combat)
  }
  return next
}

export function lie(run, deck, cardId) {
  requirePhase(run, 'combat')
  return rewrite(run, deck, cardId, false)
}

export function retell(run, deck, cardId) {
  if (!canRetell(run)) throw new Error('Cannot retell this turn')
  return rewrite(run, deck, cardId, true)
}

export function exaggerateOptions(run) {
  if (run.phase !== 'combat' || run.exaggeratedThisTurn) return []
  return stepRng(run, 100 + run.current.combat.turn).shuffle(Object.keys(EXAGGERATIONS)).slice(0, 2)
}

export function exaggerateCost(run, id) {
  const [, when] = modifiers(run.current.event)
  return Math.max(1, EXAGGERATIONS[id].cost - (when.discount ?? 0))
}

export function exaggerate(run, id) {
  requirePhase(run, 'combat')
  if (!exaggerateOptions(run).includes(id)) throw new Error('Choose an offered exaggeration once per turn')
  const { combat } = run.current
  const uid = `extra-${combat.turn}-${id}`
  const cards = { ...run.cards, [uid]: { id, item: null, sharpened: false } }
  return spend(run, { ...combat, cards, hand: [...combat.hand, uid] },
    { exaggeration: id, turn: combat.turn }, exaggerateCost(run, id))
}

function victory(run) {
  const { combat, event, changes } = run.current
  const [what, when, where] = modifiers(event)
  const honest = !changes.length
  const used = new Set(combat.log.filter(e => e.card && !e.cancelled).map(e => run.cards[e.card].id))
  const fulfilled = []
  let requests = run.requests.map(request => {
    if (request.done) return request
    const { match = {}, use, honest: needsHonesty, turns } = REQUESTS[request.id]
    if (Object.entries(match).some(([deck, id]) => event[deck] !== id)
      || (use && !used.has(use)) || (needsHonesty && !honest) || (turns && turns !== combat.turn)) return request
    fulfilled.push(request.id)
    return { ...request, done: true }
  })
  // The tavern keeps asking: every fulfilled request is replaced by a new one.
  if (fulfilled.length) {
    const fresh = stepRng(run, 3).shuffle(Object.keys(REQUESTS).filter(id => !requests.some(r => r.id === id)))
    requests = [...requests, ...fresh.slice(0, fulfilled.length).map(id => ({ id, done: false }))]
  }
  const boasts = changes.filter(change => change.exaggeration).length
  const perRequest = RULES.requestApplause * (where.requestMultiplier ?? 1) + 5 * (when.requestExtra ?? 0)
  const applause = FOES[event.who].fame + fulfilled.length * perRequest + boasts * RULES.boastApplause
  const rep = Math.min(RULES.maxRep, run.rep + (what.winRep ?? 0) + (where.winRep ?? 0)
    + (honest ? when.honestRep ?? RULES.honestRep : 0) + fulfilled.length * RULES.requestRep)
  const next = record({ ...run, rep, requests }, 'win', { honest, fulfilled, turns: combat.turn, applause })
  if (CARDS.who[event.who].boss) return finish(next, 'win')
  const loot = itemOffers(run, what.lootOffers ?? where.lootOffers ?? RULES.lootOffers)
  return { ...next, phase: 'loot', loot }
}

export function resolve(run) {
  requirePhase(run, 'combat')
  const { combat, events } = resolveTurn(run.current.combat)
  let next = withCombat(run, combat)
  next.exaggeratedThisTurn = false
  if (combat.over === 'win') next = victory(next)
  else if (combat.over === 'lose') next = finish(record(next, 'lose'), next.hp ? 'booed' : 'dead')
  else if (combat.over === 'fled') {
    next = record(next, 'fled')
    next = CARDS.who[combat.event.who].boss ? finish(next, 'booed') : road(next, run.step + 1)
  } else next.current.turnStart = next.current.changes.length
  return { run: { ...next, rewind: rewindPoint(run) }, events }
}

function narrate(entry) {
  const { event, changes, result } = entry
  const original = { ...event }
  for (const change of [...changes].reverse()) if (change.deck) original[change.deck] = change.from
  const where = CARDS.where[original.where].name
  const when = CARDS.when[original.when].name
  if (result === 'rest') return entry.sharpen
    ? `At the ${where}, I sharpened my ${ITEMS[entry.item].name}.`
    : `At the ${where}, I rested and recovered ${entry.healed} HP.`
  if (result === 'market') return `At the ${where}, I traded my ${ITEMS[entry.giveItem].name} for a ${ITEMS[entry.takeItem].name}.`
  const name = CARDS.who[original.who].name
  const opponent = original.who === 'grandDuke' ? "the Grand Duke and the Duke's Guard" : 'the ' + name.replace(/^The /, '')
  let line = `${when}, ${where}. There I faced ${opponent}.`
  for (const { deck, from, to, retell, exaggeration } of changes) {
    if (exaggeration) line += ' ' + EXAGGERATIONS[exaggeration].line
    else {
      const article = deck === 'when' ? '' : 'the '
      const before = article + CARDS[deck][from].name
      const after = article + CARDS[deck][to].name
      line += retell ? ` No, wait — it wasn't ${before}, it was ${after}!` : ` I swear it was ${after}! (Lie)`
    }
  }
  if (result === 'win') line += entry.honest ? " I won, and that's the honest truth!" : ' I won!'
  if (result === 'fled') line += ' They ran away.'
  if (result === 'lose') line += ' That was the end of my tale.'
  return line
}

// Applause earned so far: fame of the foes you beat, requests and boasts.
export function applause(run) {
  return run.history.reduce((sum, entry) => sum + (entry.applause ?? 0), 0)
}

export function tale(run) {
  const base = applause(run) + RULES.repScore * run.rep
  const score = run.ending === 'booed' ? 0 : run.ending === 'dead' ? Math.floor(base * RULES.deadFactor) : base
  return { lines: run.history.map(narrate), score, applause: applause(run) }
}
