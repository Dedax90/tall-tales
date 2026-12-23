// Tall Tales v2 — UI. Talks only to engine/run.js (+ data for names). Art from img/ (manifest), text fallback.
import { CARDS, EXAGGERATIONS, FOES, ITEMS, REQUESTS, RULES, ACTIONS, cardAction } from '../engine/data.js?v=1798012198'
import * as R from '../engine/run.js?v=1798012198'
import { IMG, SLICE, VER } from '../img/manifest.js?v=1798012198'

const app = document.getElementById('app')

const GLYPH = { heart: '♥', tankard: '🍺', sword: '⚔', shield: '⛨', push: '»', quill: '✒', skull: '☠', hourglass: '⧗', mask: '?', scroll: '☰' }
const DIR = { what: 'carte', when: 'carte', where: 'carte', who: 'personaggi' }
const has = (dir, id) => !!IMG[dir]?.[id]
const src = (dir, id) => `img/${dir}/${id}.${IMG[dir][id]}?v=${VER}`
const blend = (dir, id) => IMG[dir][id] === 'jpg' ? 'ink' : 'cut'
// Missing art falls back to a woodcut-style typographic initial, never an emoji.
const art = (dir, id, cls = '', label = id) => has(dir, id)
  ? `<img class="${blend(dir, id)} ${cls}" src="${src(dir, id)}" alt="" draggable="false">`
  : `<span class="iniziale ${cls}">${esc(String(label).replace(/^(the |a )/i, '').charAt(0).toUpperCase())}</span>`
const bg = (dir, id) => has(dir, id) ? `background-image:url(${src(dir, id)})` : ''
const ic = (id, cls = '') => has('icone', id) ? `<img class="ic ${cls}" src="${src('icone', id)}" alt="">` : `<i class="ic-t ${cls}">${GLYPH[id] ?? ''}</i>`

const T = id => SLICE?.[id] ? ' tre' : ''
const DECKS = ['what', 'who', 'when', 'where']
const MODS = {
  fight: 'Flees after 6 turns', duel: '+1 Rep if you win', ambush: 'Foe strikes first', brawl: 'Pushes +1 · 3 spoils',
  chase: 'Survive 4 turns · foe +1', rest: 'Heal or sharpen', market: 'Swap an item',
  night: 'Moves hidden', coolBreeze: 'Timeline 12', fullMoon: 'Wolves +2 · boasts −1', thunderstorm: 'Guns misfire · timeline 9',
  siesta: 'Foe starts 2 late', carnival: 'All hits −1 · requests +1', sundayMass: 'Lies +1 · honest win +2', hangoverDawn: 'You draw 4',
  forest: 'Goblins & Wolves +1', cave: 'Goblins +1, guns −1', marsh: 'Timeline 8', tavern: 'Orc −1 · rest +4',
  narrowBridge: 'Pushed off the stick: fall, 3 dmg', monasteryCellar: 'Heals +2 · Friar +3 HP', pirateShip: 'The deck rocks the foe ±1',
  royalCourt: 'Lies ×2 · requests ×2', graveyard: 'Moves hidden · Armour +5 HP', villageFair: 'Win: +1 Rep', battlefield: '3 spoils',
  windmill: 'Timeline 9 · pushes +1',
}
const TRAITS = {
  stagger: 'Staggers: shuffles his moves every turn', levy: 'Levy: if it lands you lose 1 Rep — push it off!',
  drumroll: 'Each Drumroll that lands: +1 damage for the fight', hollow: 'Hollow: −1 from every hit', honk: 'Opens every turn with a Honk',
  miasma: 'Miasma weakens your next attack', waltz: 'Below half health he sits down and only twirls', howl: 'Each Howl: claws +1',
  objection: 'Objection!: swaps your next card for another from your pile',
  toughSkin: 'Tough skin: shrugs off 1 damage from the first hit each turn',
  pikeWall: 'Pike wall: a long reach and a stubborn guard',
  enrage: 'Below half health it loses its temper and claws twice as fast',
  hex: 'Hex: changes WHEN or WHERE in the middle of the fight',
  twoPhases: 'First beat the Duke’s Guard, then the Duke himself steps in',
}

let run = null
let screen = 'title'
let rules = false
let busy = false
let pick = null          // loot / market / sharpen selection
let overlay = null       // { kind:'lie', deck } | { kind:'retell' } | { kind:'boast' }
let lastNote = ''

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const cardOf = (deck, id) => id ? CARDS[deck][id] : null
const dark = ev => CARDS.when[ev.when]?.tags.includes('Dark') || CARDS.where[ev.where]?.tags.includes('Dark')
const foeName = id => FOES[id]?.name ?? id

function start(seed) {
  seed ??= Math.floor(Math.random() * 2 ** 31)
  run = R.newRun(seed)
  screen = 'game'
  pick = overlay = null
  lastNote = ''
  draw()
}

/* ---------- effects ---------- */
function eff(a, sep = '') {
  const p = []
  if ('dmg' in a) p.push(`${ic('sword')}${a.dmg}${a.hits === 'remaining' ? '…' : a.hits ? `×${a.hits}` : ''}`)
  if ('parry' in a) p.push(`${ic('shield')}${a.parry}`)
  if ('push' in a) p.push(`${ic('push')}${a.push}`)
  if ('heal' in a) p.push(`${ic('heart')}${a.heal}`)
  if ('next' in a) p.push(`${ic('sword')}+${a.next}`)
  if ('draw' in a) p.push(`${ic('scroll')}+${a.draw}`)
  if ('weaken' in a) p.push(`${ic('skull')}−${a.weaken}`)
  if ('buff' in a) p.push(`${ic('sword')}↑`)
  if ('repLoss' in a) p.push(`${ic('tankard')}−${a.repLoss}`)
  if ('replace' in a) p.push(ic('quill'))
  if ('wait' in a) p.push('…')
  return p.join(sep)
}
function effText(a) {
  const p = []
  if ('dmg' in a) p.push(a.hits === 'remaining' ? `${a.dmg} damage at every moment until the end` : a.hits ? `${a.dmg} damage ×${a.hits}` : `${a.dmg} damage`)
  if (a.first) p.push(`+${a.first} if it strikes before the foe`)
  if (a.riposte) p.push(`+${a.riposte} after a successful parry`)
  if ('parry' in a) p.push(`parry ${a.parry} for ${a.w ?? RULES.parryWindow} moments`)
  if ('push' in a) p.push(`push ${a.push}`)
  if ('heal' in a) p.push(`heal ${a.heal}`)
  if ('next' in a) p.push(`next attack +${a.next}`)
  if ('draw' in a) p.push(`draw ${a.draw} more next turn`)
  if ('weaken' in a) p.push(`next enemy attack −${a.weaken}`)
  if ('buff' in a) p.push('grows stronger')
  if ('repLoss' in a) p.push(`you lose ${a.repLoss} Rep`)
  if ('replace' in a) p.push('swaps your next card')
  if ('wait' in a) p.push('does nothing')
  if (a.exhaust) p.push('once per fight')
  return p.join(', ')
}
const tu = n => `<span class="gettone" title="Takes ${n} moments on the stick"><b>${n}</b></span>`
const cardPic = (state, uid) => {
  const c = state.cards[uid]
  return c.item ? art('oggetti', c.item, '', ITEMS[c.item].name) : art('esagerazioni', c.id, '', EXAGGERATIONS[c.id]?.name)
}

/* ---------- pieces ---------- */
function hud() {
  const step = Math.min(run.step, RULES.bossStep), over = run.phase === 'end'
  const dots = Array.from({ length: RULES.bossStep }, (_, i) => {
    const n = i + 1, boss = n === RULES.bossStep
    const cls = [n < step || (over && run.ending === 'win') ? 'ok' : '', n === step && !over ? 'qui' : '', boss ? 'boss' : ''].join(' ')
    return `${i ? '<span></span>' : ''}<b class="${cls}" title="${boss ? 'The final duel' : `Step ${n}`}">${boss ? ic('skull') : n}</b>`
  }).join('')
  return `<header class="hud"><div class="cammino">${dots}</div>
    <div class="stats"><span class="stat${T('plaque')}" title="Health">${ic('heart')}${run.hp}</span>
    <span class="stat${T('plaque')}" title="Credibility: lies, retellings and boasts spend it; honest wins and requests win it back. At 0 nobody believes you.">${ic('tankard')}${run.rep}</span>
    <span class="stat applauso${T('plaque')}" title="Applause so far: fame of the foes you beat, requests, boasts. Credibility left counts double at the end.">${ic('scroll')}${R.applause(run)}</span></div></header>`
}

function requestsHtml(compact = false) {
  const told = run.requests.filter(r => r.done)
  const shown = compact ? run.requests : run.requests.filter(r => !r.done)
  return `<div class="richieste${compact ? ' corte' : ''}" title="Give the tavern what it wants: +${RULES.requestApplause} applause and +${RULES.requestRep} credibility each"><span class="chi-vuole">${ic('tankard')} ${compact ? 'The tavern asked for' : 'The tavern wants'}</span>${shown.map(r =>
    `<span class="richiesta${r.done ? ' fatta' : ''}">${esc(REQUESTS[r.id].name)}</span>`).join('')}${!compact && told.length ? `<span class="detto" title="${esc(told.map(r => REQUESTS[r.id].name).join(', '))}">${told.length} told</span>` : ''}</div>`
}

function cardHtml(deck, id, { lieable = false, lied = false, canLie = false, cost = 0 } = {}) {
  const c = cardOf(deck, id)
  const pic = deck === 'who' ? art('personaggi', id, '', c.name) : art('carte', id, '', c.name)
  const tip = deck === 'who' ? TRAITS[FOES[id]?.trait] ?? '' : MODS[id] ?? ''
  return `<div class="carta ${deck}${lied ? ' mentita' : ''}" title="${esc(tip)}"><span class="mazzo">${deck.toUpperCase()}</span>
    <span class="emb">${pic}</span><b>${esc(c.name)}</b>
    ${MODS[id] ? `<small>${MODS[id]}</small>` : ''}
    ${lieable ? `<button class="bugia" data-lie="${deck}" ${canLie ? '' : 'disabled'} title="Lie: change the ${deck.toUpperCase()} card (−${cost} credibility)"><span class="gettone">${ic('quill')}</span></button>` : ''}</div>`
}

/* ---------- title ---------- */
function titleScreen() {
  return `<div class="frontespizio">
    <div class="tavola" style="${bg('schermate', 'title')}">
      <h1>${has('schermate', 'logo') ? `<img src="${src('schermate', 'logo')}" alt="Tall Tales">` : 'Tall Tales'}</h1><p>a Landsknecht’s mostly true story</p></div>
    <button class="nastro${T('ribbon')}" id="new">Tell a tale</button>
    <button class="regole-btn" id="rules">${ic('scroll')} How to play</button></div>`
}

function rulesSheet() {
  return `<div class="velo" id="rules-close"><div class="regole">
    <h2>How to play</h2><ul>
      <li>${ic('scroll')}<span><b>Win the tavern’s applause.</b> Beaten foes give fame, what the tavern asks for gives a lot more, boasts thrill the crowd. Credibility left counts double at the end.</span></li>
      <li>${ic('skull')}<span><b>The road:</b> six steps, then the final duel. Foes get tougher as the tale goes on, and at the end you choose your villain.</span></li>
      <li>${ic('hourglass')}<span><b>Fights:</b> draw a hand from your kit, set each card once on the stick, then <i>Let it happen</i>. ${ic('shield')} A parry only catches blows landing shortly after it; ${ic('push')} pushed past the end, a move never happens.</span></li>
      <li>${ic('quill')}<span><b>Lie</b> about who, when or where; say <i>“No, wait…”</i> to tell a bad turn again (once per event); <b>boast</b> an absurd weapon.</span></li>
      <li>${ic('tankard')}<span>All of it costs <b>credibility</b>. Honest wins and requests win it back. At zero nobody believes you — and a dead storyteller only gets half the applause.</span></li>
    </ul><button class="salta" id="tips-again">Show the first-tale tips again</button><button class="asse${T('plank')}">Got it</button></div></div>`
}

/* ---------- road ---------- */
function road() {
  const boss = run.offers.some(ev => ev.who && CARDS.who[ev.who]?.boss)
  return `<div class="intesta"><h2>${boss ? 'The final duel' : 'What happened next?'}</h2>
      <p>${lastNote ? esc(lastNote) : boss ? 'Every tale needs a villain. Who was it, in the end?' : 'Pick the story. The tavern leans in.'}</p></div>
    ${requestsHtml()}
    <div class="fogli${boss && run.offers.length === 1 ? ' uno' : ''}" style="--n:${run.offers.length}">${run.offers.map((ev, i) => sheet(ev, i, boss)).join('')}</div>
    ${kitTray()}`
}

function kitTray() {
  return `<div class="vassoio"><h3>Your kit</h3>${Array.from({ length: RULES.inventorySize }, (_, i) => {
    const id = run.items[i]
    if (!id) return '<span class="pezzo vuoto"></span>'
    const cards = ITEMS[id].cards.map(c => `${ACTIONS[c].name} (${ACTIONS[c].tu}): ${effText(ACTIONS[c])}`).join(' · ')
    return `<span class="pezzo" title="${esc(ITEMS[id].name)} — ${esc(cards)}">${art('oggetti', id, '', ITEMS[id].name)}<span class="gettone"><b>${ITEMS[id].cards.length}</b></span></span>`
  }).join('')}</div>`
}

// Would this offer, if won, fulfil an open request by its cards alone?
function wanted(ev) {
  return run.requests.some(r => {
    const q = REQUESTS[r.id]
    return !r.done && q.match && Object.entries(q.match).every(([d, id]) => ev[d] === id)
  })
}

function sheet(ev, i, boss) {
  const what = CARDS.what[ev.what], combat = what.tags.includes('Combat'), foe = FOES[ev.who]
  const chip = (d, id) => `<span class="${d}" title="${esc(cardOf(d, id).name)}${MODS[id] ? `: ${MODS[id]}` : ''}">${has('carte', id) ? `<img class="${blend('carte', id)}" src="${src('carte', id)}" alt="">` : ''}<b>${esc(cardOf(d, id).name)}</b>${MODS[id] ? `<em>${MODS[id]}</em>` : ''}</span>`
  const title = ev.what === 'rest' ? 'A quiet rest' : ev.what === 'market' ? 'The market' : `${what.name} · ${esc(foe.name)}`
  return `<button class="foglio${boss ? ' boss' : ''}" data-offer="${i}">
    <div class="vista${dark(ev) ? ' notte-velo' : ''}" style="${bg('luoghi', ev.where)}">
      ${combat ? art('personaggi', ev.who, 'chi', foe.name) : art('carte', ev.what, 'chi', what.name)}
      ${combat ? `<span class="hp" title="${foe.guard ? `${esc(FOES[foe.guard].name)} ${FOES[foe.guard].hp}, then the Duke ${foe.hp}` : 'Health'}">${ic('heart')}${foe.guard ? `${FOES[foe.guard].hp}+` : ''}${foe.hp}</span><span class="fama" title="Fame: applause if you beat it">${ic('scroll')}${foe.fame}</span>` : ''}
      ${wanted(ev) ? `<span class="voluto">The tavern asked for this!</span>` : ''}</div>
    <div class="testo"><h3>${title}</h3>
      <div class="mods">${combat ? chip('what', ev.what) : ''}${chip('when', ev.when)}${chip('where', ev.where)}</div>
      ${combat && foe.trait ? `<p class="tratto">${esc(TRAITS[foe.trait] ?? '')}</p>` : ''}</div></button>`
}

/* ---------- combat ---------- */
function hpBar(hp, max) {
  const pct = Math.max(0, Math.min(100, hp / max * 100))
  return `<div class="vita${T('barframe')}"><div class="slot"><i style="width:${pct}%"></i></div><span>${hp}/${max}</span></div>`
}

function turnLabel(c, ev) {
  const what = CARDS.what[ev.what].modifiers
  if (what.survive) return `Survive · turn ${c.turn} of ${what.survive}`
  const limit = Math.min(RULES.maxTurns, what.turnLimit ?? RULES.maxTurns, FOES[c.foe.id]?.turnLimit ?? RULES.maxTurns)
  return `Turn ${c.turn} of ${limit}`
}

function combatScreen() {
  const cur = run.current, c = cur.combat, ev = c.event, hide = dark(ev)
  const used = c.playerPlan.length ? c.playerPlan.at(-1).t : 0, free = c.L - used
  const fig = (who, id, name, hp, max, extra = '') => `<div class="fig" id="fig-${who}">${art(DIR.who, id, 'corpo', name)}
      <div class="targa"><b>${esc(name)}</b>${hpBar(hp, max)}${extra}</div></div>`
  const foeExtra = (c.foe.traits?.bonus ? `<span class="segno" title="Grown stronger: +${c.foe.traits.bonus} damage">${ic('sword')}+${c.foe.traits.bonus}</span>` : '')
    + (c.foe.weaken ? `<span class="segno blu" title="Weakened: next attack −${c.foe.weaken}">${ic('skull')}−${c.foe.weaken}</span>` : '')
  const playerExtra = c.player.weaken ? `<span class="segno blu" title="Weakened: your next attack −${c.player.weaken}">${ic('skull')}−${c.player.weaken}</span>` : ''
  const cost = R.lieCost(run, false)
  const cards = cls => `<div class="carte ${cls}">${DECKS.map(d => cardHtml(d, ev[d], {
    lieable: d !== 'what', cost,
    canLie: d !== 'what' && !busy && run.rep >= cost && R.lieOptions(run, d).length > 0,
    lied: cur.lies?.some(l => l.deck === d),
  })).join('')}</div>`
  const boasts = R.exaggerateOptions(run)
  const canBoast = !busy && boasts.length && boasts.some(id => R.exaggerateCost(run, id) <= run.rep)
  const retell = !busy && R.canRetell(run)
  return `${cards('solo-stretto')}
    <div class="duello"><div>
      <div class="scena${hide ? ' notte-velo' : ''}" id="scena" style="${bg('luoghi', ev.where)}">
        <span class="turno${T('scroll')}">${turnLabel(c, ev)}</span>
        ${fig('player', 'hero', 'You', c.player.hp, run.maxHp, playerExtra)}
        ${fig('foe', c.foe.id, foeName(c.foe.id), c.foe.hp, c.foe.maxHp, foeExtra)}
      </div></div><div>
      ${cards('solo-largo')}
      ${retell ? `<button class="ripensa" id="retell" title="Rewind the last turn and tell it differently (−${R.lieCost(run, true)} credibility, once per event)">${ic('quill')} “No, wait… that’s not how it went!” <i>−${R.lieCost(run, true)}</i></button>` : ''}
      <div class="compositoio" style="--L:${c.L}" id="linea">
        <div class="righello"><span></span>${Array.from({ length: c.L }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
        ${lane('Foe', c.foe.id, c.foePlan, c.L, hide, false, c, parryWindows(c))}
        ${lane('You', 'hero', c.playerPlan, c.L, false, true, c)}
        <span class="libero" title="${free} moments still free"><span class="gettone"><b>${free}</b></span></span>
      </div>
      <div class="mano">${c.hand.map(uid => handCard(c, uid, busy || cardAction(c, uid).tu > free)).join('')}
        <button class="vanto" id="boast" ${canBoast ? '' : 'disabled'} title="${run.exaggeratedThisTurn ? 'One boast per turn' : `Boast: claim an absurd weapon you “had with you” — costs credibility, +${RULES.boastApplause} applause if you win`}">${ic('tankard')}<b>Boast!</b></button></div>
      <div class="pile"><span title="Cards left to draw">${ic('scroll')}${c.draw.length}</span><span title="Discarded — shuffled back in when the pile runs out">${c.discard.length} discarded</span>${c.exhausted.length ? `<span title="Used up for this fight">${c.exhausted.length} used up</span>` : ''}</div>
      <button class="nastro${T('ribbon')}" id="done" ${busy ? 'disabled' : ''}>Let it happen</button>
    </div></div>`
}

function handCard(c, uid, disabled) {
  const a = cardAction(c, uid), card = c.cards[uid]
  const owner = card.item ? ITEMS[card.item].name : 'A boast'
  return `<button class="attrezzo${card.item ? '' : ' esagerata'}${card.sharpened ? ' affilata' : ''}" data-place="${uid}" aria-disabled="${disabled}" title="${esc(owner)} — ${esc(a.name)}: ${esc(effText(a))}, ${a.tu} moments">
    ${tu(a.tu)}<span class="ico">${cardPic(c, uid)}</span><b>${esc(a.name)}</b><span class="eff">${eff(a, ' ')}</span></button>`
}

function parryWindows(c) {
  return c.playerPlan.map(p => ({ p, a: cardAction(c, p.uid) })).filter(({ a }) => 'parry' in a)
    .map(({ p, a }) => ({ t: p.t, w: a.w ?? RULES.parryWindow, n: a.parry }))
}

function lane(label, faceId, plan, L, hidden, mine, c, windows = []) {
  let prev = 0
  const face = has('personaggi', faceId) ? `<img src="${src('personaggi', faceId)}" alt="">` : label
  const cells = plan.map((p, i) => {
    const a = mine ? cardAction(c, p.uid) : p.hidden || !p.action ? { name: '?' } : p.action
    const len = a.tu ?? (p.t - prev)
    const startCol = Math.max(1, p.t - len + 1)
    prev = p.t
    if (p.t > L) return ''
    const pic = mine ? cardPic(c, p.uid) : ''
    const body = hidden ? ic('mask') : `${mine ? pic : `<span class="n">${esc(a.name)}</span>`}<span class="v">${eff(a)}</span>`
    const short = Math.min(p.t, L) - startCol + 1 <= 2 ? ' corto' : ''
    const info = hidden ? 'Something happens here — it is too dark to see.' : `${a.name}: ${effText(a)} (at ${p.t})`
    return `<div class="tipo ${mine ? 'mio' : 'suo'}${hidden ? ' hidden' : ''}${short}" ${mine ? `data-unplace="${i}" data-uid="${p.uid}"` : `data-info="${esc(info)}"`} data-t="${p.t}" data-lane="${label}" data-name="${esc(a.name)}"
      style="grid-column:${startCol + 1}/${p.t + 2};grid-row:1" title="${esc(info)}${mine ? ' — tap to remove' : ''}">${body}</div>`
  }).join('')
  const shields = windows.map(w => `<div class="finestra" style="grid-column:${w.t + 1}/${Math.min(L, w.t + w.w) + 2};grid-row:1" title="Your parry ${w.n}: catches blows landing from ${w.t} to ${Math.min(L, w.t + w.w)}">${ic('shield')}<b>${w.n}</b></div>`).join('')
  return `<div class="corsia"><b style="grid-row:1;grid-column:1" title="${label}">${face}</b>
    ${Array.from({ length: L }, (_, i) => `<div class="cella" style="grid-row:1;grid-column:${i + 2}"></div>`).join('')}${shields}${cells}</div>`
}

/* ---------- overlays: lie, retell, boast ---------- */
function optionCard(deck, id, attrs, cost) {
  const c = cardOf(deck, id)
  const pic = deck === 'who' ? art('personaggi', id, '', c.name) : art('carte', id, '', c.name)
  return `<button class="attrezzo opzione" ${attrs}><span class="ico">${pic}</span><b>${esc(c.name)}</b>
    <span class="eff">${esc(deck === 'who' ? TRAITS[FOES[id]?.trait] ?? `${FOES[id].hp} HP` : MODS[id] ?? '—')}</span>
    <span class="prezzo">${ic('tankard')}−${cost}</span></button>`
}

function overlayHtml() {
  if (!overlay) return ''
  let body = ''
  if (overlay.kind === 'lie') {
    const cost = R.lieCost(run, false), opts = R.lieOptions(run, overlay.deck)
    body = `<h2>“I swear it was…”</h2><p>Change the ${overlay.deck.toUpperCase()} card.</p>
      <div class="scelte">${opts.map(id => optionCard(overlay.deck, id, `data-lie-pick="${id}"`, cost)).join('')}</div>`
  } else if (overlay.kind === 'retell') {
    const cost = R.lieCost(run, true)
    body = `<h2>“No, wait… that’s not how it went!”</h2><p>Rewind the last turn and change one card of the story. Once per event${run.ending === 'dead' ? ' — and saving your own life is the hardest sell' : ''}.</p>
      ${['who', 'when', 'where'].map(d => {
        const opts = R.lieOptions(run, d)
        return opts.length ? `<h3 class="riga">${d.toUpperCase()}</h3><div class="scelte">${opts.map(id => optionCard(d, id, `data-retell="${d}:${id}"`, cost)).join('')}</div>` : ''
      }).join('')}`
  } else if (overlay.kind === 'boast') {
    body = `<h2>“…and then I pulled out…”</h2><p>One boast per turn, for this fight only. The crowd loves it (+${RULES.boastApplause} applause if you win), but will they believe it?</p>
      <div class="scelte">${R.exaggerateOptions(run).map(id => {
        const a = EXAGGERATIONS[id], cost = R.exaggerateCost(run, id)
        return `<button class="attrezzo opzione esagerata" data-boast="${id}" ${cost > run.rep ? 'aria-disabled="true"' : ''} title="${esc(effText(a))}">${tu(a.tu)}<span class="ico">${art('esagerazioni', id, '', a.name)}</span>
          <b>${esc(a.name)}</b><span class="eff">${eff(a, ' ')}</span><span class="prezzo">${ic('tankard')}−${cost}</span></button>`
      }).join('')}</div>`
  }
  return `<div class="velo" id="overlay-close"><div class="regole scelta">${body}<button class="asse${T('plank')}" id="overlay-cancel">Never mind</button></div></div>`
}

/* ---------- spoils, rest, market ---------- */
function itemCard(id, attr, sel = false) {
  const it = ITEMS[id]
  return `<button class="attrezzo${sel ? ' sel' : ''}" ${attr} title="${esc(it.cards.map(c => `${ACTIONS[c].name}: ${effText(ACTIONS[c])}`).join(' · '))}">
      <span class="ico">${art('oggetti', id, '', it.name)}</span><b>${esc(it.name)}</b>
      <span class="carte-di">${it.cards.map(c => `<span>${tu(ACTIONS[c].tu)}<i>${esc(ACTIONS[c].name)}</i><em>${eff(ACTIONS[c], ' ')}</em></span>`).join('')}</span></button>`
}

function lootScreen() {
  const full = run.items.length >= RULES.inventorySize, dropping = full && pick
  return `<div class="bottino">${dropping ? '' : art('schermate', 'spoils', 'tav')}
      <div class="intesta"><h2>${dropping ? 'Your kit is full' : 'Spoils of the fight'}</h2><p>${dropping ? 'What do you leave behind?' : lastNote ? esc(lastNote) : 'Take one: its cards join your deck.'}</p></div>
      <div class="scelte oggetti">${run.loot.map(id => itemCard(id, `data-loot="${id}"`, pick === id)).join('')}</div>
      ${dropping ? `<div class="scelte piccole">${run.items.map((id, i) => itemCard(id, `data-replace="${i}"`)).join('')}</div>` : ''}
      ${retellButton()}
      <button class="asse${T('plank')}" data-loot-skip>Leave it</button></div>`
}

function restScreen() {
  const ev = run.current.event
  const heal = CARDS.what.rest.modifiers.heal + (CARDS.when[ev.when].modifiers.restHeal ?? 0) + (CARDS.where[ev.where].modifiers.restHeal ?? 0)
  const cards = run.deck.filter(uid => !run.cards[uid].sharpened)
  if (pick) {
    const a = cardAction(run, pick)
    return `<div class="bottino"><div class="intesta"><h2>Sharpen ${esc(a.name)}</h2><p>Once per card.</p></div>
      <div class="scelte"><button class="attrezzo opzione" data-sharpen="value"><span class="ico">${ic('sword')}</span><b>Stronger</b><span class="eff">main number +1</span></button>
      <button class="attrezzo opzione" data-sharpen="tu"><span class="ico">${ic('hourglass')}</span><b>Quicker</b><span class="eff">${a.tu > 1 ? `${a.tu} → ${a.tu - 1} moments` : 'already as quick as it gets'}</span></button></div>
      <button class="asse${T('plank')}" data-unpick>Back</button></div>`
  }
  return `<div class="bottino">${art('carte', 'rest', 'tav', 'Rest')}
    <div class="intesta"><h2>A quiet rest</h2><p>Heal, or sharpen one card of your deck.</p></div>
    <button class="nastro${T('ribbon')}" data-heal>Rest: heal ${Math.min(heal, run.maxHp - run.hp)}</button>
    <div class="mazzo-intero">${cards.map(uid => { const a = cardAction(run, uid); return `<button class="attrezzo" data-pick="${uid}" title="${esc(effText(a))}">${tu(a.tu)}<span class="ico">${cardPic(run, uid)}</span><b>${esc(a.name)}</b><span class="eff">${eff(a, ' ')}</span></button>` }).join('')}</div></div>`
}

function marketScreen() {
  const giving = !!pick
  return `<div class="bottino">${giving ? '' : art('carte', 'market', 'tav', 'Market')}
    <div class="intesta"><h2>${giving ? 'What do you trade away?' : 'The market'}</h2><p>${giving ? `For the ${esc(ITEMS[pick].name)}.` : 'Swap one of your items for one of these.'}</p></div>
    <div class="scelte${giving ? ' piccole' : ' oggetti'}">${giving ? run.items.map(id => itemCard(id, `data-give="${id}"`)).join('') : run.offers.map(id => itemCard(id, `data-take="${id}"`)).join('')}</div>
    ${giving ? `<button class="asse${T('plank')}" data-unpick>Back</button>` : ''}</div>`
}

function retellButton() {
  return R.canRetell(run) ? `<button class="ripensa" id="retell">${ic('quill')} “No, wait… that’s not how it went!” <i>−${R.lieCost(run, true)}</i></button>` : ''
}

/* ---------- the tale ---------- */
function endScreen() {
  const t = R.tale(run)
  const title = { win: 'And that’s how I won the final duel!', dead: 'The tale ends badly…', booed: 'The audience walked out.' }[run.ending] ?? 'The end'
  const pic = { win: 'endingWin', dead: 'endingDead', booed: 'endingBooed' }[run.ending] ?? 'endingDead'
  const frame = has('schermate', 'frame') ? ` cornice" style="--cornice:url(${src('schermate', 'frame')})` : ''
  return `<div class="finale">
    <div class="capo">${art('schermate', pic, 'tav')}<h2>${title}</h2></div>
    <div class="lato">
      <div class="pagina${frame}"><div class="racconto">${t.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div></div>
      ${requestsHtml(true)}
      <div class="piede"><div class="cera" title="Score">${t.score}</div>
        <span class="conto" title="Applause + credibility ×2${run.ending === 'dead' ? ', halved: a dead storyteller' : run.ending === 'booed' ? ': nobody believed you' : ''}">${ic('scroll')}${t.applause} + 2×${ic('tankard')}${run.rep}${run.ending === 'dead' ? ' ÷ 2' : run.ending === 'booed' ? ' — booed!' : ''}</span>
        ${retellButton()}
        <button class="nastro${T('ribbon')}" id="again">Tell another tale</button></div>
    </div></div>`
}


/* ---------- first-tale tips ---------- */
const TIPS = [
  { id: 'goal', when: () => run.phase === 'road', at: '.stats', title: 'You are telling a tale in a tavern',
    text: () => `${ic('heart')} is your health, ${ic('tankard')} your <b>credibility</b>, ${ic('scroll')} the <b>applause</b> you have won. Get as much applause as you can and reach the final duel alive. The credibility you have left counts double at the end.` },
  { id: 'road', when: () => run.phase === 'road' && run.offers.length > 1, at: '.fogli', title: 'What happened next?',
    text: () => `Each sheet is a possible chapter: <b>what</b> happened, <b>who</b> you met, <b>when</b> and <b>where</b>. The number on the foe is its <b>fame</b>, the applause you get for beating it.` },
  { id: 'requests', when: () => run.phase === 'road' && run.offers.length > 1, at: '.richieste', title: 'The tavern wants…',
    text: () => `These are the crowd’s requests. A chapter that gives them what they want is marked with a red ribbon: +${RULES.requestApplause} applause and some credibility back. When one is fulfilled, a new one comes along.` },
  { id: 'hand', when: () => run.phase === 'combat', at: '.mano', title: 'Your hand',
    text: () => `These cards come from your items. Tap one to put it on the stick. ${tu(2)} is how many moments it takes. Each card goes on the stick only once per turn. Tap it on the stick to take it back.` },
  { id: 'stick', when: () => run.phase === 'combat', at: '#linea', title: 'The stick: one turn, moment by moment',
    text: () => `The top row is what the foe will do. Put a ${ic('shield')} <b>parry</b> just before its blow: a parry only catches what lands in the next few moments. ${ic('push')} pushes delay the foe’s moves, and a move pushed past the end never happens. When you are ready: <b>Let it happen</b>.` },
  { id: 'lie', when: () => run.phase === 'combat' && run.current.combat.turn >= 2, at: '.bugia', title: 'It’s your tale, after all',
    text: () => `Bad fight? Tap the ${ic('quill')} on WHO, WHEN or WHERE and <b>lie</b>: the card changes and the fight changes with it. Each lie costs credibility. At zero, nobody believes you and the tavern boos you out.` },
  { id: 'boast', when: () => run.phase === 'combat' && run.current.combat.turn >= 2, at: '#boast', title: 'Boast!',
    text: () => `Claim you had an absurd weapon with you: a cannon in your boot, Charlemagne’s sword… It costs credibility, but if you win, the crowd adds +${RULES.boastApplause} applause.` },
  { id: 'retell', when: () => !busy && R.canRetell(run), at: '#retell', title: '“No, wait… that’s not how it went!”',
    text: () => `Did the last turn go badly, or did you die? Tell it again: the turn rewinds and you change one card of the story. You can do it only once per event, and it costs a lot of credibility.` },
  { id: 'boss', when: () => run.phase === 'road' && run.offers.some(ev => ev.who && CARDS.who[ev.who]?.boss), at: '.fogli', title: 'The final duel',
    text: () => `Every tale needs a villain, and you choose which one. Each has a trick of its own: read it on the sheet. A tougher villain is worth more fame.` },
  { id: 'loot', when: () => run.phase === 'loot', at: '.scelte.oggetti', title: 'Spoils',
    text: () => `An item brings new cards into your deck: they are listed under it. You can carry ${RULES.inventorySize} items. Picking one more makes you leave one behind.` },
  { id: 'rest', when: () => run.phase === 'rest', at: '.mazzo-intero', title: 'A quiet rest',
    text: () => `Heal, or <b>sharpen</b> one card: either a stronger number or one moment quicker. Each card can be sharpened only once.` },
  { id: 'market', when: () => run.phase === 'market', at: '.scelte', title: 'The market',
    text: () => `Swap one of your items for one of these. Pick what you want first, then what you give away.` },
  { id: 'end', when: () => run.phase === 'end', at: '.piede', title: 'And that’s the tale!',
    text: () => `This is the story you told, word for word. Score = applause + 2 × credibility left. Die and you keep half of it. Get booed and you get nothing.` },
]
const seen = new Set(JSON.parse(localStorage.getItem('tt-tips') || '[]'))
let tip = null
const saveSeen = () => localStorage.setItem('tt-tips', JSON.stringify([...seen]))
const tipsOff = () => seen.has('off')
function nextTip() {
  if (screen === 'title' || !run || busy || rules || overlay || tipsOff()) return null
  return TIPS.find(t => !seen.has(t.id) && t.when()) ?? null
}
function tipHtml() {
  return `<div class="consiglio-velo" id="tip-veil"><div class="consiglio" role="dialog" aria-live="polite">
    <h3>${tip.title}</h3><p>${tip.text()}</p>
    <div class="consiglio-piede"><button class="salta" id="tip-off">No more tips</button><button class="asse${T('plank')}" id="tip-ok">Got it</button></div></div></div>`
}

/* ---------- frame ---------- */
function skin() {
  const root = document.documentElement
  const piece = (id, url) => { root.classList.add(`has-${id}`); root.style.setProperty(`--ui-${id}`, `url(${url})`) }
  for (const id of Object.keys(IMG.ui ?? {})) piece(id, src('ui', id))
  if (has('schermate', 'wood')) piece('wood', src('schermate', 'wood'))
  for (const [id, a] of Object.entries(SLICE ?? {})) {
    root.classList.add(`has-s-${id}`)
    for (const k of ['l', 'm', 'r']) root.style.setProperty(`--s-${id}-${k}`, `url(img/slice/${id}-${k}.webp?v=${VER})`)
    root.style.setProperty(`--s-${id}-al`, a.l)
    root.style.setProperty(`--s-${id}-ar`, a.r)
  }
}

const SCREENS = { road, combat: combatScreen, loot: lootScreen, rest: restScreen, market: marketScreen }
function draw() {
  if (screen === 'title') app.innerHTML = `<main>${titleScreen()}</main>`
  else app.innerHTML = hud() + `<main>${SCREENS[run.phase]?.() ?? endScreen()}</main>`
  if (rules) app.insertAdjacentHTML('beforeend', rulesSheet())
  if (overlay) app.insertAdjacentHTML('beforeend', overlayHtml())
  tip = nextTip()
  if (tip) {
    app.insertAdjacentHTML('beforeend', tipHtml())
    const target = [...app.querySelectorAll(tip.at)].find(el => el.offsetParent)
    if (target) { target.classList.add('indicato'); target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
    if (target && target.getBoundingClientRect().top > innerHeight * .5) app.querySelector('.consiglio-velo').classList.add('in-alto')
  }
  app.insertAdjacentHTML('beforeend', `<div class="avviso${T('scroll')}" id="avviso"></div>`)
}

/* ---------- actions ---------- */
function act(fn) {
  try { run = fn(run); lastNote = ''; draw() } catch (e) { flash(e.message) }
}
let flashTimer
function flash(m) {
  const el = document.getElementById('avviso')
  if (!el) return
  el.textContent = m
  el.classList.add('su')
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => el.classList.remove('su'), 2400)
}

app.addEventListener('click', async e => {
  if (tip) {
    if (e.target.id === 'tip-off') { seen.add('off'); saveSeen() }
    else if (e.target.closest('#tip-ok')) { seen.add(tip.id); saveSeen() }
    else return
    tip = null; return draw()
  }
  if (rules && e.target.id === 'tips-again') { seen.clear(); saveSeen(); rules = false; draw(); return flash('Tips are back on.') }
  if (rules) { if (e.target.closest('.asse') || e.target.id === 'rules-close') { rules = false; draw() } return }
  if (overlay) {
    const o = e.target.closest('[data-lie-pick],[data-retell],[data-boast],#overlay-cancel')
    if (!o) { if (e.target.id === 'overlay-close') { overlay = null; draw() } return }
    const kind = overlay.kind, deck = overlay.deck
    overlay = null
    if (o.dataset.liePick) { act(r => R.lie(r, deck, o.dataset.liePick)); if (run.phase === 'combat') flash('A lie! The story changes…') }
    else if (o.dataset.retell) { const [d, id] = o.dataset.retell.split(':'); pick = null; act(r => R.retell(r, d, id)); if (run.phase === 'combat') flash('“No, wait…” — the turn is told again.') }
    else if (o.dataset.boast) { if (o.getAttribute('aria-disabled') === 'true') { overlay = { kind }; return flash('Nobody would believe that one.') } act(r => R.exaggerate(r, o.dataset.boast)) }
    else draw()
    return
  }
  const info = e.target.closest('[data-info]')
  if (info && !busy) return flash(info.dataset.info)
  const t = e.target.closest('button,[data-unplace]')
  if (!t || busy) return
  if (t.id === 'new' || t.id === 'again') return start()
  if (t.id === 'rules') { rules = true; return draw() }
  if (t.id === 'retell') { overlay = { kind: 'retell' }; return draw() }
  if (t.id === 'boast') { overlay = { kind: 'boast' }; return draw() }
  if (t.dataset.offer) act(r => R.chooseOffer(r, +t.dataset.offer))
  else if (t.dataset.place) {
    if (t.getAttribute('aria-disabled') === 'true') return flash('Not enough room left on the stick.')
    act(r => R.place(r, t.dataset.place))
  } else if (t.dataset.unplace) act(r => R.unplace(r, +t.dataset.unplace))
  else if (t.dataset.lie) { overlay = { kind: 'lie', deck: t.dataset.lie }; draw() }
  else if (t.id === 'done') await resolveTurn()
  else if (t.dataset.loot) {
    pick = t.dataset.loot
    if (run.items.length < RULES.inventorySize) { const p = pick; pick = null; act(r => R.takeLoot(r, p)) } else draw()
  } else if (t.dataset.replace) { const p = pick; pick = null; act(r => R.takeLoot(r, p, +t.dataset.replace)) }
  else if ('lootSkip' in t.dataset) { pick = null; act(r => R.takeLoot(r, null)) }
  else if ('heal' in t.dataset) { const before = run.hp; act(r => R.rest(r, 'heal')); lastNote = run.hp > before ? `You rested and healed ${run.hp - before} HP.` : 'You rested. You were already in fine shape.'; draw() }
  else if (t.dataset.pick) { pick = t.dataset.pick; draw() }
  else if (t.dataset.sharpen) { const uid = pick; pick = null; act(r => R.rest(r, { sharpen: uid, mode: t.dataset.sharpen })); lastNote = 'Freshly sharpened.'; draw() }
  else if (t.dataset.take) { pick = t.dataset.take; draw() }
  else if (t.dataset.give) { const take = pick; pick = null; act(r => R.market(r, t.dataset.give, take)) }
  else if ('unpick' in t.dataset) { pick = null; draw() }
})

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function resolveTurn() {
  let res
  try { res = R.resolve(run) } catch (e) { return flash(e.message) }
  busy = true
  draw()
  await animate(res.events ?? [])
  busy = false
  const prevPhase = run.phase
  run = res.run
  if (prevPhase === 'combat' && run.phase !== 'combat') {
    const h = run.history.at(-1)
    lastNote = h?.result === 'fled' ? 'The foe ran off before you could finish it. No spoils, no applause.'
      : h?.result === 'win' ? `Applause +${h.applause}${h.fulfilled?.length ? ' — the tavern got what it asked for!' : ''}${h.honest ? ' And every word was true.' : ''}` : ''
  }
  draw()
}

// Plays the events on the current (pre-resolve) screen: cursor along the stick + floating numbers.
async function animate(events) {
  const linea = document.getElementById('linea'), scena = document.getElementById('scena')
  if (!linea || !scena) return
  const cur = document.createElement('div')
  cur.className = 'cursore'
  linea.appendChild(cur)
  const ruler = linea.querySelector('.righello').children
  const place = t => {
    const cell = ruler[Math.min(t, ruler.length - 1)]
    if (cell) cur.style.left = `${cell.offsetLeft + cell.offsetWidth - 1}px`
  }
  place(0)
  const lane = side => [...linea.querySelectorAll(`.tipo[data-lane="${side === 'player' ? 'You' : 'Foe'}"]`)]
  for (const ev of events) {
    place(ev.t ?? 0)
    const side = ev.who === 'player' ? 'player' : 'foe', other = side === 'player' ? 'foe' : 'player'
    const block = side === 'player'
      ? lane('player').find(b => b.dataset.uid === ev.card && !b.classList.contains('fatto'))
      : lane('foe').find(b => (b.dataset.name === ev.action || b.dataset.name === '?') && !b.classList.contains('fatto'))
    if (ev.cancelled) {
      block?.classList.add('annullato')
      pop(scena, side, ev.fell ? `fell! ${ic('sword')}−${ev.damage}` : 'pushed off!', '#9a6a08')
      await sleep(500)
      continue
    }
    block?.classList.add('fatto')
    if (ev.kind === 'attack') {
      pop(scena, other, ev.damage ? `${ic('sword')}−${ev.damage}` : `${ic('shield')}${ev.absorbed ?? 0}`, ev.damage ? '#a8281c' : '#2f5d8a')
      if (ev.damage) document.getElementById(`fig-${other}`)?.classList.add('colpito')
    } else if (ev.kind === 'parry') pop(scena, side, `${ic('shield')}${ev.value}`, '#2f5d8a')
    else if (ev.kind === 'push') pop(scena, other, `${ic('push')}${ev.value}`, '#9a6a08')
    else if (ev.kind === 'heal') pop(scena, side, `${ic('heart')}+${ev.value}`, '#3d7a3a')
    else if (ev.kind === 'weaken') pop(scena, other, `${ic('skull')}−${ev.value}`, '#5a3a7a')
    else if (ev.kind === 'next') pop(scena, side, `${ic('sword')}+${ev.value}`, '#9a6a08')
    else if (ev.kind === 'draw') pop(scena, side, `${ic('scroll')}+${ev.value}`, '#9a6a08')
    else if (ev.kind === 'buff') pop(scena, side, `${ic('sword')}↑`, '#a8281c')
    else if (ev.kind === 'repLoss') pop(scena, other, `${ic('tankard')}−${ev.value}`, '#a8281c')
    else if (ev.kind === 'replace') pop(scena, other, 'Objection!', '#a8281c')
    else if (ev.kind === 'hex') {
      pop(scena, side, 'Hex!', '#5a3a7a'); flash(`The witch’s hex! ${ev.deck.toUpperCase()} is now ${cardOf(ev.deck, ev.to).name}.`)
      const sc = document.getElementById('scena'); if (ev.deck === 'where' && has('luoghi', ev.to)) sc.style.backgroundImage = `url(${src('luoghi', ev.to)})`
      await sleep(900)
    } else if (ev.kind === 'phase') {
      flash(`The guard falls… and the ${FOES[ev.to].name} himself steps in!`)
      const img = document.querySelector('#fig-foe img'); if (img && has('personaggi', ev.to)) img.src = src('personaggi', ev.to)
      await sleep(1200)
    }
    await sleep(560)
    document.querySelectorAll('.colpito').forEach(x => x.classList.remove('colpito'))
  }
  linea.querySelectorAll('.tipo:not(.fatto)').forEach(b => b.classList.add('annullato'))
  await sleep(events.length ? 550 : 200)
}

function pop(scena, who, html, color) {
  const fig = document.getElementById(`fig-${who}`)
  if (!fig) return
  const n = document.createElement('span')
  n.className = 'num'
  n.innerHTML = html
  n.style.color = color
  n.style.left = `${fig.offsetLeft + fig.offsetWidth / 2 - 30}px`
  n.style.top = `${fig.offsetTop + fig.offsetHeight * 0.25}px`
  scena.appendChild(n)
  setTimeout(() => n.remove(), 1000)
}

skin()
const params = new URLSearchParams(location.search)
if (params.has('seed')) start(Number(params.get('seed')) || undefined); else draw()
