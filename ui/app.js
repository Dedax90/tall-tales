// Tall Tales — prototype UI. Talks only to engine/run.js (+ data for names). Art from img/ (manifest), text fallback.
import { CARDS, FOES, ITEMS, RULES } from '../engine/data.js'
import * as R from '../engine/run.js'
import { IMG, SLICE, VER } from '../img/manifest.js'

const app = document.getElementById('app')

const EMOJI = {
  fight: '⚔️', duel: '🤺', ambush: '🫣', rest: '🔥',
  goblins: '👺', orc: '👹', wolves: '🐺', gnomeGunner: '🧙', highwayman: '🥷', captain: '💂', hero: '🧔',
  morning: '🌅', afternoon: '☀️', night: '🌙', coolBreeze: '🍃',
  forest: '🌲', cave: '🕳️', marsh: '🪷', tavern: '🍺',
  dagger: '🗡️', zweihander: '⚔️', buckler: '🛡️', pepperPouch: '🌶️', arquebus: '🔫',
  halberd: '🪓', pavise: '🧱', luckyCoin: '🪙', rapier: '🤺', kettleHelm: '⛑️',
  title: '🧔', spoils: '💰', endingWin: '🏆', endingDead: '💀', endingBooed: '🍅',
}
const GLYPH = { heart: '♥', tankard: '🍺', sword: '⚔', shield: '⛨', push: '»', quill: '✒', skull: '☠', hourglass: '⧗', mask: '?', scroll: '☰' }
const DIR = { what: 'carte', when: 'carte', where: 'carte', who: 'personaggi' }
const has = (dir, id) => !!IMG[dir]?.[id]
const src = (dir, id) => `img/${dir}/${id}.${IMG[dir][id]}?v=${VER}`
const blend = (dir, id) => IMG[dir][id] === 'jpg' ? 'ink' : 'cut'
const art = (dir, id, cls = '') => has(dir, id)
  ? `<img class="${blend(dir, id)} ${cls}" src="${src(dir, id)}" alt="" draggable="false">`
  : `<span class="${cls}">${EMOJI[id] ?? '❔'}</span>`
const bg = (dir, id) => has(dir, id) ? `background-image:url(${src(dir, id)})` : ''
const ic = (id, cls = '') => has('icone', id) ? `<img class="ic ${cls}" src="${src('icone', id)}" alt="">` : `<i class="ic-t ${cls}">${GLYPH[id] ?? ''}</i>`

const T = id => SLICE?.[id] ? ' tre' : ''
const DECKS = ['what', 'who', 'when', 'where']
const MODS = {
  fight: 'Flees after 6 turns', duel: '+1 Rep if you win', ambush: 'Foe strikes first',
  rest: 'Heal 8 (+4 Cozy, −4 Dark)', night: 'Moves hidden', coolBreeze: 'Timeline 12',
  forest: 'Goblins & Wolves +1', cave: 'Goblins +1, guns −1', marsh: 'Timeline 8', tavern: 'Orc −1 (drunk)',
}

let run = null
let screen = 'title'
let rules = false
let busy = false
let lootPick = null
let lastNote = ''

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const cardOf = (deck, id) => id ? CARDS[deck][id] : null
const night = ev => !!CARDS.when[ev.when]?.modifiers?.hideIntents

function start(seed) {
  seed ??= Math.floor(Math.random() * 2 ** 31)
  run = R.newRun(seed)
  screen = 'game'
  lootPick = null
  lastNote = ''
  draw()
}

/* ---------- pieces ---------- */
function hud() {
  const step = Math.min(run.step, RULES.bossStep), over = run.phase === 'end'
  const dots = Array.from({ length: RULES.bossStep }, (_, i) => {
    const n = i + 1, boss = n === RULES.bossStep
    const cls = [n < step || (over && run.ending === 'win') ? 'ok' : '', n === step && !over ? 'qui' : '', boss ? 'boss' : ''].join(' ')
    return `${i ? '<span></span>' : ''}<b class="${cls}" title="${boss ? 'The Captain' : `Step ${n}`}">${boss ? ic('skull') : n}</b>`
  }).join('')
  return `<header class="hud"><h1>${has('schermate', 'logo') ? `<img src="${src('schermate', 'logo')}" alt="Tall Tales">` : 'Tall Tales'}</h1><div class="cammino">${dots}</div>
    <div class="stats"><span class="stat${T('plaque')}" title="Health">${ic('heart')}${run.hp}</span>
    <span class="stat${T('plaque')}" title="Reputation: your audience's patience. Each lie costs 1; at 0 they walk out.">${ic('tankard')}${run.rep}</span></div></header>`
}

function eff(a, sep = '') {
  const p = []
  if (a.kind === 'attack') p.push(`${ic('sword')}${a.value}`)
  if (a.kind === 'block') p.push(`${ic('shield')}${a.value}`)
  if (a.kind === 'push') p.push(`${ic('push')}${a.value}`)
  if (a.push) p.push(`${ic('push')}${a.push}`)
  if (a.kind === 'wait') p.push('…')
  return p.join(sep)
}
const effText = a => [a.kind === 'attack' && `${a.value} damage`, a.kind === 'block' && `${a.value} block`, a.kind === 'push' && `push ${a.value}`, a.push && `push ${a.push}`, a.kind === 'wait' && 'does nothing'].filter(Boolean).join(' + ')
const tu = n => `<span class="gettone" title="Takes ${n} time units on the composing stick"><b>${n}</b></span>`

function cardHtml(deck, id, { lieable = false, lied = false, canLie = false } = {}) {
  const c = cardOf(deck, id)
  return `<div class="carta ${deck}${lied ? ' mentita' : ''}" title="${MODS[id] ?? ''}"><span class="mazzo">${deck.toUpperCase()}</span>
    <span class="emb">${art(DIR[deck], id)}</span><b>${esc(c.name)}</b>
    ${MODS[id] ? `<small>${MODS[id]}</small>` : ''}
    ${lieable ? `<button class="bugia" data-lie="${deck}" ${canLie ? '' : 'disabled'} title="Lie: change the ${deck.toUpperCase()} card (−1 reputation, once per event)"><span class="gettone">${ic('quill')}</span></button>` : ''}</div>`
}

/* ---------- title ---------- */
function titleScreen() {
  return `<div class="frontespizio">
    <div class="tavola" style="${bg('schermate', 'title')}">${has('schermate', 'title') ? '' : EMOJI.title}
      <h1>${has('schermate', 'logo') ? `<img src="${src('schermate', 'logo')}" alt="Tall Tales">` : 'Tall Tales'}</h1><p>a Landsknecht’s mostly true story</p></div>
    <button class="nastro${T('ribbon')}" id="new">Tell a tale</button>
    <button class="regole-btn" id="rules">${ic('scroll')} How to play</button></div>`
}

function rulesSheet() {
  return `<div class="velo" id="rules-close"><div class="regole">
    <h2>How to play</h2><ul>
      <li>${ic('skull')}<span><b>The road:</b> five steps, then the Captain. Each step offers three events, each made of four cards: <i>what, who, when, where</i>.</span></li>
      <li>${ic('hourglass')}<span><b>Fights:</b> you see what the foe will do and when. Set your moves on the composing stick, then press <i>Let it happen</i>.</span></li>
      <li>${ic('shield')}<span>At the same moment: blocks first, then ${ic('push')} pushes (they delay everything the other side has left), then ${ic('sword')} attacks.</span></li>
      <li>${ic('quill')}<span><b>Lie</b> once per event to change who, when or where it happened. It costs ${ic('tankard')} reputation: at zero the audience walks out.</span></li>
    </ul><button class="asse${T('plank')}">Got it</button></div></div>`
}

/* ---------- road ---------- */
function road() {
  const boss = run.offers.length === 1
  return `<div class="intesta"><h2>${boss ? 'The Captain awaits' : `What happened next?`}</h2>
      <p>${lastNote ? esc(lastNote) : boss ? 'Every tale needs a villain.' : 'Pick the story. The tavern leans in.'}</p></div>
    <div class="fogli${boss ? ' uno' : ''}" style="--n:${run.offers.length}">${run.offers.map((ev, i) => sheet(ev, i, boss)).join('')}</div>
    <div class="vassoio"><h3>Your kit</h3>${Array.from({ length: RULES.inventorySize }, (_, i) => {
      const id = run.items[i]
      return id ? `<span class="pezzo" title="${esc(ITEMS[id].name)} — ${esc(ITEMS[id].action.name)}: ${effText(ITEMS[id].action)}, ${ITEMS[id].action.tu} time units">${art('oggetti', id)}${tu(ITEMS[id].action.tu)}</span>` : '<span class="pezzo vuoto"></span>'
    }).join('')}</div>`
}

function sheet(ev, i, boss) {
  const rest = ev.what === 'rest', foe = FOES[ev.who]
  const chip = (d, id) => `<span class="${d}" title="${esc(cardOf(d, id).name)}${MODS[id] ? `: ${MODS[id]}` : ''}">${has('carte', id) ? `<img class="${blend('carte', id)}" src="${src('carte', id)}" alt="">` : EMOJI[id]}<b>${esc(cardOf(d, id).name)}</b>${MODS[id] ? `<em>${MODS[id]}</em>` : ''}</span>`
  return `<button class="foglio${boss ? ' boss' : ''}" data-offer="${i}">
    <div class="vista${night(ev) ? ' notte-velo' : ''}" style="${bg('luoghi', ev.where)}">
      ${rest ? art('carte', 'rest', 'chi') : art('personaggi', ev.who, 'chi')}
      ${rest ? '' : `<span class="hp">${ic('heart')}${foe.hp}</span>`}</div>
    <div class="testo"><h3>${rest ? 'A quiet rest' : `${cardOf('what', ev.what).name} · ${esc(foe.name)}`}</h3>
      <div class="mods">${rest ? '' : chip('what', ev.what)}${chip('when', ev.when)}${chip('where', ev.where)}</div></div></button>`
}

/* ---------- combat ---------- */
function hpBar(hp, max) {
  const pct = Math.max(0, Math.min(100, hp / max * 100))
  return `<div class="vita${T('barframe')}"><div class="slot"><i style="width:${pct}%"></i></div><span>${hp}/${max}</span></div>`
}

function combatScreen() {
  const cur = run.current, c = cur.combat, ev = cur.event, hide = night(ev)
  const used = c.playerPlan.length ? c.playerPlan.at(-1).t : 0, free = c.L - used
  const limit = CARDS.what[ev.what].modifiers.turnLimit ?? RULES.maxTurns
  const fig = (who, id, name, hp, max, block) => `<div class="fig" id="fig-${who}">${art(DIR.who, id, 'corpo')}
      <div class="targa"><b>${esc(name)}</b>${hpBar(hp, max)}${block ? `<span class="scudo" title="Block">${ic('shield')}<b>${block}</b></span>` : ''}</div></div>`
  const cards = cls => `<div class="carte ${cls}">${DECKS.map(d => cardHtml(d, ev[d], {
      lieable: d !== 'what', canLie: !cur.lied && !busy && !(d === 'who' && ev.who === 'captain'), lied: cur.lies?.includes(d),
    })).join('')}</div>`
  return `${cards('solo-stretto')}
    <div class="duello"><div>
      <div class="scena${hide ? ' notte-velo' : ''}" id="scena" style="${bg('luoghi', ev.where)}">
        <span class="turno${T('scroll')}">Turn ${c.turn} of ${limit}</span>
        ${fig('player', 'hero', 'You', c.player.hp, run.maxHp, c.player.block)}
        ${fig('foe', c.foe.id, FOES[c.foe.id]?.name ?? c.foe.id, c.foe.hp, c.foe.maxHp, c.foe.block)}
      </div></div><div>
      ${cards('solo-largo')}
      <div class="compositoio" style="--L:${c.L}" id="linea">
        <div class="righello"><span></span>${Array.from({ length: c.L }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
        ${lane('Foe', c.foeId ?? c.foe.id, c.foePlan, c.L, hide, false)}
        ${lane('You', 'hero', c.playerPlan, c.L, false, true)}
        <span class="libero" title="${free} time units still free"><span class="gettone"><b>${free}</b></span></span>
      </div>
      <div class="cassa">${run.items.map(id => itemBtn(id, busy || ITEMS[id].action.tu > free)).join('')}</div>
      <button class="nastro${T('ribbon')}" id="done" ${busy ? 'disabled' : ''}>Let it happen</button>
    </div></div>`
}

function itemBtn(id, disabled) {
  const it = ITEMS[id], a = it.action
  return `<button class="attrezzo" data-place="${id}" aria-disabled="${disabled}" title="${esc(it.name)} — ${esc(a.name)}: ${effText(a)}, ${a.tu} time units">
    ${tu(a.tu)}<span class="ico">${art('oggetti', id)}</span><b>${esc(a.name)}</b><span class="eff">${eff(a, ' ')}</span></button>`
}

function lane(label, faceId, plan, L, hidden, mine) {
  let prev = 0
  const face = has('personaggi', faceId) ? `<img src="${src('personaggi', faceId)}" alt="">` : label
  const cells = plan.map((p, i) => {
    const a = p.hidden || !p.action ? { name: '?' } : p.action
    const len = a.tu ?? (p.t - prev)
    const startCol = Math.max(1, p.t - len + 1)
    prev = p.t
    if (p.t > L) return ''
    const pic = mine && p.itemId && has('oggetti', p.itemId) ? `<img src="${src('oggetti', p.itemId)}" alt="">` : ''
    const body = hidden ? ic('mask') : `${pic || `<span class="n">${esc(a.name)}</span>`}<span class="v">${eff(a)}</span>`
    const short = Math.min(p.t, L) - startCol + 1 <= 2 ? ' corto' : ''
    const info = hidden ? 'Something happens here — it is too dark to see.' : `${a.name}: ${effText(a)} (at ${p.t})`
    return `<div class="tipo ${mine ? 'mio' : 'suo'}${hidden ? ' hidden' : ''}${short}" ${mine ? `data-unplace="${i}"` : `data-info="${esc(info)}"`} data-t="${p.t}" data-lane="${label}" data-name="${esc(a.name)}"
      style="grid-column:${startCol + 1}/${p.t + 2};grid-row:1" title="${hidden ? 'Something happens here — it is too dark to see' : `${esc(a.name)}: ${effText(a)}`} (at ${p.t})${mine ? ' — tap to remove' : ''}">${body}</div>`
  }).join('')
  return `<div class="corsia"><b style="grid-row:1;grid-column:1" title="${label}">${face}</b>
    ${Array.from({ length: L }, (_, i) => `<div class="cella" style="grid-row:1;grid-column:${i + 2}"></div>`).join('')}${cells}</div>`
}

/* ---------- spoils ---------- */
function lootScreen() {
  const full = run.items.length >= RULES.inventorySize, dropping = full && lootPick
  const card = (id, attr) => `<button class="attrezzo${lootPick === id ? ' sel' : ''}" ${attr} title="${esc(ITEMS[id].action.name)}: ${effText(ITEMS[id].action)}">
      ${tu(ITEMS[id].action.tu)}<span class="ico">${art('oggetti', id)}</span><b>${esc(ITEMS[id].name)}</b><span class="eff">${esc(ITEMS[id].action.name)} ${eff(ITEMS[id].action, ' ')}</span></button>`
  return `<div class="bottino">${dropping ? '' : art('schermate', 'spoils', 'tav')}
      <div class="intesta" style="justify-content:center"><h2>${dropping ? 'Your kit is full' : 'Spoils of the fight'}</h2><p>${dropping ? 'What do you leave behind?' : 'Take one.'}</p></div>
      <div class="scelte">${run.loot.map(id => card(id, `data-loot="${id}"`)).join('')}</div>
      ${dropping ? `<div class="scelte piccole">${run.items.map((id, i) => card(id, `data-replace="${i}"`)).join('')}</div>` : ''}
      <button class="asse${T('plank')}" data-loot-skip>Leave it</button></div>`
}

/* ---------- the tale ---------- */
function endScreen() {
  const t = R.tale(run)
  const boredDuel = run.ending === 'booed' && run.history.at(-1)?.result === 'fled'
  const title = { win: 'And that’s how I beat the Captain!', dead: 'The tale ends badly…', booed: boredDuel ? 'The duel dragged on… and the audience left.' : 'The audience walked out.' }[run.ending] ?? 'The end'
  const pic = { win: 'endingWin', dead: 'endingDead', booed: 'endingBooed' }[run.ending] ?? 'endingDead'
  const frame = has('schermate', 'frame') ? ` cornice" style="--cornice:url(${src('schermate', 'frame')})` : ''
  return `<div class="finale">
    <div class="capo">${art('schermate', pic, 'tav')}<h2>${title}</h2></div>
    <div class="lato">
      <div class="pagina${frame}" title="The tale as you told it. Red words are lies — hover them to see the truth."><div class="racconto">${run.history.map((h, i) => `<p>${narrate(h, i)}</p>`).join('')}</div></div>
      <div class="piede"><div class="cera" title="Score">${t.score}</div>
        <span class="conto">${ic('heart')}${run.hp} + 3×${ic('tankard')}${run.rep}${run.ending === 'win' ? ` + 10 ${ic('skull')}` : ''}</span>
        <button class="nastro${T('ribbon')}" id="again">Tell another tale</button></div>
    </div></div>`
}

// Narrator voice: the event as finally told, the lie shown as a "correction" mid-sentence.
const A = { goblins: 'a band of goblins', orc: 'an orc the size of a barn', wolves: 'a pack of wolves', gnomeGunner: 'a gnome with a gun',
  highwayman: 'a highwayman', captain: 'the Captain himself' }
const WHEN = { morning: 'one fine morning', afternoon: 'in the heat of the afternoon', night: 'in the dead of night', coolBreeze: 'with a cool breeze blowing' }
const WHERE = { forest: 'in a dark forest', cave: 'deep in a cave', marsh: 'knee-deep in a marsh', tavern: 'in a tavern' }
const SURE = { goblins: 'goblins', orc: 'an orc', wolves: 'wolves', gnomeGunner: 'a gnome', highwayman: 'a highwayman', captain: 'the Captain' }
const OPEN = ['So,', 'Then,', 'Next,', 'After that,', 'Later,', 'And finally,']
const FIX = ['— no, wait —', '— well, actually —', '— or rather —']
function narrate(h, i) {
  const ev = h.event, lie = h.lies?.[0]
  const L = (d, txt) => lie?.deck === d ? `<span class="bugia-testo" title="A lie! It really was ${esc(CARDS[d][lie.from].name)}">${txt}</span>` : txt
  const opener = h.step === RULES.bossStep ? OPEN.at(-1) : OPEN[Math.min(i, OPEN.length - 2)]
  const when = L('when', WHEN[ev.when]), where = L('where', WHERE[ev.where])
  if (h.result === 'rest') return `${opener} ${WHERE[ev.where]}, ${WHEN[ev.when]}, I rested my weary bones.`
  const verb = { fight: 'I fought', duel: 'I duelled', ambush: 'I was ambushed by' }[ev.what] ?? 'I met'
  const foe = lie?.deck === 'who' ? `${A[lie.from]} ${FIX[i % 3]} ${L('who', A[ev.who])}. Definitely ${SURE[ev.who]}` : A[ev.who]
  const end = h.result === 'fled' && ev.who === 'captain' ? 'We traded blows until sunset, and the crowd started yawning.'
    : { win: 'And I won, of course.', fled: 'They ran off before I could finish the job.', lose: 'And… that is where my tale ends.' }[h.result] ?? ''
  return `${opener} ${when}, ${where}, ${verb} ${foe}. ${end}`
}

/* ---------- frame ---------- */
function skin() {
  const root = document.documentElement
  const piece = (id, url) => { root.classList.add(`has-${id}`); root.style.setProperty(`--ui-${id}`, `url(${url})`) }
  for (const id of Object.keys(IMG.ui ?? {})) piece(id, src('ui', id))
  if (has('schermate', 'wood')) piece('wood', src('schermate', 'wood'))
  // 3-slice pieces: caps keep their aspect, the middle tile repeats — nothing is stretched
  for (const [id, a] of Object.entries(SLICE ?? {})) {
    root.classList.add(`has-s-${id}`)
    for (const k of ['l', 'm', 'r']) root.style.setProperty(`--s-${id}-${k}`, `url(img/slice/${id}-${k}.webp?v=${VER})`)
    root.style.setProperty(`--s-${id}-al`, a.l)
    root.style.setProperty(`--s-${id}-ar`, a.r)
  }
}

function draw() {
  if (screen === 'title') app.innerHTML = `<main>${titleScreen()}</main>`
  else app.innerHTML = hud() + `<main>${{ road, combat: combatScreen, loot: lootScreen }[run.phase]?.() ?? endScreen()}</main>`
  if (rules) app.insertAdjacentHTML('beforeend', rulesSheet())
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
  flashTimer = setTimeout(() => el.classList.remove('su'), 2200)
}

app.addEventListener('click', async e => {
  if (rules) { if (e.target.closest('.asse') || e.target.id === 'rules-close') { rules = false; draw() } return }
  const info = e.target.closest('[data-info]')
  if (info && !busy) return flash(info.dataset.info)
  const t = e.target.closest('button,[data-unplace]')
  if (!t || busy) return
  if (t.id === 'new' || t.id === 'again') return start()
  if (t.id === 'rules') { rules = true; return draw() }
  if (t.dataset.offer) {
    const before = run.hp, ev = run.offers[+t.dataset.offer]
    act(r => R.chooseOffer(r, +t.dataset.offer))
    if (ev.what === 'rest' && run.phase === 'road') { lastNote = run.hp > before ? `You rested and healed ${run.hp - before} HP.` : 'You rested. You were already in fine shape.'; draw() }
  } else if (t.dataset.place) {
    if (t.getAttribute('aria-disabled') === 'true') return flash('Not enough room left on the composing stick.')
    act(r => R.place(r, t.dataset.place))
  } else if (t.dataset.unplace) act(r => R.unplace(r, +t.dataset.unplace))
  else if (t.dataset.lie) { act(r => R.lie(r, t.dataset.lie)); if (run.phase === 'combat') flash('A lie! The story changes… (−1 reputation)') }
  else if (t.id === 'done') await resolveTurn()
  else if (t.dataset.loot) {
    lootPick = t.dataset.loot
    if (run.items.length < RULES.inventorySize) { const p = lootPick; lootPick = null; act(r => R.takeLoot(r, p)) } else draw()
  } else if (t.dataset.replace) { const p = lootPick; lootPick = null; act(r => R.takeLoot(r, p, +t.dataset.replace)) }
  else if ('lootSkip' in t.dataset) { lootPick = null; act(r => R.takeLoot(r, null)) }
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
    lastNote = { fled: 'The foe ran off before you could finish it. No spoils.' }[run.history.at(-1)?.result] ?? ''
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
  for (const ev of events) {
    place(ev.t ?? 0)
    const side = ev.who === 'player' ? 'player' : 'foe'
    const block = [...linea.querySelectorAll(`.tipo[data-lane="${side === 'player' ? 'You' : 'Foe'}"]`)].find(b => (b.dataset.name === ev.action || b.dataset.name === '?') && !b.classList.contains('fatto'))
    block?.classList.add('fatto')
    if (ev.kind === 'attack') {
      const target = side === 'player' ? 'foe' : 'player'
      pop(scena, target, ev.damage ? `${ic('sword')}−${ev.damage}` : `${ic('shield')}${ev.absorbed ?? 0}`, ev.damage ? '#a8281c' : '#2f5d8a')
      if (ev.damage) document.getElementById(`fig-${target}`)?.classList.add('colpito')
    } else if (ev.kind === 'block') pop(scena, side, `${ic('shield')}+${ev.value}`, '#2f5d8a')
    else if (ev.kind === 'push') pop(scena, side === 'player' ? 'foe' : 'player', `${ic('push')}${ev.value}`, '#9a6a08')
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
