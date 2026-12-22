import { CARDS, ITEMS, RULES } from './data.js?v=1797939208'
import { createRng } from './rng.js?v=1797939208'
import { startCombat, placeAction, removeAction, resolveTurn, swapCard } from './combat.js?v=1797939208'

const itemPools = { starter: [], loot: [] }
for (const [id, item] of Object.entries(ITEMS)) itemPools[item.pool].push(id)

const roadFoes = Object.keys(CARDS.who).filter(id => !CARDS.who[id].boss)
const boss = Object.keys(CARDS.who).find(id => CARDS.who[id].boss)

function stepRng(run, stream) {
  return createRng(run.seed + Math.imul(run.step * 4 + stream, 0x9e3779b9))
}

function road(run, step) {
  const rng = stepRng({ ...run, step }, 0)
  const bossStep = step === RULES.bossStep
  const offers = Array.from({ length: bossStep ? 1 : RULES.roadOffers }, () => {
    const what = bossStep ? 'duel' : rng.pick(Object.keys(CARDS.what))
    return {
      what,
      who: bossStep ? boss : CARDS.what[what].tags.includes('Rest') ? null : rng.pick(roadFoes),
      when: rng.pick(Object.keys(CARDS.when)),
      where: rng.pick(Object.keys(CARDS.where)),
    }
  })
  return { ...run, step, phase: 'road', offers, current: null, loot: null }
}

export function newRun(seed) {
  const items = createRng(seed).shuffle(itemPools.starter).slice(0, RULES.startingItems)
  return road({
    seed, hp: RULES.maxHp, maxHp: RULES.maxHp, rep: RULES.startingRep,
    items, history: [], ending: null,
  }, 1)
}

function requirePhase(run, phase) {
  if (run.phase !== phase) throw new Error(`Action requires the ${phase} phase`)
}

function record(run, event, lies, result) {
  const entry = { step: run.step, event, lies, result, hpAfter: run.hp }
  return { ...run, current: null, history: [...run.history, entry] }
}

export function chooseOffer(run, i) {
  requirePhase(run, 'road')
  const event = run.offers[i]
  if (!Number.isInteger(i) || !event) throw new Error('Invalid offer index')

  const { tags, modifiers } = CARDS.what[event.what]
  if (tags.includes('Rest')) {
    const cozy = CARDS.where[event.where].tags.includes('Cozy')
    const dark = CARDS.when[event.when].tags.includes('Dark')
    const healing = Math.max(modifiers.minHeal, modifiers.heal
      + Number(cozy) * modifiers.cozyHeal + Number(dark) * modifiers.darkHeal)
    const rested = { ...run, hp: Math.min(run.maxHp, run.hp + healing) }
    return road(record(rested, event, [], 'rest'), run.step + 1)
  }

  const combat = startCombat(event, run, stepRng(run, 1).int(0, 0xffffffff))
  return { ...run, phase: 'combat', offers: null, current: { event, combat, lied: false, lies: [] } }
}

function withCombat(run, combat) {
  return { ...run, hp: combat.player.hp, current: { ...run.current, combat } }
}

export function place(run, itemId) {
  requirePhase(run, 'combat')
  return withCombat(run, placeAction(run.current.combat, itemId))
}

export function unplace(run, index) {
  requirePhase(run, 'combat')
  return withCombat(run, removeAction(run.current.combat, index))
}

function finish(run, ending) {
  return { ...run, phase: 'end', ending }
}

export function resolve(run) {
  requirePhase(run, 'combat')
  const { event } = run.current
  const { combat, events } = resolveTurn(run.current.combat)
  let next = withCombat(run, combat)
  if (combat.over) {
    next = record(next, event, combat.lie ? [combat.lie] : [], combat.over)
    if (combat.over === 'lose') next = finish(next, 'dead')
    else if (combat.over === 'fled' && CARDS.who[event.who].boss) next = finish(next, 'booed')
    else if (combat.over === 'fled') next = road(next, run.step + 1)
    else {
      next.rep += CARDS.what[event.what].modifiers.winRep ?? 0
      if (CARDS.who[event.who].boss) next = finish(next, 'win')
      else {
        const loot = stepRng(run, 3).shuffle(itemPools.loot).slice(0, RULES.lootOffers)
        next = { ...next, phase: 'loot', loot }
      }
    }
  }
  return { run: next, events }
}

export function lie(run, deck) {
  requirePhase(run, 'combat')
  const current = run.current
  const seed = stepRng(run, 2).int(0, 0xffffffff)
  const { combat, event } = swapCard(current.combat, current.event, deck, seed)
  const next = {
    ...run, rep: run.rep - RULES.lieCost,
    current: { event, combat, lied: true, lies: [deck] },
  }
  return next.rep === 0 ? finish(record(next, event, [combat.lie], 'lose'), 'booed') : next
}

export function takeLoot(run, itemId, replaceIndex) {
  requirePhase(run, 'loot')
  const items = [...run.items]
  if (itemId !== null) {
    if (!run.loot.includes(itemId)) throw new Error('Item is not offered as loot')
    if (items.length < RULES.inventorySize) items.push(itemId)
    else {
      if (!Number.isInteger(replaceIndex) || replaceIndex < 0 || replaceIndex >= items.length) {
        throw new Error('Choose an inventory slot to replace')
      }
      items[replaceIndex] = itemId
    }
  }
  return road({ ...run, items }, run.step + 1)
}

export function tale(run) {
  const lines = run.history.map(({ event, lies, result }) => {
    const when = CARDS.when[event.when].name.toLowerCase()
    const where = CARDS.where[event.where].name.toLowerCase()
    if (result === 'rest') return `I rested in the ${where} (${when}).`

    const told = { ...event }
    for (const { deck, from } of lies) told[deck] = from
    const foe = CARDS.who[told.who].name
    const originalWhen = CARDS.when[told.when].name.toLowerCase()
    const originalWhere = CARDS.where[told.where].name.toLowerCase()
    let line = `In the ${originalWhere} (${originalWhen}), I faced ${foe}.`
    for (const { deck, to } of lies) {
      if (deck === 'who') line += ` I swear it was ${CARDS.who[to].name}! (Lie)`
      if (deck === 'when') line += ` I swear it was ${when}! (Lie)`
      if (deck === 'where') line += ` I swear it was in the ${where}! (Lie)`
    }
    if (result === 'win') line += ' I won.'
    if (result === 'fled') line += ' They ran away.'
    if (result === 'lose') line += ' That was the end of my tale.'
    return line
  })
  const score = run.hp + RULES.repScore * run.rep + RULES.bossScore * Number(run.ending === 'win')
  return { lines, score }
}
