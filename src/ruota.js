// Esempio 2: montare una ruota col dito, dal cerchio nudo al coperchio. Qui ci sono la scena, l'ordine dei passi, le stelle
// e il "rifai"; i gesti stanno in passi-banco.js e passi-macchina.js.
import * as T from 'three'
import { ombraContatto } from './scena.js'
import { POSTI, posaAttrezzi, posaValvola } from './posti.js'
import { preparaGomma } from './gomma.js'
import { creaManometro, creaSchermo, creaEtichette } from './schermi.js'
import { TESTI, N } from './dati.js'
import { sveglia, suona, aria, motore } from './suoni.js'
import { creaGestiVista } from './gesti-vista.js'
import { RAD, creaMovimenti, creaMano, creaSegno, giroCorto, sposta } from './aiuti.js'
import { passoCerchio, passoValvola, passoGomma, passoLeve, passoAria, passoCoperchio } from './passi-banco.js'
import { passoGhiera, passoPesi, giraRuota } from './passi-macchina.js'

const $ = (q) => document.querySelector(q)

// Il banco della ruota (smontagomme ed equilibratrice) come pezzo della scena unica del lavoro a mano (mano.js).
// ctx: { S (scena con gruppo proprio), amb ({ st }), opz, base, ultimo, votiPrima, serie, segnale, nascondiAiuto, avanti(voti), consegna(n, extra) }
export async function creaBanco(ctx) {
const PASSI = [passoCerchio, passoValvola, passoGomma, passoLeve, passoAria, passoGhiera, passoPesi, passoCoperchio]
const { opz } = ctx
const MIN = opz.min || 0 // stelle chieste dall'ordine in corso: sotto non si può consegnare
const ORDINE = opz.ordine || 0 // ruote da fare di seguito per l'ordine speciale, tutte in questa scena
const BANCALE = N.capannone.speciali.bancale
const [PRIMO, ULTIMO] = [opz.primo, opz.ultimo]
const GOMMA = { libera: [0, 1, 1, 0.3], fuori: [0, 0, 0, 0], sgonfia: [0, 1, 0, 0], finita: [0, 1, 1, 1] }
const VISTA_FINE = { guarda: [0, 0.98, 0.42], largo: 0.95, alto: 1.45, su: 14, lato: 0 }
const IN_PIEDI = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)
const G = { angolo: -72 * RAD, scarto: 0, giro: 0, ghieraStretta: 0, pesoMesso: null, daTogliere: [], voti: {}, mov: creaMovimenti() }
const S = ctx.S
let passo = null // passo attivo
let k = 0
let soloUno = false
let finita = false
const serie = ctx.serie // stelle delle ruote dell'ordine già finite e posate sul bancale
let bancale = null

// ---------- scena ----------
function componi(st) {
  Object.assign(G, { S, scena: S.scena, p: st.pezzi, m: st.misure })
  const { p, m } = G
  st.fermi.getObjectByName('lampada').visible = false // coprirebbe il lavoro
  G.ruota = new T.Group()
  S.scena.add(G.ruota, p.leva, p.tiravalvole, p.pistola, p.ghiera, p.albero)
  G.ruota.add(p.cerchio)
  G.valori = preparaGomma(T, p.gomma, S.ogniMaglia)
  G.forma = (nome) => ['uFatto', 'uDentro', 'uTallone', 'uGonfia'].forEach((u, i) => { G.valori[u].value = GOMMA[nome][i] })
  G.posto = (n) => new T.Vector3(POSTI[n].p[0], m.banco + 0.006 + POSTI[n].p[1], POSTI[n].p[2])
  G.segno = creaSegno(S.scena)
  G.mano = creaMano($('#mano'), S)
  G.ombra = ombraContatto(0.37)
  S.scena.add(G.ombra)

  const man = creaManometro()
  man.gruppo.position.set(0, 0.0735, 0.135)
  p.pistola.add(man.gruppo)
  G.man = { valore: 0, trema: 0, passo: (dt) => man.segna(G.man.valore, dt, G.man.trema) }

  // equilibratrice: schermo, vassoio con i pesi, gancio della ghiera
  const e = new T.Vector3().fromArray(m.equilibratrice)
  p.albero.position.copy(e)
  G.schermo = creaSchermo()
  G.schermo.maglia.position.fromArray(m.schermo).add(new T.Vector3(0, 0.008, 0.0375))
  G.schermo.maglia.rotation.x = -12 * RAD
  S.scena.add(G.schermo.maglia)
  const vassoio = new T.Group()
  vassoio.position.fromArray(m.vassoio)
  vassoio.rotation.x = 24 * RAD
  const scritte = creaEtichette(0.78)
  scritte.position.set(0, 0.024, 0.162)
  vassoio.add(scritte)
  G.pesi = []
  N.pesi.tagli.forEach((g, i) => {
    for (let j = 0; j < 3; j++) {
      const w = p.peso.clone()
      w.position.set(-0.2925 + i * 0.195 + (j - 1) * 0.004, 0.014, 0.085 - j * 0.07)
      w.scale.set((0.7 + g / 90) * 1.7, 1.7, 1.9) // nel vassoio si vedono più grandi; in mano tornano veri
      w.userData.grammi = g
      vassoio.add(w)
      G.pesi.push(w)
    }
  })
  S.scena.add(vassoio)
  G.gancio = new T.Vector3(e.x + 0.315, e.y - 0.31, -0.345)
  const perno = new T.Mesh(new T.CylinderGeometry(0.0155, 0.0155, 0.09, 24), new T.MeshStandardMaterial({ color: 0x9ea3a8, metalness: 0.9, roughness: 0.3 }))
  perno.rotation.x = Math.PI / 2
  perno.position.copy(G.gancio).z += 0.02
  S.scena.add(perno)

  // tubo dell'aria dalla presa sul muro alla pistola
  const tubo = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: 0x2a62a6, roughness: 0.45 }))
  tubo.castShadow = tubo.receiveShadow = true
  S.scena.add(tubo)
  const prima = new T.Vector3()
  const a = new T.Vector3()
  const b = new T.Vector3()
  G.tubo = () => {
    p.pistola.updateMatrixWorld()
    p.pistola.localToWorld(a.set(0, 0.013, 0.306))
    if (a.distanceToSquared(prima) < 1e-7) return
    prima.copy(a)
    p.pistola.localToWorld(b.set(0, 0.008, 0.40))
    b.y = Math.min(b.y, a.y - 0.04)
    tubo.geometry.dispose()
    const alto = Math.max(m.banco + 0.012, (b.y + m.banco) / 2)
    tubo.geometry = new T.TubeGeometry(new T.CatmullRomCurve3([a.clone(), b.clone(), new T.Vector3(Math.max(0.6, (b.x + 0.8) / 2), alto, 0.38),
      new T.Vector3(0.84, m.banco + 0.012, 0.30), new T.Vector3(0.95, 0.74, 0.0), new T.Vector3(0.97, 0.86, -0.7), new T.Vector3(0.98, 1.17, -1.03)]), 56, 0.006, 8)
  }
}

// mette ogni cosa come deve essere all'inizio del passo n (serve anche per rifare un passo solo)
function prepara(n) {
  const { p, m, ruota } = G
  G.mov.ferma()
  G.segno.via()
  aria(0)
  motore(0)
  for (const o of G.daTogliere.splice(0)) if (o !== G.pesoMesso || n <= 6) o.removeFromParent()
  if (n <= 6) { G.pesoMesso?.removeFromParent(); G.pesoMesso = null }
  posaAttrezzi(p, m)
  for (const t of Object.keys(POSTI)) p[t].rotation.order = 'XYZ'
  G.man.valore = G.man.trema = 0
  const macchina = n === 5 || n === 6
  ruota.position.fromArray(macchina ? m.equilibratrice : m.ruota)
  ruota.quaternion.setFromEuler(new T.Euler(0, G.angolo, 0))
  ruota.rotation.order = 'XYZ'
  const monta = (o, si) => { if (si) { ruota.add(o); o.visible = true } else o.removeFromParent() }
  monta(p.valvola, n >= 1)
  posaValvola(T, p.valvola, m)
  p.valvola.scale.setScalar(1)
  monta(p.gomma, n >= 3)
  p.gomma.position.set(0, n === 3 ? 0.036 : 0, 0)
  p.gomma.rotation.set(0, G.scarto, 0)
  G.forma(n === 3 ? 'fuori' : n === 4 ? 'sgonfia' : 'finita')
  monta(p.copricerchio, n > 7)
  p.copricerchio.position.set(0, 0.0785, 0)
  p.copricerchio.rotation.set(0, 0, 0)
  G.ghieraStretta = 0
  const avvitata = n === 6
  p.ghiera.position.copy(avvitata ? new T.Vector3().fromArray(m.equilibratrice).add(new T.Vector3(0, 0, 0.0365)) : G.gancio)
  p.ghiera.quaternion.setFromAxisAngle(new T.Vector3(0, 0, 1), 0.3).multiply(IN_PIEDI)
  if (avvitata) G.ghieraStretta = 0.3 - G.giro || 1e-6
  if (macchina) giraRuota(G, G.giro)
  G.schermo.mostra({})
}

// ---------- ordine dei passi ----------
async function vaiAlPasso(n, viaggio = true) {
  k = n
  passo = null
  finita = false
  const { ruota, p, m } = G
  segnaPassi()
  // la ruota va dal banco all'equilibratrice e ritorno
  if (viaggio && n === 5) {
    S.inquadra({ guarda: [0.8, 1.05, 0], largo: 1.5, alto: 1.4, su: 24, lato: 0 })
    suona.prendi()
    await sposta(G, ruota, new T.Vector3().fromArray(m.equilibratrice), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), G.giro).multiply(IN_PIEDI), 1.25, 0.28)
    suona.posa()
  }
  if (viaggio && n === 7) {
    G.ghieraStretta = 0
    const z = p.ghiera.position.clone().add(new T.Vector3(0, 0, 0.12))
    await sposta(G, p.ghiera, z, null, 0.3, 0)
    await sposta(G, p.ghiera, G.gancio, null, 0.35, 0.02)
    S.inquadra({ guarda: [0.8, 1.05, 0], largo: 1.5, alto: 1.4, su: 24, lato: 0 })
    await sposta(G, ruota, new T.Vector3().fromArray(m.ruota), new T.Quaternion().setFromEuler(new T.Euler(0, G.angolo, 0)), 1.25, 0.28)
    suona.metallo()
  }
  prepara(n)
  passo = PASSI[n](G)
  S.inquadra(passo.vista)
  G.mano.nuovo()
  if (ctx.inizioPasso(n >= 5 ? 'equilibratrice' : 'smontagomme', n >= 5 ? n - 5 : n)) G.mano.subito() // mini tutorial della prima volta
}

let nascondiAiuto = () => {}
G.finito = (voto = 1, testo = '') => {
  nascondiAiuto()
  G.voti[k] = { voto, testo }
  passo = null
  G.segno.via()
  if (!soloUno && voto > 0.6) suona.bene()
  if (soloUno || (k === ULTIMO && ctx.ultimo)) mostraFine()
  else if (k === ULTIMO) ctx.avanti(CONTANO.map((i) => G.voti[i]?.voto ?? 1)) // la catena continua in un altro ambiente
  else setTimeout(() => vaiAlPasso(k + 1), 260)
}

async function mostraFine() {
  passo = null
  soloUno = false
  const { ruota } = G
  prepara(8)
  k = PASSI.length
  segnaPassi()
  S.inquadra(VISTA_FINE)
  // la ruota si alza in piedi sul supporto, per guardarla bene
  await sposta(G, ruota, new T.Vector3(0, G.m.banco + 0.318, 0.2), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 0.4).multiply(IN_PIEDI), 0.9, 0.05)
  finita = true
  G.fineQuat = ruota.quaternion.clone()
  stelle()
}

const ICONA_VIDEO = '<svg viewBox="0 0 24 24"><rect x="2" y="4.5" width="20" height="15" rx="4.5" fill="currentColor"/><path d="M10 8.8v6.4l5.4-3.2z" fill="#e58a1f"/></svg>'
const ICONA_ANCORA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M19.5 3v4.6h-4.6"/></svg>'
const STELLA = 'M12 2.2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.2l-6 3.3 1.300-6.700-5-4.600 6.800-.800z'
const CONTANO = [2, 3, 4, 6].filter((i) => i >= PRIMO && i <= ULTIMO) // gomma, leve, aria, pesi: i passi dove conta la precisione
const ICONA_FATTO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5 9.5-10"/></svg>'
// torna al capannone con il pezzo fatto a mano e le sue stelle
function consegnaAlCapannone(n) {
  ctx.consegna(n, ORDINE ? { serie: [...serie, n] } : {})
}

function stelle() {
  const voti = CONTANO.map((i) => [i, G.voti[i] || { voto: 1, testo: '' }])
  const tutti = [...ctx.votiPrima, ...voti.map(([, v]) => v.voto)] // anche i lavori fatti prima nella catena
  const media = tutti.reduce((s, v) => s + v, 0) / tutti.length
  const n = media > 0.97 ? 5 : 1 + Math.min(3, Math.floor(media * 4.1))
  const peggio = voti.reduce((a, b) => (b[1].voto < a[1].voto ? b : a))[0]
  const f = $('#fine')
  f.innerHTML = `<div class="stelle">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'si' : ''}" style="animation-delay:${0.25 + i * 0.13}s"><path d="${STELLA}"/></svg>`).join('')}</div>
    <div class="voti">${voti.map(([i, v]) => `<span class="${v.voto < 0.97 ? 'male' : ''}"><b>${v.testo}</b>${TESTI.passi[i]}</span>`).join('')}</div>
    <div class="tasti">${n < 5
      ? `<button class="tasto" data-fai="rifai">${TESTI.rifai}</button><button class="tasto" data-fai="video">${ICONA_VIDEO}${TESTI.video}</button>${n < MIN ? '' : `<button class="tasto forte" data-fai="fatto" aria-label="${TESTI.capannone.bene}">${ICONA_FATTO}</button>`}`
      : `<button class="tasto forte" data-fai="fatto">${ICONA_FATTO}${TESTI.capannone.bene}</button>`}</div>`
  f.classList.add('si')
  for (let i = 1; i <= n; i++) setTimeout(suona.bip, 250 + i * 130)
  f.onclick = async (e) => {
    const cosa = e.target.closest('[data-fai]')?.dataset.fai
    if (!cosa) return
    f.onclick = null
    if (cosa === 'fatto') return ORDINE && serie.length + 1 < ORDINE ? prossimaRuota(n) : consegnaAlCapannone(n)
    if (cosa === 'video') {
      $('#video').classList.add('si')
      $('#video i').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 2500, fill: 'forwards' })
      await new Promise((r) => setTimeout(r, 2600))
      $('#video').classList.remove('si')
      const perfetti = { 2: '0°', 3: '100%', 4: String(N.aria.giusta).replace('.', ','), 6: '0 g' }
      for (const i of CONTANO) G.voti[i] = { voto: 1, testo: perfetti[i] }
      G.scarto = 0
      G.p.gomma.rotation.set(0, 0, 0)
      return stelle()
    }
    f.classList.remove('si')
    if (cosa === 'ancora') { if (ctx.votiPrima.length) return location.reload(); G.voti = {}; G.scarto = 0; G.angolo = -72 * RAD; G.giro = 0; return vaiAlPasso(PRIMO, false) }
    soloUno = true
    vaiAlPasso(peggio, false)
  }
}

// ---------- ordine speciale: la ruota finita si posa sul bancale e si prende il cerchio dopo, senza lasciare la scena ----------
function creaBancale() {
  const b = new T.Group()
  const legno = new T.MeshStandardMaterial({ color: 0xb98a58, roughness: 0.9 })
  const L = BANCALE.lato
  const asse = (w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), legno); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; b.add(m) }
  for (const x of [-L / 2 + 0.05, 0, L / 2 - 0.05]) asse(0.1, BANCALE.alto * 0.6, L, x, BANCALE.alto * 0.3, 0)
  for (let i = 0; i < 5; i++) asse(L, BANCALE.alto * 0.4, L / 6, 0, BANCALE.alto * 0.8, -L / 2 + L / 10 + i * (L - L / 5) / 4)
  b.position.set(BANCALE.x, BANCALE.terra, BANCALE.z)
  G.scena.add(b)
  return b
}
// ruota finita, già posata: un disegno semplice (gomma, cerchio, coperchio) che resta sul bancale
function ruotaPosata(i) {
  const R = G.m.raggioGomma
  const h = BANCALE.passo
  const g = new T.Group()
  const gomma = new T.Mesh(new T.CylinderGeometry(R, R, h, 40), new T.MeshStandardMaterial({ color: 0x232327, roughness: 0.85 }))
  const cerchio = new T.Mesh(new T.CylinderGeometry(R * 0.66, R * 0.66, h * 1.02, 40), new T.MeshStandardMaterial({ color: 0xc4c8cc, metalness: 0.8, roughness: 0.35 }))
  const tappo = new T.Mesh(new T.CylinderGeometry(R * 0.2, R * 0.2, h * 1.06, 24), new T.MeshStandardMaterial({ color: 0x8e949a, metalness: 0.8, roughness: 0.3 }))
  g.add(gomma, cerchio, tappo)
  g.traverse((o) => { o.castShadow = o.receiveShadow = true })
  g.position.copy(postoSulBancale(i))
  g.rotation.y = i * 0.7
  return g
}
const postoSulBancale = (i) => new T.Vector3(BANCALE.x, BANCALE.terra + BANCALE.alto + BANCALE.passo * (i + 0.5), BANCALE.z)
async function prossimaRuota(n) {
  serie.push(n)
  const i = serie.length - 1
  const { ruota } = G
  $('#fine').classList.remove('si')
  finita = false
  nascondiAiuto()
  const dove = postoSulBancale(i)
  S.inquadra({ guarda: [dove.x + 0.45, 0.55, 0.2], largo: 2.4, alto: 2.2, su: 24, lato: 0 })
  suona.prendi()
  await sposta(G, ruota, dove, new T.Quaternion().setFromEuler(new T.Euler(0, i * 0.7, 0)), BANCALE.posa + 0.4, 0.25)
  suona.posa()
  const posata = ruotaPosata(i)
  G.scena.add(posata)
  // la ruota vera lascia il posto al cerchio nuovo
  ruota.visible = false
  await new Promise((r) => setTimeout(r, 250))
  G.voti = {}; G.scarto = 0; G.angolo = -72 * RAD; G.giro = 0
  await vaiAlPasso(PRIMO, false)
  const attivo = passo
  passo = null
  const fine = ruota.position.clone()
  ruota.position.add(new T.Vector3(BANCALE.daDestra, 0.25, 0))
  ruota.visible = true
  S.inquadra({ guarda: [0.35, 1.0, 0.05], largo: 2.4, alto: 1.6, su: 28, lato: 0 })
  suona.prendi()
  await sposta(G, ruota, fine, null, BANCALE.arrivo, 0.25)
  suona.posa()
  S.inquadra(attivo.vista)
  passo = attivo
}

function segnaPassi() {
  const dentro = k >= PRIMO && k <= ULTIMO
  $('.passi b').textContent = dentro ? TESTI.passi[k] : ''
  document.querySelectorAll('.passi i').forEach((el, i) => {
    const j = i - ctx.base + PRIMO
    el.className = i < ctx.base ? 'fatto' : j > ULTIMO ? '' : j < k ? 'fatto' : j === k ? 'ora' : ''
  })
  $('.passi').style.visibility = ''
  $('#aiuto').style.visibility = dentro ? '' : 'hidden'
}

// ---------- tocchi: un dito lavora (o gira la vista se tocca lo sfondo), due dita girano il pezzo ----------
function tocchi() {
  const el = $('#tela')
  const tela = { addEventListener: (t, f) => el.addEventListener(t, f, { signal: ctx.segnale }), setPointerCapture: (id) => el.setPointerCapture(id) }
  const dita = new Map()
  let lavora = null // dito che sta lavorando
  let torsione = null
  const vistaDita = creaGestiVista(S)
  const d = (e) => ({ x: e.clientX, y: e.clientY })
  const tra = () => { const [a, b] = [...dita.values()]; return Math.atan2(b.y - a.y, b.x - a.x) }
  tela.addEventListener('pointerdown', (e) => {
    sveglia()
    tela.setPointerCapture(e.pointerId)
    dita.set(e.pointerId, d(e))
    G.mano?.tocco()
    if (dita.size === 1 && passo?.giu(d(e))) lavora = e.pointerId
    if (dita.size === 2) torsione = tra()
  })
  tela.addEventListener('pointermove', (e) => {
    const prima = dita.get(e.pointerId)
    if (!prima) return
    const ora = d(e)
    dita.set(e.pointerId, ora)
    if (lavora === null) vistaDita.muovi(dita, ora.x - prima.x, ora.y - prima.y)
    G.mano?.tocco()
    if (dita.size === 2 && passo?.torci && lavora !== null) {
      const t = tra()
      passo.torci(-giroCorto(t - torsione))
      torsione = t
    }
    if (lavora === e.pointerId && !(dita.size === 2 && passo?.stato?.() === 'pronto')) passo?.muovi(ora)
  })
  const via = (e) => {
    if (!dita.delete(e.pointerId)) return
    vistaDita.fine()
    const provato = lavora === e.pointerId
    if (provato) { lavora = null; passo?.su(d(e)) }
    if (provato || !dita.size) G.mano?.lascia(provato)
  }
  tela.addEventListener('pointerup', via)
  tela.addEventListener('pointercancel', via)
}

function ogniFotogramma(dt) {
  G.mov.passo(dt)
  passo?.anima(dt)
  G.segno.passo(dt)
  G.man.passo(dt)
  G.tubo()
  G.mano.passo(dt, passo?.mano())
  // ombra di contatto: più leggera quando la ruota è alta
  const r = G.ruota.position
  const sul = Math.abs(r.x) < 0.8 ? Math.max(0, 1 - (r.y - G.m.banco - 0.08) * 4) : 0
  G.ombra.position.set(r.x, G.m.banco + 0.002, r.z)
  G.ombra.scale.setScalar(G.p.gomma.parent === G.ruota ? 1 : 0.62)
  G.ombra.material.opacity = sul
  if (finita) {
    const t = performance.now() / 1000
    G.ruota.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.sin(t * 0.7) * 0.45).multiply(G.fineQuat)
  }
}

nascondiAiuto = ctx.nascondiAiuto
tocchi()
$('#aiuto').onclick = () => G.mano.subito()
componi(ctx.amb.st)
if (ORDINE > 1) bancale = creaBancale()
if (PRIMO > 0) { G.giro = 0; G.ruota.position.fromArray(G.m.equilibratrice) }
await vaiAlPasso(PRIMO, false)
S.inquadra(passo.vista, true)
if (ctx.prova) Object.assign(window, { G, vaiAlPasso, mostraFine, passoOra: () => passo, kOra: () => k })
return { ogni: ogniFotogramma }
}
