// Esempio del capannone visto dall'alto (dati finti): si compra un macchinario dall'ufficio e lo si mette dove si vuole
// sulla griglia (si trascina e si gira); tenendolo premuto si sposta. Si assume un operaio che lo fa lavorare. I pezzi
// aspettano sui tavolini, passano al macchinario dopo (a mano o su un nastro a rulli disegnato col dito, un pezzo per
// quadretto), finiscono sul bancale dello spiazzo e il furgone del cliente li porta via.
import * as T from 'three'
import { creaScena, PARTI } from './scena.js'
import { TESTI, N } from './dati.js'
import { creaMano, creaMovimenti, cade, piano, limita, vibraAccesa, cambiaVibra } from './aiuti.js'
import { sveglia, suona, cambiaSuoni, suoniAccesi } from './suoni.js'
import { bloccaTocchiBrowser } from './tocchi.js'
import { creaCatena } from './catena.js'
import { leggi, scrivi, azzera, azzeraORipristina } from './salvataggio.js'
import { creaFinestra } from './finestra.js'
import { mostraPremio } from './pubblicita.js'
import { compra } from './acquisti.js'
import { creaSchermate } from './schermate.js'
import { creaObiettivi } from './obiettivi.js'
import { creaBacheca } from './bacheca.js'
import { creaTerreni } from './terreni.js'
import { aspetto } from './aspetti.js'
import { creaTrasporti } from './trasporti.js'
import { creaTunnelFreni } from './tunnel-freni.js'
import { creaTutorial } from './tutorial.js'
import { creaEsterno, muoviEsterno, mostraSfondo, apriPosti, percorsoCamion, POSTI, SPOSTA } from './esterno.js'
import { senzaTutorial } from './prova.js'
import { compatta, creaIstanze, creaSquadre } from './compatta.js'

bloccaTocchiBrowser()
const $ = (s) => document.querySelector(s)
const TX = TESTI.capannone
const C = N.capannone
const K = creaCatena(C)
const V = (x, y, z = 0) => new T.Vector3(x, z, -y) // dal disegno di Blender (y verso il fondo) alla scena
const lavorano = () => G.macchine.filter((m) => !m.edificio)
const G = { soldi: C.soldi, gemme: 0, terreni: { nord: false, est: false }, trasporti: {}, archivio: {}, luogo: 1, deposito: {}, ob: {}, sf: {}, punti: 0, speciali: [], inCorso: 0, attese: [], nSpeciali: 0, mat: { ...C.scorteIniziali }, magazziniere: false, auto: {}, ordini: [], storia: [], tot: { fatti: 0, venduti: 0, ruote: {}, stelle: {} }, alSecondo: 0, macchine: [], operai: [], pila: [], venduto: 0, furgoni: [], prenotati: 0, consegne: { spazio: 1, velocita: 1, camion: 1, grandi: 1, scala: 1 }, guida: 0, tut: 0, tutN: 0, tutNFatto: false, tutO: 0, tutOFatto: false, bac: { muro: 'nord', t: 0 }, suB: null, sug: null, rifaiMini: false, tutFlag: {}, tutFatto: false, quant: 1, arrivano: 0, su: null, nastroModo: false, disegno: null, scorta: 0 }
let S, Z, mano
// consegne: ogni voce ha dei livelli (valori e prezzi in dati.json → consegne)
const CS = C.consegne
const livCons = (v) => G.consegne[v]
// i salvataggi di prima avevano 10 livelli di "Più camion": ora un livello è un camion (chi ne aveva tiene i suoi)
const consegneSalvate = (c) => (!c || c.scala ? c : { ...c, camion: CS.camionPrima[(c.camion || 1) - 1] || 1, scala: 1 })
// i camion non superano maxCamion (dati.json): 3 nel reparto ruote, di più nei reparti futuri
const valCons = (v, l = G.consegne[v]) => (v === 'camion' ? Math.min(CS.maxCamion, CS[v].valori[l - 1]) : CS[v].valori[l - 1])
const capSpiazzo = () => valCons('spazio')
const bonusCamion = () => 1 + CS.bonusGrandi * (livCons('grandi') - 1)
const mov = creaMovimenti()

// ---------- numeri corti ----------
const ICONA_VIDEO = '<svg viewBox="0 0 24 24"><rect x="2" y="4.500" width="20" height="15" rx="4.500" fill="currentColor"/><path d="M10 8.800v6.400l5.400-3.200z" fill="#e58a1f"/></svg>'
const corto = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1).replace('.', ',') + 'K' : Math.round(n).toLocaleString('it')
const MONETA = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f2b61c"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#b97f0c" stroke-width="1.6"/></svg>'
function conti(salta) {
  $('#soldi').textContent = corto(G.soldi)
  $('#gemme').textContent = corto(G.gemme)
  if (salta) { const c = $('#soldi').parentElement; c.classList.remove('salta'); void c.offsetWidth; c.classList.add('salta') }
}

// ---------- avviso di una riga, sparisce da solo ----------
let avvisoT = 0
function avviso(t) {
  const a = $('#avviso')
  a.textContent = t
  a.classList.add('si')
  clearTimeout(avvisoT)
  avvisoT = setTimeout(() => a.classList.remove('si'), 2000)
}

// ---------- finestra a schede: mezza pagina che si apre a tutta (finestra.js); le schermate sono in schermate.js ----------
let tut = null
const FIN = creaFinestra({ sveglia, suona, puo: (az, v) => !tut || tut.puoAz(az, v), dopo: () => tut?.aggiorna(), testi: { allarga: TX.ui.allarga, riduci: TX.ui.riduci } })
const chiudi = () => FIN.chiudi()
// finestra semplice con una sola scheda
function apri(titolo, html, az = {}) { FIN.apri({ titolo, schede: [{ id: 'u', nome: titolo, html: () => html }], az }) }
const tasto = (az, testo, v = '', prezzo) => `<button class="tasto forte" data-az="${az}" data-v="${v}">${testo}${prezzo ? `<span class="prezzo">${MONETA}${corto(prezzo)}</span>` : ''}</button>`
const dati = (voci) => `<div class="dati">${voci.map(([k, v]) => `<span><b>${v}</b>${k}</span>`).join('')}</div>`

function paga(n) {
  if (G.soldi < n) { avviso(TX.pochi); return false }
  G.soldi -= n
  conti()
  return true
}

// ---------- livello della fabbrica: ogni pezzo venduto dà punti; salendo si sblocca altro ----------
const livelloOra = () => K.livello(G.punti).l
const sbloccato = (lv) => livelloOra() >= (lv || 1)
function guadagno(soldi) {
  const prima = livelloOra()
  G.punti += soldi * C.punti
  G.tot.soldi = (G.tot.soldi || 0) + soldi
  G.storia.push([Date.now(), soldi])
  const ora = livelloOra()
  mostraLivello()
  if (ora > prima) { suona.bene(); avviso(`${TX.nuovoLivello}: ${ora}`) }
  salva()
}
function mostraLivello() {
  const L = K.livello(G.punti)
  $('#liv-n').textContent = L.l
  $('#liv-anello').style.strokeDashoffset = String(100 - Math.round(L.q * 100))
}
// la bacheca: fogli con i progressi veri e numero dei premi da ritirare (si rifà solo se cambia qualcosa)
function aggiornaBacheca() {
  if (!OB || !bacheca3d) return
  if (OB.aggiorna()) salva()
  const n = G.guida >= 3 ? OB.pronti() : 0
  bacheca3d.aggiorna(G.speciali.map((o) => ({ ...o, lavori: stradaOrdine(o).length })), n)
}
// ---------- ordini speciali: sulla bacheca ci sono 5 ordini; se ne accetta uno e il lavoro a mano parte da solo, pezzo dopo pezzo ----------
const ordineInCorso = () => G.speciali.find((o) => o.id === G.inCorso) || null
// ogni ordine chiede un prodotto finito (tipo) e una strada di macchinari: corti pagano meno, lunghi di più (C.speciali.tipi)
const tipoOrdine = (o) => C.speciali.tipi[o.tipo] || C.speciali.tipi.ruota
const stradaOrdine = (o) => tipoOrdine(o).strada
const stadioOrdine = (o) => C.macchine[stradaOrdine(o).at(-1)].esce
const moltiplicaLavori = (o) => 1 + C.speciali.extraLavoro * (stradaOrdine(o).length - 1)
// il pezzo finito è quello che chiede l'ordine?
const combacia = (o, p) => p.stadio === stadioOrdine(o) && (!tipoOrdine(o).ruota || (p.modello || 'citta') === o.modello) && (!tipoOrdine(o).verniciato || p.verniciato) && p.stelle >= o.stelle
// premio previsto di tutto l'ordine
function valorePrevisto(o) {
  if (o.tutorial) return C.tutorial.paga
  const un = K.valore({ stadio: stadioOrdine(o), tipo: stradaOrdine(o).includes('forno') ? 'lega' : 'acciaio', inCasa: true, stelle: o.stelle, modello: o.modello })
  return Math.round(un * C.speciali.paga * moltiplicaLavori(o)) * o.n
}
// materiali per finire tutto l'ordine: quello che ogni macchinario della strada consuma a ogni pezzo, più il cerchio comprato della prima macchina se non ci sono pezzi in entrata
function fabbisognoOrdine(o) {
  const resta = o.n - o.fatti
  const serve = {}
  stradaOrdine(o).map(macchinaDi).forEach((x, i) => {
    const k = C.macchine[x.nome]
    if (k.usa) serve[k.usa] = (serve[k.usa] || 0) + resta
    if (i !== 0) return
    if (k.tutti) { // il montaggio: un materiale per ogni parte che non è già sul tavolino
      for (const g of gruppiDi(k)) {
        const st = g.find((s) => oppureDi(k).includes(s))
        const ci = x.entrata.filter((p) => g.includes(p.stadio)).length
        if (st && !prodottoDaMacchina(st) && resta > ci) serve[st] = (serve[st] || 0) + resta - ci
      }
    } else for (const o of oppureDi(k)) if (!prodottoDaMacchina(o)) serve[o] = (serve[o] || 0) + Math.max(0, resta - x.entrata.length)
  })
  return serve
}
// macchinario della strada dell'ordine (uno per nome, libero)
const macchinaDi = (nome) => G.macchine.find((x) => x.nome === nome && !x.edificio && !x.su)
// sempre C.speciali.massimo ordini in bacheca: quelli finiti o scaduti tornano dopo C.speciali.ogni secondi (G.attese), anche a gioco chiuso
function controllaSpeciale() {
  const O = C.speciali
  const ora = Date.now()
  const prima = G.speciali.length
  G.speciali = G.speciali.filter((o) => o.accettato || ora <= o.scade) // quelli non accettati scadono, quello accettato resta
  for (let i = G.speciali.length; i < prima; i++) G.attese.push(ora + O.ogni * 1000)
  if (G.speciali.length !== prima) { aggiornaBacheca() }
  G.attese = G.attese.filter((x) => x > ora)
  if (tut?.attivo()) { if (tut.passoId() === 'bacheca' && !G.speciali.length && !G.inCorso && macchinaDi('smontagomme')) ordineTutorial(); return }
  if (livelloOra() < O.livello) return
  let nuovi = 0
  while (G.speciali.length + G.attese.length < O.massimo && nuovoOrdine()) nuovi++
  if (!nuovi) return
  suona.bene()
  avviso(TX.nuovoSpeciale)
  aggiornaBacheca()
  salva()
}
function ordineTutorial() {
  G.speciali.push({ id: 1, tipo: 'montata', modello: 'citta', n: 1, stelle: 1, fatti: 0, scade: Date.now() + C.speciali.durata * 1000, accettato: false, incasso: 0, tutorial: true })
  suona.bene()
  aggiornaBacheca()
  salva()
}
// un ordine nuovo, diverso da quelli in bacheca: solo lavori dei macchinari che si hanno, e mai più lungo di C.speciali.durataMax secondi
function nuovoOrdine() {
  const O = C.speciali
  // i primi ordini (dopo il tutorial) contano come già comprati i macchinari che il tutorial fa comprare (O.dalTutorial: l'equilibratrice)
  const ho = (nome) => G.macchine.some((x) => x.nome === nome && !x.edificio) || (G.nSpeciali < O.massimo && O.dalTutorial.includes(nome))
  let tipi = Object.entries(O.tipi).filter(([, t]) => t.strada.every(ho))
  if (!tipi.length) return false
  G.nSpeciali++
  const modelli = Object.keys(C.ruote).filter((k) => sbloccato(C.ruote[k].livello))
  const caso = (lista) => lista[Math.floor(Math.random() * lista.length)]
  const tra = ([da, a]) => da + Math.floor(Math.random() * (a - da + 1))
  const uguale = (a, b) => a.tipo === b.tipo && a.modello === b.modello && a.n === b.n && a.stelle === b.stelle
  let o = null
  for (let prova = 0; prova < 40; prova++) {
    let sorte = Math.random() * tipi.reduce((a, [, t]) => a + t.peso, 0)
    const [tipo, t] = tipi.find(([, x]) => (sorte -= x.peso) < 0) || tipi[0]
    const secondi = t.strada.reduce((a, x) => a + (O.tempoMano[x] || 30), 0)
    const massimo = Math.max(1, Math.floor(O.durataMax / secondi))
    o = { tipo, modello: t.ruota ? caso(modelli) : null, n: Math.min(massimo, tra(O.quanti)), stelle: tra(O.stelle) }
    if (!G.speciali.some((x) => uguale(x, o))) break
  }
  const id = Math.max(0, ...G.speciali.map((x) => x.id)) + 1
  G.speciali.push({ id, ...o, fatti: 0, scade: Date.now() + O.durata * 1000, accettato: false, incasso: 0 })
  return true
}
// video: un ordine che non piace lascia subito il posto a uno nuovo
function cambiaOrdine(id) {
  const i = G.speciali.findIndex((x) => x.id === id && !x.accettato)
  if (i < 0 || !nuovoOrdine()) return
  G.speciali[i] = G.speciali.pop()
  aggiornaBacheca()
  salva()
}
// video: l'ordine che doveva arrivare arriva subito
function saltaAttesa() {
  if (!G.attese.length) return
  G.attese.sort((a, b) => a - b).shift()
  controllaSpeciale()
  salva()
}
// accettato: il lavoro a mano parte da solo
function accettaOrdine(id) {
  const o = G.speciali.find((x) => x.id === id)
  if (!o || o.accettato || G.inCorso) return
  const manca = stradaOrdine(o).find((nome) => !macchinaDi(nome))
  if (manca) return avviso(`${TX.serve}: ${TX.macchine[manca]}`) // l'ordine aspetta
  // l'ordine parte solo se ci sono tutti i materiali per finirlo; partendo, restano da parte per lui
  const serve = fabbisognoOrdine(o)
  const tutorial = !!o.tutorial
  const mancante = Object.entries(serve).find(([k, n]) => (G.mat[k] || 0) < n)
  if (mancante && !tutorial) return avviso(`${TX.serve}: ${TX.materiali[mancante[0]]} ${mancante[1]}`)
  o.riserva = {}
  for (const [k, n] of Object.entries(serve)) {
    if (tutorial) G.mat[k] = Math.max(G.mat[k] || 0, n) // nel tutorial i materiali mancanti sono un regalo, per non restare bloccati
    G.mat[k] -= n
    o.riserva[k] = n
  }
  rifaiMagazzino()
  o.accettato = true
  G.inCorso = o.id
  aggiornaBacheca()
  tut?.segna('ordineAccettato')
  salva()
  FIN.chiudi()
  continuaOrdine()
}
// entra nel lavoro a mano per il prossimo pezzo dell'ordine (parte dalla smontagomme)
function continuaOrdine() {
  const o = ordineInCorso()
  if (!o || o.fatti >= o.n) return
  const m = macchinaDi(stradaOrdine(o)[0])
  if (!m || !puoiAMano(m, true)) { avviso(TX.specialeFermo); return }
  FIN.chiudi()
  entraAMano(m)
}
// un pezzo dell'ordine è pronto (con le stelle chieste): si conta e parte il successivo, o l'ordine è finito
let voloOrdine = true // false: il pezzo si conta senza il volo sul foglio (ruote intermedie di una serie)
function pezzoPerOrdine(o, pezzo, m) {
  o.fatti++
  o.incasso += Math.round(K.valore(pezzo) * C.speciali.paga * moltiplicaLavori(o) * bonusCamion())
  if (o.tutorial) o.incasso = C.tutorial.paga
  contaVenduto(pezzo)
  salva()
  if (!voloOrdine) return aggiornaBacheca()
  // aspetta che la schermata di caricamento sia sparita
  const prima = () => new Promise((ok) => { const t = setInterval(() => { if ($('#velo').classList.contains('via')) { clearInterval(t); setTimeout(ok, 550) } }, 100) })
  if (o.fatti >= o.n) { // ultimo pezzo: niente avvisi e niente volo, subito e solo la ricompensa
    clearTimeout(avvisoT)
    $('#avviso').classList.remove('si')
    aggiornaBacheca()
    return prima().then(() => SC.ordineFinito(o))
  }
  // la ruota finita vola ad arco sul foglio dell'ordine, il foglio pulsa e il contatore sale; poi parte la ruota dopo
  const A = C.speciali.volo
  const da = m && posTavolo(m, 'uscita') ? P3(posTavolo(m, 'uscita'), 0.8) : bacheca3d.gruppo.position.clone().setY(1)
  bacheca3d.gruppo.updateMatrixWorld(true)
  const a = bacheca3d.gruppo.localToWorld(new T.Vector3(0, -0.15, 0.2))
  pezzo.o.rotation.set(0, 0, 0)
  pezzo.o.position.copy(da)
  // poi la camera inquadra il tratto e la ruota vola
  prima().then(() => {
    const mezzo = da.clone().lerp(a, 0.5)
    const vicino = Math.max(8, da.distanceTo(a) + 5)
    S.inquadra({ ...C.vista, guarda: [mezzo.x, mezzo.y, mezzo.z], largo: vicino, alto: vicino * 0.9 })
    S.scena.add(pezzo.o)
    return mov.vai(A.secondi, (q) => {
      pezzo.o.position.lerpVectors(da, a, q)
      pezzo.o.position.y += Math.sin(q * Math.PI) * A.arco
      pezzo.o.scale.setScalar(2.4 - 1.2 * q)
      pezzo.o.rotation.x = q * Math.PI * 2
    })
  }).then(() => {
    S.scena.remove(pezzo.o)
    suona.bene()
    aggiornaBacheca()
    bacheca3d.pulsa()
    setTimeout(() => {
      S.inquadra(C.vista)
      continuaOrdine()
    }, A.pausa * 1000)
  })
}
// il pagamento arriva una volta sola, alla fine (x2 con il video)
function pagaOrdine(o, moltiplica) {
  const v = o.incasso * moltiplica
  for (const [k, n] of Object.entries(o.riserva || {})) G.mat[k] = (G.mat[k] || 0) + n // se avanza qualcosa torna in magazzino
  rifaiMagazzino()
  G.speciali = G.speciali.filter((x) => x !== o)
  G.inCorso = 0
  if (!o.tutorial) G.attese.push(Date.now() + C.speciali.ogni * 1000)
  G.soldi += v
  G.venduto += o.n
  if (!o.tutorial) guadagno(v) // la paga del tutorial serve a comprare: non dà punti livello
  conti(true)
  suona.bene()
  aggiornaBacheca()
  avviso(TX.specialeFatto)
  tut?.segna('ordinePagato')
  salva()
}
// ---------- griglia del pavimento: quadretti da 1 metro ----------
const Q = C.griglia
let GW = 0
let GH = 0
let X0 = 0
let Y0 = 0
let fisso = null // 0 libero, 1 muro o arredo, 2 spiazzo, 3 bancale
let occ = null // 0 libero, -1 arredo, -2 spiazzo, -3 bancale, >0 macchinario (id), <= -10 nastro (-10 - id)
let passa = null // dove possono camminare gli operai
const centroCella = (i, j) => ({ x: X0 + (i + 0.5) * Q, y: Y0 + (j + 0.5) * Q })
const cellaDi = (p) => [Math.floor((p.x - X0) / Q), Math.floor((p.y - Y0) / Q)]
const dentro = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH
const chiave = (i, j) => j * GW + i
const P3 = (p, h = 0) => V(p.x, p.y, h)
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const VICINI = [[1, 0], [0, 1], [-1, 0], [0, -1]] // est, nord, ovest, sud
// le aree aperte: il montaggio (sempre) e, comprati, i Grezzi (lotto 'nord') e il Controllo (lotto 'est') con il loro passaggio di 3 m verso il montaggio
function areeAperte() {
  const M = Z.misure
  const c = M.capannone
  const R = [[c.x0, c.y0, c.x1, c.y1]]
  // ogni lotto comprato apre il suo capannone e il passaggio di 3 m che lo collega al capannone prima (misure di Blender)
  for (const t of M.terreni) if (G.terreni[t.id] && t.luogo === G.luogo) R.push(t.r, t.passaggio) // i lotti dell'altro luogo non ci sono
  return R
}
function preparaGriglia() {
  const M = Z.misure
  const m = M.mondo // tutto il mondo: la griglia e' gia' grande abbastanza per i capannoni da comprare
  X0 = m.x0
  Y0 = m.y0
  GW = Math.round((m.x1 - m.x0) / Q)
  GH = Math.round((m.y1 - m.y0) / Q)
  fisso = new Int8Array(GW * GH)
  const [bx, by] = M.bancale
  const sp = M.spiazzo
  const su = (p, r, m) => p.x > r[0] - m && p.x < r[2] + m && p.y > r[1] - m && p.y < r[3] + m
  // la fascia davanti alla bacheca va con il muro nord; le pareti interne del montaggio non si attraversano
  const ostacoli = [fasciaBac(G.bac), ...M.pareti] // gli arredi non sono più posti vietati fissi: si spostano (le pareti stanno sulle righe dei quadretti)
  const aree = areeAperte()
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const p = centroCella(i, j)
      let f = 0
      // fuori dai capannoni aperti (terreno non ancora comprato, spazio tra i capannoni)
      if (!aree.some((r) => su(p, r, 0))) f = 1
      for (const r of ostacoli) if (su(p, r, 0.1)) f = 1
      if (su(p, sp, 0)) f = 2
      if (su(p, [bx - 0.6, by - 0.4, bx + 0.6, by + 0.4], 0.1)) f = 3
      fisso[chiave(i, j)] = f
    }
  }
}
function occupa() {
  occ = new Int32Array(GW * GH)
  passa = new Uint8Array(GW * GH)
  for (let k = 0; k < occ.length; k++) occ[k] = -fisso[k]
  for (const m of G.macchine) if (!m.su) for (const [i, j] of m.celle) occ[chiave(i, j)] = m.id
  for (const n of nastri) for (const [i, j] of n.celle) occ[chiave(i, j)] = -10 - n.id
  for (let k = 0; k < occ.length; k++) passa[k] = occ[k] === 0 || occ[k] === -2 ? 1 : 0
  // davanti ai macchinari si cammina (ma non sui tavolini)
  for (const m of G.macchine) {
    if (m.su || m.arredo) continue
    for (let col = 0; col < m.w; col++) {
      if (col === m.tav.entrata || col === m.tav.entrata2 || col === m.tav.uscita) continue
      if (eMag(m) && postiPile(m).includes(col)) continue
      const [i, j] = cellaMacchina(m, col, 0)
      if (dentro(i, j)) passa[chiave(i, j)] = 1
    }
  }
}

// ---------- macchinari: corpo, fila davanti (operaio e tavolini), girati di 90 gradi alla volta ----------
// Sistema del macchinario: un rettangolo; colonne da 0 a w-1, righe da 0 (davanti: operaio e tavolini) a d.
const ruota = (a, b, r) => (r === 0 ? [a, b] : r === 1 ? [-b, a] : r === 2 ? [-a, -b] : [b, -a])
function cellaMacchina(m, col, row) { const [a, b] = ruota(col + 1, row, m.giro); return [m.ancora[0] + a, m.ancora[1] + b] }
function puntoMacchina(m, col, row) { const [a, b] = ruota(col + 1, row, m.giro); return { x: X0 + (m.ancora[0] + a + 0.5) * Q, y: Y0 + (m.ancora[1] + b + 0.5) * Q } }
function calcolaCelle(m) {
  const celle = []
  for (let col = 0; col < m.w; col++) celle.push(cellaMacchina(m, col, 0))
  for (let row = 1; row <= m.d; row++) for (let col = 0; col < m.w; col++) celle.push(cellaMacchina(m, col, row))
  m.celle = celle
  m.lavoratore = puntoMacchina(m, m.c, 0)
}
const posTavolo = (m, chi) => (m.tav[chi] == null ? null : puntoMacchina(m, m.tav[chi], 0))
// zona di rispetto: quadretti a meno di C.margine da un altro macchinario posato
function zonaAltri(m) {
  const z = new Uint8Array(GW * GH)
  const r = C.margine
  for (const o of G.macchine) {
    if (o === m || o.su || o.arredo) continue // gli arredi non vogliono spazio intorno
    for (const [i, j] of o.celle) {
      for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) if (dentro(a, b)) z[chiave(a, b)] = 1
    }
  }
  return z
}
// regola di posto (dati.json → reparti): ogni macchinario si posa solo nel capannone del suo tipo.
// Per ora i capannoni sono il capannone di partenza (montaggio) e i due terreni (grezzi a nord, controllo a est).
// I reparti dei luoghi nuovi non hanno ancora i loro capannoni: lì i macchinari si posano ovunque.
const CAPANNONE_DI = {}
const TERRENO_DI = {} // macchinario → lotto da comprare dove si posa (senza lotto: il capannone di partenza)
for (const r of Object.values(C.reparti)) for (const [cap, d] of Object.entries(r.capannoni)) for (const n of d.macchine) { CAPANNONE_DI[n] = cap; TERRENO_DI[n] = d.terreno || null }
function rettCapannone(nome) {
  const M = Z.misure
  if (!TERRENO_DI[nome]) return [M.capannone.x0, M.capannone.y0, M.capannone.x1, M.capannone.y1]
  return M.terreni.find((t) => t.id === TERRENO_DI[nome]).r
}
const capannoneGiusto = (m) => {
  const cap = CAPANNONE_DI[m.nome]
  if (!cap || m.edificio || m.arredo) return null
  const r = rettCapannone(m.nome)
  const ok = m.celle.every(([i, j]) => { const p = centroCella(i, j); return p.x > r[0] && p.x < r[2] && p.y > r[1] && p.y < r[3] })
  return ok ? null : cap
}
const valida = (m) => {
  const z = zonaAltri(m)
  return m.celle.every(([i, j]) => dentro(i, j) && occ[chiave(i, j)] === 0 && !z[chiave(i, j)]) && !capannoneGiusto(m)
}
let ultimoId = 0
// edifici che si spostano come i macchinari: capanno del magazzino (cresce) e ufficio (si abbellisce). Stanno in G.macchine con edificio: true
const ED = { magazzino: null, magazzinoFreni: null, ufficio: null }
const eMagNome = (n) => n === 'magazzino' || n === 'magazzinoFreni'
const eMag = (m) => eMagNome(m.nome)
const modelloEdificio = (nome, livello) => {
  const E = C.edifici[nome]
  return eMagNome(nome) ?E.misure[E.livelli[Math.min(livello, E.livelli.length) - 1].misura].modello : E.rifiniture[Math.min(livello, E.rifiniture.length) - 1].modello
}
// nel luogo 2 magazzino e ufficio hanno un altro aspetto ("luogo2-<modello>"), stessa impronta
const pezzoEdificio = (nome, livello) => {
  const mod = modelloEdificio(nome, livello)
  return (G.luogo === 2 && Z.pezzi['luogo2-' + mod]) || Z.pezzi[mod]
}
const misuraEdificio = (nome, livello) => {
  const E = C.edifici[nome]
  return eMagNome(nome) ? E.misure[E.livelli[Math.min(livello, E.livelli.length) - 1].misura] : E.misure[0]
}
// arredi spostabili (banco, carrello, fusti...): pezzi a parte, con impronta e posto di partenza scritti da Blender in misure-zona.json
// Il posto di partenza si può cambiare dall'officina (dati.json → capannone.posti: { nome: [x, y] }).
const arredoDi = (nome) => {
  const a = Z.misure.arredi?.[nome]
  const p = C.posti?.[nome]
  return a && p ? { ...a, x: p[0], y: p[1] } : a
}
function nuovaMacchina(nome, salvata) {
  const ed = C.edifici[nome]
  const ar = arredoDi(nome)
  const k = ed || ar ? { scala: 1, prezzo: 0 } : C.macchine[nome]
  const livello0 = salvata?.livello || 1
  const corpo = (ed ? pezzoEdificio(nome, livello0) : Z.pezzi[nome]).clone()
  corpo.scale.setScalar(k.scala)
  const perno = new T.Group().add(corpo)
  const g = new T.Group().add(perno)
  S.scena.add(g)
  g.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(corpo)
  const misura = box.getSize(new T.Vector3())
  const cen = box.getCenter(new T.Vector3())
  if (!ed) { corpo.position.x -= cen.x; corpo.position.z -= cen.z }
  const ram = nome === 'pressa' ? Z.pezzi['pressa-ram']?.clone() : null // stelo e pressore: scendono mentre lavora
  if (ram) corpo.add(ram)
  for (const x of PARTI[nome] || []) if (Z.pezzi[x]) corpo.add(Z.pezzi[x].clone())
  const mis = ed ? misuraEdificio(nome, livello0) : null
  // rettangolo: almeno tavolino, operaio, tavolino; con più tipi di pezzi in entrata c'è posto anche per un secondo tavolino d'entrata
  const w = ed ? mis.w : ar ? Math.max(1, Math.ceil(misura.x / Q - 0.25)) : Math.max(C.macchine[nome].larghezza || ((C.macchine[nome].entra || []).length > 1 ? 4 : 3), Math.ceil(misura.x / Q - 0.25))
  const d = ed ? mis.d : ar ? Math.max(1, Math.ceil(misura.z / Q - 0.25)) - 1 : Math.max(1, Math.ceil(misura.z / Q - 0.25))
  const c = Math.floor((w - 1) / 2)
  const m = {
    id: salvata ? salvata.id : ++ultimoId, nome, g, perno, corpo, misura, w, d, c, giro: 0, angolo: 0, ancora: [0, 0], alto: 0.4, livello: 1, fatti: 0,
    ram, gira: (PARTI[nome] || []).map((x) => corpo.getObjectByName(x)).filter(Boolean), operaio: null, entrata: [], uscita: [], arrivano: 0, arrivano2: 0, nastro: null, nastriIn: [], nastriMatIn: [], su: true,
    tav: ed || ar ? { entrata: null, uscita: null, entrata2: null } : { entrata: K.conEntrata(nome) ? c - 1 : null, uscita: c + 1, entrata2: null }, mat: {}, fisso: { entrata: false, uscita: false, entrata2: false }, tavoli: {},
    edificio: !!(ed || ar), arredo: !!ar
  }
  if (ed || ar) ED[nome] = m
  const nuovo = ar && Z.pezzi['luogo2-' + nome.slice(7)] // l'arredo ha un'altra forma nel luogo 2 (stessa impronta)
  if (nuovo) {
    m.corpo2 = nuovo.clone()
    m.corpo2.scale.setScalar(k.scala)
    perno.add(m.corpo2)
    m.corpo.visible = G.luogo !== 2
    m.corpo2.visible = G.luogo === 2
  }
  for (const chi of ['entrata', 'uscita']) {
    if (m.tav[chi] == null) continue
    creaTavolo(m, chi)
  }
  m.tocco = aggiungiTocco(perno, misura.x, misura.y, misura.z, { tipo: 'macchina', m })
  G.macchine.push(m)
  if (salvata) { // dal salvataggio: già posato dove era
    ultimoId = Math.max(ultimoId, salvata.id)
    Object.assign(m, { ancora: salvata.ancora, giro: salvata.giro, angolo: salvata.angolo, livello: salvata.livello, fatti: salvata.fatti, tav: salvata.tav, mat: salvata.mat || {}, modello: salvata.modello, su: false })
    if (!m.edificio && K.conEntrata(nome) && m.tav.entrata == null)m.tav = { ...m.tav, entrata: c - 1 } // salvato quando partiva dal materiale (pressa pastiglie)
    if (m.tav.entrata != null && !m.tavoli.entrata) creaTavolo(m, 'entrata')
    if (m.tav.entrata2 != null && !m.tavoli.entrata2) creaTavolo(m, 'entrata2')
    calcolaCelle(m)
    aggiornaMacchina(m, true)
    occupa()
    return m
  }
  occupa()
  // compare sollevato nel primo spazio libero vicino al centro della vista
  const v = S.meta.guarda
  vicinoA(m, { x: v.x, y: -v.z })
  G.su = { m, nuovo: true, prezzo: k.prezzo }
  aggiornaMacchina(m, true)
  aggiornaSegni()
  avviso(TX.sposta)
}
function creaTavolo(m, chi) {
  m.tavoli[chi] = Z.pezzi.piano.clone()
  m.tavoli[chi].userData.tipo = 'tavolo'
  S.scena.add(m.tavoli[chi])
}
function cambiaModello(m) {
  const [rx, ry] = centroImpronta(m)
  const centro = { x: X0 + (m.ancora[0] + rx + 0.5) * Q, y: Y0 + (m.ancora[1] + ry + 0.5) * Q }
  m.perno.remove(m.corpo)
  m.corpo = pezzoEdificio(m.nome, m.livello).clone()
  m.perno.add(m.corpo)
  const mis = misuraEdificio(m.nome, m.livello)
  if (mis.w !== m.w || mis.d !== m.d) {
    m.w = mis.w
    m.d = mis.d
    m.c = Math.floor((m.w - 1) / 2)
    m.perno.remove(m.tocco)
    tocchi.splice(tocchi.indexOf(m.tocco), 1)
    m.tocco = aggiungiTocco(m.perno, m.w, 2.6, m.d, { tipo: 'macchina', m })
    m.su = true
    occupa()
    vicinoA(m, centro)
    m.su = false
    occupa()
    aggiornaMacchina(m, true)
  }
  rifaiMagazzino()
}
function centroImpronta(m) { return ruota((m.w + 1) / 2, m.d / 2, m.giro) }
function mettiCentro(m, fi, fj) {
  const [rx, ry] = centroImpronta(m)
  m.ancora = [Math.round(fi - rx), Math.round(fj - ry)]
  calcolaCelle(m)
  // resta dentro il capannone: se un pezzo esce, si sposta tutto indietro
  const is = m.celle.map((c) => c[0]), js = m.celle.map((c) => c[1])
  const di = Math.max(0, -Math.min(...is)) - Math.max(0, Math.max(...is) - (GW - 1))
  const dj = Math.max(0, -Math.min(...js)) - Math.max(0, Math.max(...js) - (GH - 1))
  if (di || dj) { m.ancora = [m.ancora[0] + di, m.ancora[1] + dj]; calcolaCelle(m) }
}
function vicinoA(m, p) {
  const fi = (p.x - X0) / Q - 0.5
  const fj = (p.y - Y0) / Q - 0.5
  for (let r = 0; r < 30; r++) {
    for (let di = -r; di <= r; di++) {
      for (let dj = -r; dj <= r; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
        mettiCentro(m, fi + di, fj + dj)
        if (valida(m)) return
      }
    }
  }
  mettiCentro(m, fi, fj)
}
function aggiornaMacchina(m, subito) {
  const c = m.arredo ? puntoMacchina(m, (m.w - 1) / 2, m.d / 2) : puntoMacchina(m, (m.w - 1) / 2, 1 + (m.d - 1) / 2)
  m.g.position.copy(P3(c))
  if (subito) { m.perno.rotation.y = m.angolo; m.perno.position.y = m.su ? m.alto : 0 }
  if (m.segnale) aggiornaSegnale(m)
  aspetto(m, C, Z.aspetti)
  if (eMag(m) && pileMat) rifaiMagazzino()
  for (const chi of ['entrata', 'entrata2', 'uscita']) {
    const t = m.tavoli[chi]
    if (!t) continue
    const p = posTavolo(m, chi)
    t.position.copy(P3(p))
    t.rotation.y = m.angolo
    if (chi === 'uscita') m.uscita.forEach((x, i) => { if (x.o.parent === S.scena) x.o.position.copy(PILA_TAVOLO(p, i)) })
  }
  rifaiPila(m, 'entrata')
}
// sposta: alza il macchinario; i nastri attaccati si staccano e i pezzi tornano nella scorta
function solleva(m) {
  for (const n of [m.nastro, ...m.nastriIn, ...m.nastriMatIn, ...(m.nastriMat || [])]) if (n) togliNastro(n, true)
  if (m.operaio) fermaOperaio(m.operaio)
  m.su = true
  if (eMag(m)) rifaiMagazzino()
  G.su = { m, nuovo: false, prima: { ancora: [...m.ancora], giro: m.giro, angolo: m.angolo, tav: { ...m.tav } } }
  occupa()
  mov.vai(0.2, (q) => { m.perno.position.y = m.alto * q })
  avviso(TX.sposta)
}
// il macchinario non entra nei posti vietati: va verso il dito e si ferma sull'ultimo posto dove può stare (poi scivola lungo il bordo)
function trascina(m, p) {
  if (G.su && G.su.m === m) G.su.perno = null
  const fi = (p.x - X0) / Q - 0.5
  const fj = (p.y - Y0) / Q - 0.5
  const prima = [...m.ancora]
  mettiCentro(m, fi, fj)
  const t = [...m.ancora]
  const sta = (a) => { m.ancora = [...a]; calcolaCelle(m); return valida(m) }
  const marcia = (da, a) => { // passo passo da `da` verso `a`: l'ultimo posto buono
    const n = Math.max(Math.abs(a[0] - da[0]), Math.abs(a[1] - da[1]))
    let ok = da
    for (let k = 1; k <= n; k++) {
      const q = [da[0] + Math.round(((a[0] - da[0]) * k) / n), da[1] + Math.round(((a[1] - da[1]) * k) / n)]
      if (!sta(q)) break
      ok = q
    }
    return ok
  }
  let meta = t
  if (!sta(prima)) meta = t // già in un posto vietato (dopo una rotazione): segue il dito, finché non trova un posto buono
  else if (!sta(t)) {
    const r = marcia(prima, t)
    const a = marcia(marcia(r, [t[0], r[1]]), t)
    const b = marcia(marcia(r, [r[0], t[1]]), t)
    const lont = (x) => Math.hypot(x[0] - t[0], x[1] - t[1])
    meta = [r, a, b].reduce((x, y) => (lont(y) < lont(x) ? y : x))
    if (!sta(meta)) meta = prima
  }
  sta(meta)
  if (m.ancora.join() !== prima.join()) { aggiornaMacchina(m); suona.tac() }
}
function gira(m) {
  // il perno resta lo stesso a ogni giro: ricalcolarlo dalla posizione arrotondata faceva scivolare il macchinario di mezzo quadretto a ogni giro
  const [rx, ry] = centroImpronta(m)
  const perno = (G.su && G.su.m === m && G.su.perno) || [m.ancora[0] + rx, m.ancora[1] + ry]
  m.giro = (m.giro + 1) % 4
  m.angolo += Math.PI / 2
  mettiCentro(m, perno[0], perno[1])
  const [sx, sy] = centroImpronta(m)
  const dopo = [m.ancora[0] + sx, m.ancora[1] + sy]
  if (G.su && G.su.m === m) G.su.perno = Math.hypot(dopo[0] - perno[0], dopo[1] - perno[1]) > 0.75 ? dopo : perno // se i muri lo hanno spinto, il perno nuovo è dove sta ora
  aggiornaMacchina(m)
  suona.metallo()
}
function posaMacchina() {
  const m = G.su.m
  if (!valida(m)) { const cap = capannoneGiusto(m); avviso(cap ? TX.altro[cap] : TX.nonCentra); return }
  const spostato = !G.su.nuovo
  scendi(m)
  rifaiMagazzino()
  if (spostato) tut?.segna('sposta')
}
// Annulla: il macchinario nuovo torna in negozio (soldi resi), quello spostato torna dov'era
function annullaMacchina() {
  const su_ = G.su
  const m = su_.m
  if (su_.nuovo) {
    G.su = null
    S.scena.remove(m.g)
    for (const t of Object.values(m.tavoli)) S.scena.remove(t)
    for (let k = tocchi.length - 1; k >= 0; k--) if (tocchi[k].userData.m === m) tocchi.splice(k, 1)
    G.macchine.splice(G.macchine.indexOf(m), 1)
    G.soldi += su_.prezzo
    conti()
    occupa()
    aggiornaSegni()
    return
  }
  const p = su_.prima
  m.ancora = p.ancora
  m.giro = p.giro
  m.angolo = p.angolo
  m.tav = p.tav
  calcolaCelle(m)
  aggiornaMacchina(m)
  scendi(m)
}
function scendi(m) {
  m.su = false
  G.su = null
  occupa()
  if (eMag(m)) rifaiMagazzino()
  mov.vai(0.4, (q) => { m.perno.position.y = m.alto * (1 - q) }, cade).then(() => suona.metallo())
  if (m.operaio) m.operaio.compiti = [{ stato: 'va', punti: cammino(piano2d(m.operaio.g.position), m.lavoratore) || [P3(m.lavoratore)] }]
  salva()
}
const piano2d = (v) => ({ x: v.x, y: -v.z })

// ---------- catena: chi viene dopo, quanto vale il pezzo ----------
// il macchinario dopo per questo pezzo (fra quelli con l'operaio); se non c'è, il pezzo va allo spiazzo e si vende
function dopo(m, stadio) {
  // chi usa il pezzo come materiale ed è già pieno non conta: il pezzo va in magazzino
  const c = K.prossimo(m, stadio, G.macchine.filter((x) => x.operaio && !x.su)).filter((x) => !perMateriale(x, stadio) || haPosto(x, 0, stadio))
  // ogni catena lavora sulla sua linea: i macchinari uguali che portano il pezzo (fornitori) si dividono quelli che lo ricevono, in ordine di acquisto.
  // 2 fornitori e 2 riceventi: uno a testa. 1 fornitore e 2 riceventi: alterna. Se non gli resta nessuno, aiuta chi c'è.
  const fornitori = G.macchine.filter((x) => x.nome === m.nome && x.operaio && !x.su)
  const dove = (x) => G.macchine.indexOf(x)
  const riceventi = c.slice().sort((a, b) => dove(a) - dove(b))
  const io = fornitori.indexOf(m)
  let miei = riceventi.filter((_, i) => i % fornitori.length === io)
  if (!miei.length) miei = riceventi
  const giro = miei.filter((x) => haPosto(x, 0, stadio))
  if (giro.length) { m.turnoDopo = (m.turnoDopo || 0) + 1; return giro[m.turnoDopo % giro.length] }
  return miei[0] || null
}
// aspetto del pezzo: cerchio (grezzo, saldato, verniciato, in lega), ruota con la gomma, scatola, gomma da sola
const PILA_FRENI = { gommaGrezza: 'gomma-grezza-pila', discoFuso: 'disco-fuso-pila', discoGrezzo: 'disco-grezzo-pila', disco: 'disco-pila', discoVern: 'disco-verniciato', ferodo: 'ferodo-pila', pastCruda: 'pastiglia-cruda-pila', pastiglia: 'pastiglia-pila', pastFinita: 'pastiglia-finita', corpoPinza: 'corpo-pinza-pila', pinza: 'pinza-pila', freno: 'freno-pila', frenoOk: 'freno-pila', frenoImballato: 'freno-scatola' }
const TINTE = { grezzo: 0x6f6a64, colato: 0x8d8a84, lega: 0xe4e7ea, verniciato: 0x2e3238 }
function modelloPezzo(p) {
  const nome = PILA_FRENI[p.stadio] || (p.stadio === 'imballata' ? 'scatola-pila' : p.stadio === 'gomma' ? 'gomma-pila' : ['montata', 'equilibrata', 'collaudata'].includes(p.stadio) ? 'ruota-pila' : 'cerchio-pila')
  const o = Z.pezzi[nome].clone()
  const tinta = p.stadio === 'verniciato' || p.verniciato ? TINTE.verniciato : p.tipo === 'lega' && p.stadio !== 'colato' ? TINTE.lega : TINTE[p.stadio]
  if (tinta != null) o.traverse((x) => { if (x.isMesh && /cerchio/.test(x.material.name)) { x.material = x.material.clone(); x.material.color.setHex(tinta) } })
  const largo = K.eRuota(p) ? C.ruote[p.modello]?.scala ?? 1 : 1
  o.scale.set(largo, 1, largo)
  o.position.set(0, -100, 0) // nasce fuori vista: chi lo crea lo mette al suo posto
  S.scena.add(o)
  return o
}
function iconaRuota(k) {
  const r = C.ruote[k] || C.ruote.citta
  const g = 11 * r.spalla // spessore della gomma
  const c = 11 - g // raggio del cerchio
  const lega = r.cerchio === 'lega'
  const tass = Array.from({ length: r.tasselli }, (_, i) => { const a = (i / r.tasselli) * Math.PI * 2; return `<rect x="-1.4" y="-11.6" width="2.8" height="2.4" rx=".8" fill="#2b2b2e" transform="translate(12 12) rotate(${(a * 180) / Math.PI})"/>` }).join('')
  const raggi = Array.from({ length: lega ? 5 : 0 }, (_, i) => `<rect x="-.9" y="${-c + 1.2}" width="1.8" height="${c - 2.6}" rx=".9" fill="#9aa1a8" transform="translate(12 12) rotate(${i * 72})"/>`).join('')
  return `<svg class="ico" viewBox="0 0 24 24"><defs><radialGradient id="g-${k}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#54545a"/><stop offset="1" stop-color="#1f1f22"/></radialGradient>
    <radialGradient id="c-${k}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${lega ? '#f4f6f8' : '#c9cdd2'}"/><stop offset="1" stop-color="${lega ? '#aab1b8' : '#7b8087'}"/></radialGradient></defs>
    ${tass}<circle cx="12" cy="12" r="11" fill="url(#g-${k})"/><circle cx="12" cy="12" r="${c}" fill="url(#c-${k})"/>${raggi}<circle cx="12" cy="12" r="${Math.max(1.2, c * 0.28)}" fill="#6b7178"/></svg>`
}
// icona di un ordine speciale secondo il prodotto che chiede
function iconaOrdine(o) {
  const t = o.tipo || 'ruota'
  if (t === 'ruota' || t === 'montata') return iconaRuota(o.modello)
  const goccia = '<circle cx="19" cy="19" r="4.5" fill="#e07a24"/><path d="M19 15.500c1.500 2 2.300 3 2.300 4a2.300 2.300 0 0 1-4.600 0c0-1 .8-2 2.300-4z" fill="#fff0d8"/>'
  const spunta = '<circle cx="18.500" cy="18.500" r="5.500" fill="#3f9b57"/><path d="M15.800 18.600l2 2 3.400-3.800" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>'
  if (t === 'collaudata') return iconaRuota(o.modello).replace('</svg>', `${spunta}</svg>`)
  const tondo = (c, extra = '') => `<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${c}"/><circle cx="12" cy="12" r="4.500" fill="#6b7178"/><circle cx="12" cy="12" r="1.800" fill="#e4e8ec"/>${extra}</svg>`
  const pinza = '<path d="M13 2.500c5 .8 8.500 4.800 8.500 9.500s-3.500 8.700-8.500 9.500l-.8-5c2.300-.5 3.800-2.300 3.800-4.500s-1.500-4-3.800-4.500z" fill="#d9534a"/>'
  if (t === 'disco') return tondo('#b9bfc6')
  if (t === 'discoVern') return tondo('#4a4e55', goccia)
  if (t === 'pastFinita') return '<svg class="ico" viewBox="0 0 24 24"><path d="M3 9q9-6 18 0l-1.500 8q-7.500-3-15 0z" fill="#4a4a50"/><path d="M4 18.500q8-3 16 0v2.500q-8-3-16 0z" fill="#9aa1a8"/></svg>'
  if (t === 'pinza') return `<svg class="ico" viewBox="0 0 24 24">${pinza}<circle cx="16.500" cy="12" r="1.500" fill="#f2b3ae"/></svg>`
  if (t === 'freno') return tondo('#b9bfc6', pinza)
  if (t === 'frenoOk') return tondo('#b9bfc6', pinza + spunta)
  if (t === 'frenoImballato') return '<svg class="ico" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="16" rx="2.500" fill="#cfa66a"/><rect x="2" y="5" width="20" height="5" rx="2.500" fill="#b8905a"/><circle cx="12" cy="15.500" r="4.500" fill="#b9bfc6"/><path d="M13 11.200a4.400 4.400 0 0 1 0 8.600z" fill="#d9534a"/><circle cx="12" cy="15.500" r="1.400" fill="#6b7178"/></svg>'
  const sfumato = (id, c1, c2) => `<defs><radialGradient id="${id}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>`
  const buchi = Array.from({ length: 5 }, (_, i) => `<circle cx="12" cy="${12 - 6.500}" r="1.600" fill="#5d6268" transform="rotate(${i * 72} 12 12)"/>`).join('')
  const raggi = Array.from({ length: 5 }, (_, i) => `<rect x="-.9" y="-9.500" width="1.800" height="6.500" rx=".9" fill="#8f979e" transform="translate(12 12) rotate(${i * 72})"/>`).join('')
  const disco = (id, c1, c2, dentro) => `<svg class="ico" viewBox="0 0 24 24">${sfumato(id, c1, c2)}<circle cx="12" cy="12" r="11" fill="url(#${id})"/>${dentro}<circle cx="12" cy="12" r="2.800" fill="#6b7178"/></svg>`
  if (t === 'cerchio') return disco('o-cerchio', '#c9cdd2', '#7b8087', buchi)
  if (t === 'verniciato') return disco('o-verniciato', '#f2b070', '#c8702a', buchi)
  if (t === 'lega') return disco('o-lega', '#f4f6f8', '#aab1b8', raggi)
  if (t === 'gomma') return `<svg class="ico" viewBox="0 0 24 24">${sfumato('o-gomma', '#54545a', '#1f1f22')}<circle cx="12" cy="12" r="11" fill="url(#o-gomma)"/><circle cx="12" cy="12" r="5.500" fill="#2b2b2e"/></svg>`
  if (t === 'ruotaVerniciata') return iconaRuota(o.modello).replace('</svg>', `${goccia}</svg>`)
  const scatola = `<rect x="2" y="5" width="20" height="16" rx="2.500" fill="#cfa66a"/><rect x="2" y="5" width="20" height="5" rx="2.500" fill="#b8905a"/><rect x="10" y="5" width="4" height="9" fill="#e8c880"/><circle cx="12" cy="16" r="3.400" fill="#3a3a40"/><circle cx="12" cy="16" r="1.800" fill="#c4c8cc"/>`
  return `<svg class="ico" viewBox="0 0 24 24">${scatola}${t === 'completa' ? goccia : ''}</svg>`
}
// pile: sui tavolini d'attesa, sul bancale dello spiazzo alla fine
const SPIAZZO = 'spiazzo'
// pile da 4 ruote: prima due sul bancale, poi altre sul pavimento dello spiazzo (file davanti e dietro)
const PILE_X = [-0.3, 0.3, -1.0, 1.0, -1.7, 1.7]
const PILE_Y = [0, 0.6, -0.6]
const PILA_BANCALE = (i) => {
  const p = Math.floor(i / 4)
  const k = p % PILE_X.length
  return V(Z.misure.bancale[0] + PILE_X[k], Z.misure.bancale[1] + PILE_Y[Math.floor(p / PILE_X.length) % PILE_Y.length], (k < 2 && p < 2 ? 0.122 : 0.012) + (i % 4) * 0.196)
}
const PILA_TAVOLO = (p, i) => P3(p, 0.77 + i * 0.2)
// il macchinario prende questo pezzo come materiale (non dal tavolino d'entrata): la gomma allo smontagomme
const perMateriale = (d, stadio) => d !== SPIAZZO && stadio != null && !K.accetta(d.nome, stadio) && [].concat(C.macchine[d.nome].usa || []).includes(stadio)
const haPosto = (d, via = 0, stadio) => d === SPIAZZO ? G.pila.length + G.arrivano < capSpiazzo() : perMateriale(d, stadio) ? (d.mat[stadio] || 0) + (d.arrivanoMat || 0) < C.nastro.scortaMacchina : d.entrata.filter((x) => (x.via || 0) === via && (!C.macchine[d.nome]?.tutti || gruppoDi(C.macchine[d.nome], x.stadio) === gruppoDi(C.macchine[d.nome], stadio))).length + (via ? d.arrivano2 : d.arrivano) < C.attesa
function prenota(d, via = 0, stadio) { if (d === SPIAZZO) G.arrivano++; else if (perMateriale(d, stadio)) d.arrivanoMat = (d.arrivanoMat || 0) + 1; else if (via) d.arrivano2++; else d.arrivano++ }
function disdici(d, via = 0, stadio) { if (d === SPIAZZO) G.arrivano--; else if (perMateriale(d, stadio)) d.arrivanoMat--; else if (via) d.arrivano2--; else d.arrivano-- }
function consegna(pezzo, d, via = 0) {
  const da = pezzo.o.getWorldPosition(new T.Vector3())
  if (d === SPIAZZO && (pezzo.stadio === 'gomma' || pezzo.stadio === 'gommaGrezza')) { // la gomma grezza senza rifilatrice va in magazzino come gomma
    disdici(d)
    S.scena.add(pezzo.o)
    const a = P3(portaMagazzino(), 0.6)
    return mov.vai(0.3, (q) => { pezzo.o.position.lerpVectors(da, a, q); pezzo.o.position.y += Math.sin(q * Math.PI) * 0.2 }).then(() => {
      S.scena.remove(pezzo.o)
      G.mat.gomma = (G.mat.gomma || 0) + 1
      rifaiMagazzino()
      suona.gomma()
    })
  }
  if (perMateriale(d, pezzo.stadio)) { // va dritto fra i materiali del macchinario
    disdici(d, via, pezzo.stadio)
    S.scena.add(pezzo.o)
    const a = posTavolo(d, 'entrata') ? P3(posTavolo(d, 'entrata'), 0.77) : d.o?.position.clone() || da
    return mov.vai(0.3, (q) => { pezzo.o.position.lerpVectors(da, a, q); pezzo.o.position.y += Math.sin(q * Math.PI) * 0.2 }).then(() => {
      S.scena.remove(pezzo.o)
      d.mat[pezzo.stadio] = (d.mat[pezzo.stadio] || 0) + 1
      suona.gomma()
    })
  }
  const lista = d === SPIAZZO ? G.pila : d.entrata
  if (via && d.tav?.entrata2 == null) via = 0
  const quanti = d === SPIAZZO ? lista.length : lista.filter((x) => (x.via || 0) === via && latoPila(d, x) === latoPila(d, pezzo)).length
  const a = d === SPIAZZO ? PILA_BANCALE(quanti) : PILA_TAVOLO(posTavolo(d, via ? 'entrata2' : 'entrata'), quanti)
  if (d !== SPIAZZO) a.x += latoPila(d, pezzo)
  disdici(d, via)
  if (d === SPIAZZO) ultimoPezzo = Date.now()
  else pezzo.via = via
  lista.push(pezzo)
  S.scena.add(pezzo.o)
  pezzo.o.rotation.set(0, 0, 0)
  pezzo.o.position.copy(da)
  return mov.vai(0.3, (q) => { pezzo.o.position.lerpVectors(da, a, q); pezzo.o.position.y += Math.sin(q * Math.PI) * 0.2 }).then(() => suona.gomma())
}

// ---------- strade a piedi: quadretti liberi, anche in diagonale senza tagliare gli spigoli ----------
function dritta(punti) { // toglie i punti in mezzo a un tratto dritto
  const r = [punti[0]]
  for (let i = 1; i < punti.length; i++) {
    const p = punti[i]
    if (dist(p, r[r.length - 1]) < 0.01) continue
    if (r.length >= 2) {
      const a = r[r.length - 2]
      const b = r[r.length - 1]
      if (Math.abs((b.x - a.x) * (p.y - b.y) - (b.y - a.y) * (p.x - b.x)) < 1e-4) r.pop()
    }
    r.push(p)
  }
  return r
}
function cammino(a, b) { // punti del mondo → punti da percorrere; null se non c'è strada
  const [ai, aj] = cellaDi(a)
  const [bi, bj] = cellaDi(b)
  const ok = (i, j) => dentro(i, j) && (passa[chiave(i, j)] === 1 || (i === ai && j === aj) || (i === bi && j === bj))
  if (!dentro(ai, aj) || !dentro(bi, bj)) return null
  const costo = new Float64Array(GW * GH).fill(Infinity)
  const da = new Int32Array(GW * GH).fill(-1)
  const aperti = [chiave(ai, aj)]
  costo[chiave(ai, aj)] = 0
  const h = (k) => { const dx = Math.abs((k % GW) - bi); const dy = Math.abs(((k / GW) | 0) - bj); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy) }
  const fine = chiave(bi, bj)
  while (aperti.length) {
    let im = 0
    for (let k = 1; k < aperti.length; k++) if (costo[aperti[k]] + h(aperti[k]) < costo[aperti[im]] + h(aperti[im])) im = k
    const n = aperti[im]
    aperti[im] = aperti[aperti.length - 1]
    aperti.pop()
    if (n === fine) {
      const celle = []
      for (let k = n; k >= 0; k = da[k]) celle.push(centroCella(k % GW, (k / GW) | 0))
      return dritta([a, ...celle.reverse().slice(1, -1), b]).slice(1).map((p) => P3(p))
    }
    const i = n % GW
    const j = (n / GW) | 0
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue
        const ni = i + di
        const nj = j + dj
        if (!ok(ni, nj)) continue
        if (di && dj && (!ok(i + di, j) || !ok(i, j + dj))) continue
        const g = costo[n] + (di && dj ? 1.414 : 1)
        const k = chiave(ni, nj)
        if (g < costo[k]) { if (costo[k] === Infinity) aperti.push(k); costo[k] = g; da[k] = n }
      }
    }
  }
  return null
}
// dove sta in piedi un operaio per usare un tavolino: accanto, nella fila davanti, dal lato del suo posto di lavoro
function inPiediPer(m, chi) {
  const col = m.tav[chi]
  if (Math.abs(col - m.c) <= 1) return m.lavoratore
  const s = Math.sign(m.c - col)
  for (let k = col + s; k !== m.c; k += s) if (k !== m.tav.entrata && k !== m.tav.entrata2 && k !== m.tav.uscita) return puntoMacchina(m, k, 0)
  return m.lavoratore
}
// materiali comprati che il macchinario può usare al posto del pezzo in entrata (uno, o più di uno per i macchinari "tutti")
const oppureDi = (k) => [].concat(k.oppure || [])
const gruppiDi = (k) => k.gruppi || k.entra.map((s) => [s])
const gruppoDi = (k, stadio) => gruppiDi(k).findIndex((g) => g.includes(stadio))
// macchinari "tutti" (il montaggio): per ogni tipo di pezzo, il pezzo sul tavolino o il materiale comprato; null se ne manca uno
function mistoTutti(m, mano) {
  const k = C.macchine[m.nome]
  const pezzi = []
  const mat = []
  for (const g of gruppiDi(k)) {
    const t = g.flatMap((st) => m.entrata.filter((x) => x.stadio === st))
    const x = mano ? t.find((y) => y.aMano) || t[0] : t.find((y) => !y.aMano)
    const st = g.find((s) => oppureDi(k).includes(s) && (mano ? haMateriale(m, s) : m.mat[s] > 0))
    if (x) pezzi.push(x)
    else if (st) mat.push(st)
    else return null
  }
  return { pezzi, mat }
}
// pezzi in entrata da lavorare adesso: uno solo, oppure (macchinari con "tutti", il montaggio) uno per ogni tipo richiesto; [] se non ci sono
function ingressi(m, mano) {
  const k = C.macchine[m.nome]
  if (k.tutti) return mistoTutti(m, mano)?.pezzi || []
  const i = mano ? Math.max(0, m.entrata.findIndex((x) => x.aMano)) : m.entrata.findIndex((x) => !x.aMano)
  return i >= 0 && m.entrata[i] ? [m.entrata[i]] : []
}
// i pezzi di tipi diversi sullo stesso tavolino stanno in due pile vicine
const latoPila = (m, x) => { const k = C.macchine[m.nome]; return k.tutti ? (gruppoDi(k, x.stadio) - (gruppiDi(k).length - 1) / 2) * 0.32 : 0 }
// pile rifatte dopo che un pezzo è stato tolto da sotto (il primo arrivato esce per primo)
function rifaiPila(m, chi = 'uscita') {
  if (chi === 'entrata' || chi === 'entrata2') {
    for (const v of [0, 1]) {
      const p = posTavolo(m, v ? 'entrata2' : 'entrata') || posTavolo(m, 'entrata')
      if (p) { const l = m.entrata.filter((x) => (x.via || 0) === v); l.forEach((x, i) => { if (x.o.parent === S.scena) { x.o.position.copy(PILA_TAVOLO(p, l.slice(0, i).filter((y) => latoPila(m, y) === latoPila(m, x)).length)); x.o.position.x += latoPila(m, x) } }) }
    }
    return
  }
  const p = posTavolo(m, chi)
  if (p) m[chi].forEach((x, i) => { if (x.o.parent === S.scena) x.o.position.copy(PILA_TAVOLO(p, i)) })
}
// ---------- magazzino dei materiali sullo spiazzo: pile per tipo, il camion li porta ----------
const MODELLO_MAT = { cerchio: 'cerchio-pila', gomma: 'gomma-pila', lamiera: 'lamiera-pila', vernice: 'vernice-pila', lingotto: 'lingotto-pila', mescola: 'mescola-pila', ghisa: 'ghisa-pila', ferodo: 'ferodo-pila', grezzo: 'grezzo-pila', gommaGrezza: 'gomma-grezza-pila', disco: 'disco-pila', pastiglia: 'pastiglia-pila', discoGrezzo: 'disco-grezzo-pila', pastCruda: 'pastiglia-cruda-pila', discoFuso: 'disco-fuso-pila', polvere: 'polvere-pila', alluminio: 'alluminio-pila', corpoPinza: 'corpo-pinza-pila', pinza: 'pinza-pila' }
const ALTO_MAT = { cerchio: 0.19, gomma: 0.195, lamiera: 0.016, vernice: 0.2, lingotto: 0.08, mescola: 0.1, ghisa: 0.09, ferodo: 0.1, grezzo: 0.19, gommaGrezza: 0.195, disco: 0.06, pastiglia: 0.1, discoGrezzo: 0.06, pastCruda: 0.1, discoFuso: 0.06, polvere: 0.12, alluminio: 0.09, corpoPinza: 0.1, pinza: 0.1 }
function modelloMateriale(k) {
  const o = Z.pezzi[MODELLO_MAT[k]].clone()
  o.position.set(0, -100, 0) // nasce fuori vista
  S.scena.add(o)
  return o
}
let pileMat = null
// colonne della fila davanti al capanno dove stanno le pile (la porta resta libera)
const postiPile = (m) => Array.from({ length: m.w }, (_, c) => c).filter((c) => c !== m.c && !(m.w % 2 === 0 && c === m.c + 1))
// ogni materiale sta nel suo magazzino: quello dei freni (nel centrale dei freni) tiene i materiali dei freni, l'altro tutti gli altri
const magDi = (k) => (C.materiali[k]?.magazzino === 'freni' ? ED.magazzinoFreni : ED.magazzino)
const livelloMag = (m = ED.magazzino) => { const L = C.edifici[m.nome].livelli; return L[Math.min(m.livello, L.length) - 1] }
const scortaDi = (k) => { const m = magDi(k); return m ? livelloMag(m).scorta : 0 }
// un materiale che un macchinario gia' posato produce da solo (cerchio dalla saldatrice, gomma dalla gommatrice) non si ordina e non si tiene piu' in magazzino
// Anche: con il primo macchinario di una linea (C.linee: forno o pressa per i cerchi, fonderia per i dischi...) non si vende
// più nessun pezzo di quella linea. Eccezione: se un macchinario tuo resterebbe fermo (nessuno gli porta il pezzo), si vende ancora.
function prodottoDaMacchina(k) {
  const posate = G.macchine.filter((m) => !m.edificio && !(G.su && G.su.m === m))
  const c_e = (n) => posate.some((m) => m.nome === n)
  const linea = (C.linee || []).find((l) => l.stadi.includes(k))
  const d = C.materiali[k]?.daMacchina
  if (!(d && c_e(d)) && !linea?.da.some(c_e)) return false
  const stadi = linea?.stadi || [k]
  const rifornito = (x) => posate.some((p) => stadi.includes(C.macchine[p.nome]?.esce) && K.prossimo(p, C.macchine[p.nome].esce, posate).includes(x))
  return !posate.some((x) => [].concat(C.macchine[x.nome]?.oppure || [], C.macchine[x.nome]?.usa || []).includes(k) && !rifornito(x))
}
// un materiale si ordina da quando si sblocca il macchinario che lo usa (livello del materiale) finché non posi quello che lo produce
const tipiMag = (m) => Object.keys(C.materiali).filter((k) => !prodottoDaMacchina(k) && (!m || magDi(k) === m))
function rifaiMagazzino() {
  for (const o of pileMat || []) S.scena.remove(o)
  pileMat = []
  for (const m of [ED.magazzino, ED.magazzinoFreni]) {
    if (!m || m.su) continue
    const posti = postiPile(m)
    const tipi = tipiMag(m).filter((k) => G.mat[k] > 0)
    tipi.forEach((k, i) => {
      const col = posti[Math.floor(i / 2)]
      if (col == null) return
      const c = puntoMacchina(m, col, 0)
      const [dx, dy] = ruota(i % 2 ? 0.25 : -0.25, 0, m.giro)
      const quanti = Math.min(6, Math.ceil((6 * G.mat[k]) / livelloMag(m).scorta))
      for (let n = 0; n < quanti; n++) {
        const o = modelloMateriale(k)
        o.position.copy(V(c.x + dx, c.y + dy, n * ALTO_MAT[k]))
        pileMat.push(o)
      }
    })
  }
}
const vicinoAlMagazzino = (k) => (magDi(k) || ED.magazzino).lavoratore
const portaMagazzino = (k) => { const m = magDi(k) || ED.magazzino; return puntoMacchina(m, m.c, 1) }
// segnale a terra davanti al macchinario fermo (motivo nella sua scheda e in un avviso)
function aggiornaSegnale(m) {
  if (!m.segnale) {
    const g = new T.Mesh(new T.CircleGeometry(0.42, 32), new T.MeshBasicMaterial({ color: 0xe7a094, toneMapped: false }))
    g.rotation.x = -Math.PI / 2
    S.scena.add(g)
    m.segnale = g
  }
  m.segnale.visible = !!m.motivo && !m.su
  m.segnale.position.copy(P3(m.lavoratore, 0.02))
}
function vicinoAlBancale() {
  const [bx, by] = Z.misure.bancale
  let meglio = null
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      if (!passa[chiave(i, j)]) continue
      const p = centroCella(i, j)
      const d = Math.hypot(p.x - (bx - 0.9), p.y - by)
      if (!meglio || d < meglio.d) meglio = { d, p }
    }
  }
  return meglio.p
}

// ---------- nastri a rulli: un pezzo per quadretto, disegnati col dito, dritti o con curve a 90 gradi ----------
const nastri = [] // { id, da, a, celle, punti, lungo, pezzi: [{ p, s }], pezzi3d, tocchi }
let ultimoNastro = 0
// a quale colonna della fila davanti si attacca un nastro che passa dal quadretto (i, j)
const TAVOLI = ['entrata', 'entrata2', 'uscita']
// quale delle due entrate di pezzi è libera (0 = primo tavolino, 1 = secondo)
const viaLibera = (m) => [0, 1].find((v) => !m.nastriIn.some((b) => b.via === v)) ?? -1
function attacco(m, i, j, chi) {
  if (chi === 'entrata' && m.tav.entrata == null) return null
  if (m.celle.some(([a, b]) => a === i && b === j)) return null
  let chiave_ = chi
  if (chi === 'entrata') {
    const v = viaLibera(m)
    if (v < 0 || (v === 1 && m.w < 4)) return null
    chiave_ = v ? 'entrata2' : 'entrata'
  }
  let meglio = null
  for (let col = 0; col < m.w; col++) {
    if (col === m.c) continue
    if (TAVOLI.some((x) => x !== chiave_ && m.fisso[x] && m.tav[x] === col)) continue
    const [a, b] = cellaMacchina(m, col, 0)
    if (Math.abs(a - i) + Math.abs(b - j) === 1 && (meglio == null || Math.abs(col - m.c) < Math.abs(meglio - m.c))) meglio = col
  }
  return meglio
}
// rullo dei materiali: si attacca a qualunque colonna della fila davanti, tranne la porta/operaio e i tavolini con un nastro
function attaccoLibero(m, i, j) {
  if (m.celle.some(([a, b]) => a === i && b === j)) return null
  let meglio = null
  for (let col = 0; col < m.w; col++) {
    if (col === m.c) continue
    if (TAVOLI.some((x) => m.fisso[x] && m.tav[x] === col)) continue
    const [a, b] = cellaMacchina(m, col, 0)
    if (Math.abs(a - i) + Math.abs(b - j) === 1 && (meglio == null || Math.abs(col - m.c) < Math.abs(meglio - m.c))) meglio = col
  }
  return meglio
}
const usaMateriali = (m) => !!(C.macchine[m.nome].usa || C.macchine[m.nome].oppure)
// da dove si parte col dito: tavolino d'uscita del macchinario, o fila davanti al magazzino (rullo dei materiali)
const attaccoDa = (m, i, j) => (m.edificio ? attaccoLibero(m, i, j) : attacco(m, i, j, 'uscita'))
function arrivoMat(i, j) {
  for (const d of lavorano()) {
    if (d.su || d.nastriMatIn.length >= C.nastro.entrateMat || !usaMateriali(d)) continue
    const col = attaccoLibero(d, i, j)
    if (col != null) return { d, col }
  }
  return null
}
// il tavolino va dove si attacca il nastro; se c'era l'altro, l'altro si sposta vicino all'operaio
function mettiTavolo(m, chi, col) {
  for (const altro of TAVOLI) {
    if (altro === chi || m.tav[altro] !== col) continue
    const libere = []
    for (let k = 0; k < m.w; k++) if (k !== m.c && k !== col && !TAVOLI.some((x) => x !== chi && m.tav[x] === k)) libere.push(k) // il posto lasciato da "chi" è libero (se no si scambiavano nel vuoto e il gioco si bloccava)
    libere.sort((a, b) => Math.abs(a - m.c) - Math.abs(b - m.c))
    m.tav[altro] = libere[0]
  }
  m.tav[chi] = col
  if (m.tav[chi] != null && !m.tavoli[chi]) creaTavolo(m, chi)
  aggiornaMacchina(m)
}
function vicinoSpiazzo(i, j) {
  for (const [di, dj] of VICINI) { const a = i + di; const b = j + dj; if (dentro(a, b) && fisso[chiave(a, b)] >= 2) return [a, b] }
  return null
}
// dove può finire il nastro che parte da m
function arrivo(m, i, j) {
  if (m.edificio) return arrivoMat(i, j)
  for (const d of G.macchine) {
    if (d === m || d.su || d.edificio || d.nastriIn.length >= C.nastro.entrate || !K.collegato(m.nome, d.nome)) continue
    const col = attacco(d, i, j, 'entrata')
    if (col != null) return { d, col }
  }
  // un rullo di pezzi può unirsi a un altro rullo di pezzi che porta a un macchinario che li accetta
  for (const b of nastri) {
    if (b.mat || b.da === m || (b.a !== SPIAZZO && (b.a.su || !K.collegato(m.nome, b.a.nome)))) continue
    let ciclo = false
    for (let x = b; x && !ciclo; x = x.fondeIn) ciclo = x.da === m
    const kf = b.celle.findIndex((c) => vicinoA4([i, j], c))
    if (!ciclo && kf >= 0) return { d: b.a, fonde: b, kf }
  }
  const s = vicinoSpiazzo(i, j)
  return s ? { d: SPIAZZO, cella: s } : null
}
const lato = (a, b) => VICINI.findIndex(([di, dj]) => b[0] - a[0] === di && b[1] - a[1] === dj)
// pezzi 3D di una fila di quadretti: dritti o in curva secondo da dove arriva e dove va
function pezziNastro(celle, prima, dopo_) {
  const out = []
  celle.forEach((c, k) => {
    const p = k === 0 ? prima : celle[k - 1]
    const n = k === celle.length - 1 ? dopo_ : celle[k + 1]
    const dp = p ? lato(c, p) : -1
    const dn = n ? lato(c, n) : (dp + 2) % 4
    const da_ = dp < 0 ? (dn + 2) % 4 : dp
    let o
    if ((da_ + 2) % 4 === dn) {
      o = Z.pezzi.rulli.clone()
      o.userData.tipo = 'rulli'
      o.rotation.y = (da_ % 2) * Math.PI / 2
    } else {
      o = Z.pezzi['rulli-curva'].clone()
      o.userData.tipo = 'rulli-curva'
      // la curva di Blender unisce ovest (2) e nord (1): si gira finché combacia
      for (let r = 0; r < 4; r++) {
        const s = [(2 + r) % 4, (1 + r) % 4]
        if (s.includes(da_) && s.includes(dn)) { o.rotation.y = (r * Math.PI) / 2; break }
      }
    }
    o.position.copy(P3(centroCella(...c)))
    S.scena.add(o)
    out.push(o)
  })
  return out
}
// dove un rullo si divide: il pezzo dritto del padre diventa un pezzo a T (il Blender: ovest-est con il braccio a nord)
function mettiT(padre, k, cellaRamo) {
  const o = padre.pezzi3d[k]
  if (!o || o.userData.tipo !== 'rulli' || !Z.pezzi['rulli-T']) return
  const dr = lato(padre.celle[k], cellaRamo)
  if (dr < 0 || (Math.round(o.rotation.y / (Math.PI / 2)) % 2 === 0 ? 0 : 1) !== (dr + 1) % 2) return
  const t = Z.pezzi['rulli-T'].clone()
  t.userData.tipo = 'rulli-T'
  t.rotation.y = (((dr - 1 + 4) % 4) * Math.PI) / 2
  t.position.copy(o.position)
  S.scena.remove(o)
  S.scena.add(t)
  padre.pezzi3d[k] = t
}
function togliT(padre, k, senza) {
  const o = padre.pezzi3d[k]
  if (!o || o.userData.tipo !== 'rulli-T' || nastri.some((x) => x !== senza && ((x.padre === padre && x.k === k) || (x.fondeIn === padre && x.kf === k)))) return
  const d = Z.pezzi.rulli.clone()
  d.userData.tipo = 'rulli'
  d.rotation.y = (Math.round(o.rotation.y / (Math.PI / 2)) % 2) * Math.PI / 2
  d.position.copy(o.position)
  S.scena.remove(o)
  S.scena.add(d)
  padre.pezzi3d[k] = d
}
function togliPezzi3d(lista) { for (const o of lista) S.scena.remove(o) }
function contaScorta(n) { G.scorta += n; aggiornaBarra() }

// disegno col dito: parte dal macchinario, ogni quadretto nuovo usa un pezzo della scorta o si paga
function iniziaDisegno(m) {
  if (m.nastro) togliNastro(m.nastro)
  G.disegno = { m, celle: [], pezzi3d: [], tavoloPrima: m.tav.uscita, entrataPrima: m.tav.entrata, colDa: null }
  aggiornaSegni()
}
// diramazione: un rullo nuovo parte da un quadretto di un rullo già disegnato (stessa sorgente, un'altra destinazione)
function nastroDiCella(i, j) {
  const v = occ[chiave(i, j)]
  return v <= -10 ? nastri.find((n) => n.id === -10 - v) || null : null
}
function iniziaRamo(n, k) {
  if (nastri.filter((x) => x.padre && x.da === n.da).length >= C.nastro.rami) { avviso(TX.troppiRami); return false }
  G.disegno = { m: n.da, padre: n, k, celle: [], pezzi3d: [], colDa: n.colDa }
  aggiornaSegni()
  return true
}
const vicinoA4 = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1
function aggiungiCella(c) {
  if (G.scorta > 0) G.scorta--
  else if (G.soldi >= C.nastro.pezzo) { G.soldi -= C.nastro.pezzo; conti() } else { if (!G.disegno.povero) avviso(TX.pochi); G.disegno.povero = true; return false }
  G.disegno.celle.push(c)
  suona.tac()
  return true
}
function disegnaVerso(p) {
  const D = G.disegno
  const m = D.m
  const [ti, tj] = cellaDi(p)
  if (!D.celle.length) {
    if (!dentro(ti, tj) || occ[chiave(ti, tj)] !== 0) return
    if (D.padre) {
      if (!vicinoA4([ti, tj], D.padre.celle[D.k])) return
      if (!aggiungiCella([ti, tj])) return
    } else {
      const col = attaccoDa(m, ti, tj)
      if (col == null) return
      if (!aggiungiCella([ti, tj])) return
      if (m.edificio) D.colDa = col; else mettiTavolo(m, 'uscita', col)
    }
  } else {
    for (let passi = 0; passi < 60; passi++) {
      const [li, lj] = D.celle[D.celle.length - 1]
      if (li === ti && lj === tj) break
      const dx = ti - li
      const dy = tj - lj
      const nx = Math.abs(dx) >= Math.abs(dy) ? [li + Math.sign(dx), lj] : [li, lj + Math.sign(dy)]
      const prec = D.celle[D.celle.length - 2]
      if (prec && prec[0] === nx[0] && prec[1] === nx[1]) { D.celle.pop(); contaScorta(1); continue }
      // il dito torna sul macchinario (o sul rullo di partenza): si toglie anche il primo pezzo
      if (D.celle.length === 1 && (D.padre ? nx[0] === D.padre.celle[D.k][0] && nx[1] === D.padre.celle[D.k][1] : m.celle.some(([a, b]) => a === nx[0] && b === nx[1]))) { D.celle.pop(); contaScorta(1); break }
      if (!dentro(...nx) || occ[chiave(...nx)] !== 0 || D.celle.some(([a, b]) => a === nx[0] && b === nx[1])) break
      if (!aggiungiCella(nx)) break
    }
  }
  rifaiAnteprima()
}
function rifaiAnteprima() {
  const D = G.disegno
  togliPezzi3d(D.pezzi3d)
  if (!D.celle.length) { D.pezzi3d = []; aggiornaSegni(); return }
  const prima = D.padre ? D.padre.celle[D.k] : cellaMacchina(D.m, D.m.edificio ? D.colDa : D.m.tav.uscita, 0)
  const ult = D.celle[D.celle.length - 1]
  const fine = arrivo(D.m, ...ult)
  let dopo_ = null
  if (fine?.d === SPIAZZO) dopo_ = fine.cella
  else if (fine) dopo_ = cellaMacchina(fine.d, fine.col, 0)
  D.pezzi3d = pezziNastro(D.celle, prima, dopo_)
  aggiornaSegni()
}
function finisciDisegno() {
  const D = G.disegno
  G.disegno = null
  if (!D) return
  togliPezzi3d(D.pezzi3d)
  // si accorcia fino all'ultimo quadretto da cui si arriva a un macchinario dopo o allo spiazzo
  let k = D.celle.length - 1
  let fine = null
  for (; k >= 0; k--) { fine = arrivo(D.m, ...D.celle[k]); if (fine) break }
  const avanzo = D.celle.length - (k + 1)
  if (avanzo) contaScorta(avanzo)
  if (k < 0) {
    if (D.celle.length) avviso(TX.nonVa)
    if (!D.m.edificio && !D.padre) {
      D.m.tav.uscita = D.tavoloPrima
      D.m.tav.entrata = D.entrataPrima
      aggiornaMacchina(D.m)
    }
    aggiornaSegni()
    return
  }
  creaNastro(D.m, fine, D.celle.slice(0, k + 1), false, D.colDa, D.padre, D.k)
  aggiornaSegni()
  tut?.segna('nastroDisegnato')
}
// punti del rullo n dalla partenza fino al centro del suo quadretto k (un ramo di un ramo parte dal suo padre)
function stradaFinoA(n, k) {
  return [...(n.padre ? stradaFinoA(n.padre, n.k) : [n.punti[0]]), ...n.celle.slice(0, k + 1).map((c) => centroCella(...c))]
}
function creaNastro(da, fine, celle, zitto, colDa, padre = null, kPadre = 0) {
  const mat = !!da.edificio // rullo dei materiali: dal magazzino a un macchinario
  const n = { id: ++ultimoNastro, da, a: fine.d, celle, pezzi: [], tocchi: [], mat, colDa, padre, k: kPadre, via: 0, fondeIn: fine.fonde || null,
    fine: fine.fonde ? { cellaB: fine.fonde.celle[fine.kf] } : fine.d === SPIAZZO ? { cella: fine.cella } : { col: fine.col } }
  if (mat) { (da.nastriMat = da.nastriMat || []).push(n); fine.d.nastriMatIn.push(n) } else if (!padre) { da.nastro = n; da.fisso.uscita = true }
  let dopo_
  if (mat) dopo_ = cellaMacchina(fine.d, fine.col, 0)
  else if (fine.fonde) dopo_ = fine.fonde.celle[fine.kf]
  else if (fine.d === SPIAZZO) dopo_ = fine.cella
  else {
    n.via = viaLibera(fine.d)
    const chi = n.via ? 'entrata2' : 'entrata'
    fine.d.nastriIn.push(n)
    fine.d.fisso[chi] = true
    mettiTavolo(fine.d, chi, fine.col)
    dopo_ = cellaMacchina(fine.d, fine.col, 0)
  }
  n.pezzi3d = pezziNastro(celle, padre ? padre.celle[kPadre] : cellaMacchina(da, mat ? colDa : da.tav.uscita, 0), dopo_)
  // strada dei pezzi: dal tavolino d'uscita, al centro dei quadretti, al tavolino d'entrata (o al bordo dello spiazzo)
  const ult = centroCella(...celle[celle.length - 1])
  const bordo = mat ? centroCella(...cellaMacchina(fine.d, fine.col, 0)) : fine.fonde ? centroCella(...fine.fonde.celle[fine.kf]) : fine.d === SPIAZZO ? (() => { const s = centroCella(...fine.cella); return { x: (ult.x + s.x) / 2, y: (ult.y + s.y) / 2 } })() : posTavolo(fine.d, 'entrata')
  n.punti = dritta([...(padre ? stradaFinoA(padre, kPadre) : [mat ? centroCella(...cellaMacchina(da, colDa, 0)) : posTavolo(da, 'uscita')]), ...celle.map((c) => centroCella(...c)), bordo])
  n.lungo = 0
  for (let i = 0; i + 1 < n.punti.length; i++) n.lungo += dist(n.punti[i], n.punti[i + 1])
  n.ferma = fine.d === SPIAZZO || fine.fonde ? n.lungo : n.lungo - (mat ? 0.2 : 0.35)
  if (fine.fonde) { n.sFonde = sSu(fine.fonde, bordo); n.via = fine.fonde.via }
  const g = new T.Group()
  S.scena.add(g)
  n.gruppo = g
  for (const c of celle) {
    const p = centroCella(...c)
    const v = new T.Group()
    v.position.copy(P3(p))
    g.add(v)
    aggiungiTocco(v, Q, 0.85, Q, { tipo: 'nastro', n })
  }
  nastri.push(n)
  if (padre) mettiT(padre, kPadre, celle[0])
  if (fine.fonde) { n.kf = fine.kf; mettiT(fine.fonde, fine.kf, celle[celle.length - 1]) }
  occupa()
  if (zitto) return n
  suona.metallo()
  avviso(TX.collegato)
  salva()
  return n
}
// un rullo di pezzi non arriva più al macchinario: il suo tavolino si libera (il secondo sparisce, i suoi pezzi passano sul primo)
function liberaEntrata(m, n) {
  m.nastriIn.splice(m.nastriIn.indexOf(n), 1)
  const chi = n.via ? 'entrata2' : 'entrata'
  m.fisso[chi] = false
  if (n.via) {
    for (const x of m.entrata) if (x.via === 1) x.via = 0
    if (m.tavoli.entrata2) { S.scena.remove(m.tavoli.entrata2); delete m.tavoli.entrata2 }
    m.tav.entrata2 = null
  }
  aggiornaMacchina(m)
}
// distanza lungo il rullo n del punto p (il più vicino al suo percorso)
function sSu(n, p) {
  let s = 0
  let meglio = Infinity
  let sm = 0
  for (let i = 0; i + 1 < n.punti.length; i++) {
    const a = n.punti[i]
    const b = n.punti[i + 1]
    const l = dist(a, b)
    if (l < 1e-6) continue
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l)))
    const d = dist({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, p)
    if (d < meglio - 1e-9) { meglio = d; sm = s + l * t }
    s += l
  }
  return sm
}
function togliNastro(n, zitto) {
  if (!nastri.includes(n)) return
  for (const r of nastri.filter((x) => x.padre === n || x.fondeIn === n)) togliNastro(r, true) // i rami e i rulli che si uniscono vanno col rullo principale
  togliPezzi3d(n.pezzi3d)
  S.scena.remove(n.gruppo)
  if (n.padre && nastri.includes(n.padre)) togliT(n.padre, n.k, n)
  if (n.fondeIn && nastri.includes(n.fondeIn)) togliT(n.fondeIn, n.kf, n)
  for (let k = tocchi.length - 1; k >= 0; k--) if (tocchi[k].userData.n === n) tocchi.splice(k, 1)
  if (n.mat) {
    // i materiali che viaggiavano tornano nella scorta del magazzino
    for (const x of n.pezzi) { S.scena.remove(x.p.o); G.mat[x.p.k] = (G.mat[x.p.k] || 0) + 1 }
    n.pezzi = []
    n.da.nastriMat.splice(n.da.nastriMat.indexOf(n), 1)
    n.a.nastriMatIn.splice(n.a.nastriMatIn.indexOf(n), 1)
    rifaiMagazzino()
  } else {
    // i pezzi che viaggiavano tornano sul tavolino di partenza
    for (const x of n.pezzi) n.da.uscita.unshift(x.p)
    n.pezzi = []
    rifaiPila(n.da)
    if (!n.padre) { n.da.nastro = null; n.da.fisso.uscita = false }
    if (n.a !== SPIAZZO && !n.fondeIn) liberaEntrata(n.a, n)
  }
  nastri.splice(nastri.indexOf(n), 1)
  contaScorta(n.celle.length)
  aggiornaMacchina(n.da)
  occupa()
  if (!zitto) suona.metallo()
  salva()
}
// scheda del nastro (si aggiorna da sola): stato, da dove a dove, cosa porta, quanti pezzi ci sono ora
function infoNastro(n) {
  const I = TX.nastroInfo
  const nome = (m) => (m === SPIAZZO ? I.camion : m.edificio ? TX.magazzino : TX.macchine[m.nome])
  let fine = n // se il rullo si unisce a un altro, arriva dove arriva l'altro
  while (fine.fondeIn && nastri.includes(fine.fondeIn)) fine = fine.fondeIn
  const primo = n.pezzi[0]
  let stato = 'scorre'
  let motivo = ''
  if (n.mat) {
    if (!n.pezzi.length) {
      const serve = materialiPer(n.a)
      const sul = n.a.nastriMatIn.flatMap((b) => b.pezzi)
      const sotto = serve.filter((x) => (n.a.mat[x] || 0) + sul.filter((y) => y.p.k === x).length < C.nastro.scortaMacchina)
      if (!sotto.length) { stato = 'vuoto'; motivo = I.abbastanza } else if (sotto.every((x) => !(G.mat[x] > 0))) { stato = 'bloccato'; motivo = I.noMateriale } else { stato = 'vuoto'; motivo = I.niente }
    }
  } else if (!n.pezzi.length) { stato = 'vuoto'; motivo = I.niente } else if (primo.s >= n.ferma - 0.01) {
    if (n.fondeIn) { stato = 'bloccato'; motivo = I.rulloPieno } else if (n.a !== SPIAZZO && n.a.su) { stato = 'bloccato'; motivo = I.inSposta } else if (!haPosto(n.a, n.via, primo.p.stadio)) { stato = 'bloccato'; motivo = n.a === SPIAZZO ? I.bancalePieno : I.macchinaPiena }
  }
  const porta = n.mat ? materialiPer(n.a).map((x) => TX.materiali[x]).join(', ') : TX.stadi[C.macchine[n.da.nome]?.esce] || ''
  return { stato, motivo, da: nome(n.da), a: nome(fine.a), porta, sopra: `${n.pezzi.length}/${Math.floor(n.ferma / C.nastro.distanza) + 1}` }
}
function schedaNastro(n) {
  const I = TX.nastroInfo
  const html = () => {
    if (!nastri.includes(n)) return ''
    const x = infoNastro(n)
    const cl = x.stato === 'bloccato' ? 'ferma' : x.stato === 'vuoto' ? 'attesa' : ''
    return `<div class="stato ${cl}"><i></i>${I[x.stato] ?? I.scorre}${x.motivo ? `<span>${x.motivo}</span>` : ''}</div>`
      + dati([[I.da, x.da], [I.a, x.a]]) + dati([[I.porta, x.porta], [I.sopra, x.sopra], [I.lunghezza, n.celle.length]])
      + `<div class="tasti">${tasto('togli', TX.togli)}</div>`
  }
  FIN.apri({
    chiave: `nastro-${n.id}`, titolo: TX.nastro, schede: [{ id: 'u', nome: TX.nastro, html, vivo: true }],
    az: { togli() { chiudi(); togliNastro(n); avviso(`${TX.inScorta}: ${G.scorta}`) } }
  })
}
function suNastro(n, s) {
  let resto = s
  for (let i = 0; i + 1 < n.punti.length; i++) {
    const l = dist(n.punti[i], n.punti[i + 1])
    if (resto <= l || i + 2 === n.punti.length) {
      const t = Math.min(1, resto / l)
      return { x: n.punti[i].x + (n.punti[i + 1].x - n.punti[i].x) * t, y: n.punti[i].y + (n.punti[i + 1].y - n.punti[i].y) * t }
    }
    resto -= l
  }
  return n.punti[n.punti.length - 1]
}
function muoviNastri(dt) {
  const D = C.nastro.distanza
  for (const n of nastri) {
    const ultimo = n.pezzi[n.pezzi.length - 1]
    if (n.mat) {
      // dal magazzino parte il materiale che serve, finché il macchinario ne ha abbastanza
      // parte, a turno, ogni materiale che serve al macchinario (anche quello portato da un altro rullo conta)
      const serve = materialiPer(n.a)
      const sul = n.a.nastriMatIn.flatMap((b) => b.pezzi)
      let k = null
      for (let t = 0; t < serve.length && !k; t++) {
        const x = serve[((n.giro || 0) + t) % serve.length]
        if (magDi(x) === n.da && (n.a.mat[x] || 0) + sul.filter((y) => y.p.k === x).length < C.nastro.scortaMacchina && G.mat[x] > 0) { k = x; n.giro = (n.giro || 0) + t + 1 }
      }
      if (k && !n.da.su && (!ultimo || ultimo.s >= D)) {
        G.mat[k]--
        rifaiMagazzino()
        const o = modelloMateriale(k)
        o.position.y = 0.77
        n.pezzi.push({ p: { k, o }, s: 0 })
      }
    } else if (n.da.uscita.length && !n.da.su) {
      // dal tavolino d'uscita il pezzo sale sul rullo che è di turno (con i rami, a turno); se non ha posto passa il turno
      const gruppo = nastri.filter((x) => x.da === n.da && !x.mat)
      const di = gruppo[(n.da.turno || 0) % gruppo.length]
      if (di === n) {
        n.da.turno = (n.da.turno || 0) + 1
        if (!ultimo || ultimo.s >= D) n.pezzi.push({ p: n.da.uscita.shift(), s: 0 })
      }
    }
    // in fila: il primo si ferma alla fine, gli altri a distanza
    let fino = n.ferma
    for (const x of n.pezzi) {
      x.s = Math.max(0, Math.min(fino, x.s + C.nastro.velocita * dt))
      fino = x.s - D
      const p = suNastro(n, x.s)
      const o = x.p.o
      o.position.x = p.x
      o.position.z = -p.y
      o.position.y += (0.77 - o.position.y) * Math.min(1, dt * 8)
    }
    const primo = n.pezzi[0]
    if (n.mat) {
      if (primo && primo.s >= n.ferma - 0.01) {
        n.pezzi.shift()
        S.scena.remove(primo.p.o)
        n.a.mat[primo.p.k] = (n.a.mat[primo.p.k] || 0) + 1
        suona.gomma()
      }
      continue
    }
    if (n.fondeIn) {
      // il rullo si unisce a un altro: il pezzo sale quando sull'altro c'è posto (davanti e dietro, alla distanza giusta)
      const b = n.fondeIn
      if (primo && primo.s >= n.ferma - 0.01 && nastri.includes(b)) {
        const i = b.pezzi.findIndex((x) => x.s < n.sFonde)
        const dopo_ = i < 0 ? b.pezzi.length : i
        const davanti = b.pezzi[dopo_ - 1]
        const dietro = b.pezzi[dopo_]
        if ((!davanti || davanti.s - n.sFonde >= D) && (!dietro || n.sFonde - dietro.s >= D)) {
          n.pezzi.shift()
          primo.s = n.sFonde
          b.pezzi.splice(dopo_, 0, primo)
        }
      }
      continue
    }
    if (primo && primo.s >= n.ferma - 0.01 && (n.a === SPIAZZO || !n.a.su) && haPosto(n.a, n.via, primo.p.stadio)) {
      n.pezzi.shift()
      prenota(n.a, n.via, primo.p.stadio)
      consegna(primo.p, n.a, n.via)
    }
  }
}

// ---------- modalità nastro, griglia e quadretti colorati ----------
function modoNastro(si) {
  if (si && G.su) return
  G.nastroModo = si
  if (!si && G.disegno) finisciDisegno()
  $('#modo').classList.toggle('si', si)
  aggiornaBarra()
  aggiornaSegni()
  if (si) { avviso(TX.nastroModo); tut?.segna('nastroAperto') }
}
function aggiornaBarra() { $('#scorta').textContent = corto(G.scorta) }
let linee = null
let segni = null
const COLORI_SEGNO = { va: new T.Color(0x9fd4a6), no: new T.Color(0xe7a094), parte: new T.Color(0xf4d27a), arriva: new T.Color(0x9fd4a6), zona: new T.Color(0xd9cfc0) }
// le righe del pavimento coprono solo la parte comprata (il capannone e i terreni nuovi)
function lineeGriglia() {
  const v = []
  const riga = (a, b) => v.push(...V(a[0], a[1], 0.012).toArray(), ...V(b[0], b[1], 0.012).toArray())
  for (const [x0, y0, x1, y1] of areeAperte()) {
    for (let x = x0; x <= x1 + 1e-6; x += Q) riga([x, y0], [x, y1])
    for (let y = y0; y <= y1 + 1e-6; y += Q) riga([x0, y], [x1, y])
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  return geo
}
function creaSegni() {
  linee = new T.LineSegments(lineeGriglia(), new T.LineBasicMaterial({ color: 0x8c8579, toneMapped: false }))
  linee.visible = false
  S.scena.add(linee)
  const quad = new T.PlaneGeometry(Q * 0.9, Q * 0.9)
  quad.rotateX(-Math.PI / 2)
  segni = new T.InstancedMesh(quad, new T.MeshBasicMaterial({ toneMapped: false }), 1400)
  segni.count = 0
  segni.frustumCulled = false
  S.scena.add(segni)
}
function aggiornaSegni() {
  const lista = [] // [cella, colore]
  if (G.su) {
    const m = G.su.m
    const z = zonaAltri(m)
    const mie = new Set(m.celle.map(([i, j]) => chiave(i, j)))
    for (let k = 0; k < z.length; k++) if (z[k] && !mie.has(k) && occ[k] === 0) lista.push([[k % GW, Math.floor(k / GW)], 'zona'])
    for (const [i, j] of m.celle) lista.push([[i, j], dentro(i, j) && occ[chiave(i, j)] === 0 && !z[chiave(i, j)] ? 'va' : 'no'])
  } else if (G.suB) {
    const [x0, y0, x1, y1] = fasciaBac(G.suB.cand)
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < GW; i++) {
        const p = centroCella(i, j)
        if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1 && dentro(i, j)) lista.push([[i, j], occ[chiave(i, j)] > 0 || occ[chiave(i, j)] <= -10 ? 'no' : 'va'])
      }
    }
  } else if (G.nastroModo) {
    const D = G.disegno
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < GW; i++) {
        if (occ[chiave(i, j)] !== 0) continue
        if (D && D.celle.length) {
          if (arrivo(D.m, i, j)) lista.push([[i, j], 'arriva'])
        } else if (D?.padre) {
          if (vicinoA4([i, j], D.padre.celle[D.k])) lista.push([[i, j], 'parte'])
        } else {
          const ms = D ? [D.m] : [...lavorano(), ED.magazzino, ED.magazzinoFreni].filter((m) => m && !m.su)
          if (ms.some((m) => attaccoDa(m, i, j) != null)) lista.push([[i, j], 'parte'])
        }
      }
    }
    if (!D) for (const m of lavorano()) if (!m.su && !m.nastro && m.tav.uscita != null) lista.push([cellaMacchina(m, m.tav.uscita, 0), 'parte'])
    // i quadretti dei rulli già disegnati: da lì si può far partire un ramo
    if (!D) for (const n of nastri) n.celle.forEach(([i, j], k) => { if (k < n.celle.length - 1 || n.celle.length === 1) lista.push([[i, j], 'zona']) })
  }
  linee.visible = !!(G.su || G.suB || G.nastroModo)
  const mat = new T.Matrix4()
  segni.count = Math.min(lista.length, 1400)
  for (let k = 0; k < segni.count; k++) {
    const [[i, j], col] = lista[k]
    mat.setPosition(P3(centroCella(i, j), 0.016))
    segni.setMatrixAt(k, mat)
    segni.setColorAt(k, COLORI_SEGNO[col])
  }
  segni.instanceMatrix.needsUpdate = true
  if (segni.instanceColor) segni.instanceColor.needsUpdate = true
}

// ---------- operai: corpo a pezzi con giunture (bacino, busto, testa, braccia, avambracci, cosce, stinchi) ----------
const GIUNTURE = ['op-busto', 'op-testa', 'op-braccioS', 'op-braccioD', 'op-avambraccioS', 'op-avambraccioD', 'op-cosciaS', 'op-cosciaD', 'op-stincoS', 'op-stincoD']
function creaOperaio() {
  const corpo = Z.pezzi['op-bacino'].clone()
  const P = { bacino: corpo }
  for (const k of GIUNTURE) P[k.slice(3)] = corpo.getObjectByName(k)
  const g = new T.Group().add(corpo)
  return { g, P, altezza: corpo.position.y }
}

// ---------- magazziniere: si assume dal livello 5, sta vicino al magazzino e riordina da solo i materiali scelti ----------
let magazziniere = null
function mettiMagazziniere() {
  if (magazziniere) return
  const { g, P, altezza } = creaOperaio()
  S.scena.add(g)
  magazziniere = { g, P, altezza, t: 0, fase: 0, stato: 'aspetta', mossa: 0 }
}
function animaMagazziniere(dt) {
  const m = ED.magazzino
  if (!magazziniere || !m) return
  magazziniere.g.visible = !m.su
  if (m.su) return
  magazziniere.g.position.copy(P3(puntoMacchina(m, m.c > 0 ? m.c - 1 : m.c + 1, 0)))
  magazziniere.g.rotation.y = m.angolo
  magazziniere.t += dt
  posa(magazziniere, dt)
}
function assumiMagazziniere() {
  if (G.magazziniere || !sbloccato(C.riordino.livello) || !paga(C.riordino.prezzo)) return false
  G.magazziniere = true
  mettiMagazziniere()
  suona.bene()
  salva()
  return true
}
// regola di un materiale: acceso, sotto quanti pezzi riordina, quanti ne ordina (i numeri di partenza sono una parte della scorta massima)
function autoRegola(k) {
  const max = scortaDi(k)
  const a = G.auto[k] || {}
  const R = C.riordino
  return { on: !!a.on, sotto: Math.min(max, a.sotto ?? Math.max(1, Math.round(max * R.sotto))), quanto: Math.min(max, a.quanto ?? Math.max(1, Math.round(max * R.quanto))) }
}
function autoCambia(k, campo, verso) {
  const a = { ...autoRegola(k) }
  const max = scortaDi(k)
  const passo = Math.max(1, Math.round(max * C.riordino.passo))
  if (campo === 'on') a.on = !a.on
  else a[campo] = Math.max(1, Math.min(max, a[campo] + verso * passo))
  G.auto[k] = a
  salva()
}
const inArrivoDi = (k) => G.ordini.filter((o) => o.k === k).reduce((n, o) => n + o.n, 0)
// ogni secondo: sotto la soglia ordina la quantità scelta, al prezzo normale; senza monete o con il magazzino pieno aspetta in silenzio
function riordina() {
  if (!G.magazziniere || !caricato || G.guida < 3 || tut?.attivo()) return
  for (const k of tipiMag()) {
    if (!sbloccato(C.materiali[k].livello) || !magDi(k)) continue
    const max = scortaDi(k)
    const a = autoRegola(k)
    const ho = (G.mat[k] || 0) + inArrivoDi(k)
    if (!a.on || ho >= a.sotto) continue
    const q = Math.min(a.quanto, max - ho)
    const costo = C.materiali[k].prezzo * q
    if (q < 1 || G.soldi < costo) continue
    G.soldi -= costo
    conti()
    G.ordini.push({ k, n: q })
  }
}

const PORTA_UFFICIO = { x: 7.35, y: 8.7 }
function assumi(m, giaQui) {
  const { g, P, altezza } = creaOperaio()
  g.position.copy(P3(giaQui ? m.lavoratore : PORTA_UFFICIO))
  S.scena.add(g)
  const o = { g, P, altezza, m, t: 0, fase: 0, livello: 1, stato: 'va', mossa: 0, porta: null, prenotato: null, riposo: 3 + Math.random() * 4 }
  o.compiti = giaQui ? [] : [{ stato: 'va', punti: cammino(PORTA_UFFICIO, m.lavoratore) || [P3(m.lavoratore)] }]
  m.operaio = o
  G.operai.push(o)
  aggiungiTocco(g, 0.7, 1.9, 0.7, { tipo: 'operaio', o })
  if (!giaQui) salva()
}
// il macchinario si sposta: l'operaio lascia quello che fa (il pezzo in mano torna sul tavolino d'uscita)
function fermaOperaio(o) {
  if (o.porta?.materiale) { o.g.remove(o.porta.o); o.porta = null }
  if (o.porta) { o.m.uscita.unshift(o.porta); S.scena.add(o.porta.o); o.porta.o.rotation.set(0, 0, 0); o.porta = null; rifaiPila(o.m) }
  if (o.prenotato) { disdici(o.prenotato, 0, o.stadioPrenotato); o.prenotato = null }
  o.compiti = []
  o.mossa = 0
}

const giraVerso = (o, dir, dt) => {
  const voluto = Math.atan2(dir.x, dir.z)
  const d = Math.atan2(Math.sin(voluto - o.g.rotation.y), Math.cos(voluto - o.g.rotation.y))
  o.g.rotation.y += limita(d, -7 * dt, 7 * dt)
  return Math.abs(d)
}
const campana = (q_) => Math.sin(Math.PI * limita(q_, 0, 1))

let avvisoStrada = 0
function stradaChiusa() {
  if (performance.now() - avvisoStrada > 10000) { avvisoStrada = performance.now(); avviso(TX.strada) }
  return [{ stato: 'aspetta', durata: 1.5 }]
}
// passi per usare un proprio tavolino: se è lontano ci va accanto, poi torna al suo posto
function alTavolo(o, chi, stato, fatto) {
  const m = o.m
  const piedi = inPiediPer(m, chi)
  const c = []
  if (piedi !== m.lavoratore) c.push({ stato: 'va', punti: [P3(piedi)] })
  c.push({ stato, verso: posTavolo(m, chi), fatto })
  if (piedi !== m.lavoratore) c.push({ stato: 'va', punti: [P3(m.lavoratore)] })
  return c
}
// cosa fare adesso (l'operaio è al suo posto davanti al macchinario)
function decidi(o) {
  const m = o.m
  if (m.su) return [{ stato: 'aspetta', durata: 0.5 }]
  // senza nastro porta lui il pezzo finito al macchinario dopo (se ha posto) o allo spiazzo
  const d = m.nastro || !m.uscita.length ? null : dopo(m, m.uscita[0].stadio) || SPIAZZO
  if (m.uscita.length && d && haPosto(d, 0, m.uscita[0].stadio)) {
    const piedi = inPiediPer(m, 'uscita')
    const lascia = d === SPIAZZO ? vicinoAlBancale() : inPiediPer(d, 'entrata')
    const andata = cammino(piedi, lascia)
    const ritorno = andata && cammino(lascia, m.lavoratore)
    if (!andata || !ritorno) return stradaChiusa()
    const stadio = m.uscita[0].stadio
    prenota(d, 0, stadio)
    o.prenotato = d
    o.stadioPrenotato = stadio
    const prendi = alTavolo(o, 'uscita', 'prende', () => {
      const p = m.uscita.shift()
      if (p) { rifaiPila(m); return tieni(o, p) }
      disdici(d, 0, stadio) // il pezzo è salito su un nastro appena montato: non c'è niente da portare
      o.prenotato = null
      o.compiti.length = 1
    })
    if (prendi[prendi.length - 1].stato === 'va') prendi.pop() // parte da accanto al tavolino
    return [
      ...prendi,
      { stato: 'va', punti: andata },
      {
        stato: 'posa', verso: d === SPIAZZO ? { x: Z.misure.bancale[0], y: Z.misure.bancale[1] } : posTavolo(d, 'entrata'), fatto() {
          const p = o.porta
          o.porta = null
          o.prenotato = null
          if (p) consegna(p, d); else disdici(d, 0, stadio)
        }
      },
      { stato: 'va', punti: ritorno }
    ]
  }
  // materiali: se ne mancano va a prenderli al magazzino dello spiazzo (se ce ne sono)
  const k = C.macchine[m.nome]
  const servono = materialiPer(m)
  const manca = servono.find((x) => !(m.mat[x] > 0))
  if (manca) {
    if (m.nastriMatIn.length) { // il rullo porta i materiali: l'operaio aspetta al suo posto
      segnala(m, G.mat[manca] > 0 || m.nastriMatIn.some((b) => b.pezzi.some((x) => x.p.k === manca)) ? null : 'senza')
      return [{ stato: 'aspetta', durata: 0.5 }]
    }
    if (!(G.mat[manca] > 0)) { segnala(m, 'senza'); return [{ stato: 'aspetta', durata: 1 }] }
    const lascia = vicinoAlMagazzino(manca)
    const andata = cammino(m.lavoratore, lascia)
    const ritorno = andata && cammino(lascia, m.lavoratore)
    if (!andata || !ritorno) return stradaChiusa()
    return [
      { stato: 'va', punti: andata },
      { stato: 'prende', verso: portaMagazzino(manca), fatto() {
        const n = Math.min(C.porta, G.mat[manca] || 0)
        if (!n) return
        G.mat[manca] -= n
        m.mat[manca] = (m.mat[manca] || 0) + n
        rifaiMagazzino()
        tieni(o, { o: modelloMateriale(manca), materiale: true })
      } },
      { stato: 'va', punti: ritorno },
      { stato: 'posa', verso: m.lavoratore, fatto() { if (o.porta?.materiale) { o.g.remove(o.porta.o); o.porta = null } } }
    ]
  }
  segnala(m, null)
  // lavora se il tavolino d'uscita ha posto e c'è da lavorare (pezzo in entrata o materiale)
  const daEntrata = ingressi(m, false).length > 0 // i pezzi a mano li lavora solo il giocatore
  const misto = k.tutti ? mistoTutti(m, false) : null
  if (m.uscita.length < C.attesa && (!K.conEntrata(m.nome) || daEntrata || (k.tutti ? misto : k.oppure))) {
    let dentro_ = null
    const c = []
    const primoPezzo = ingressi(m, false)[0]
    let altri = []
    if (daEntrata) c.push(...alTavolo(o, primoPezzo.via && m.tav.entrata2 != null ? 'entrata2' : 'entrata', 'prende', () => { const ing = ingressi(m, false); for (const x of ing) { m.entrata.splice(m.entrata.indexOf(x), 1); S.scena.remove(x.o) } dentro_ = ing[0] || null; altri = ing.slice(1); if (dentro_) rifaiPila(m, 'entrata') }))
    else if (!k.tutti && k.oppure) m.mat[oppureDi(k)[0]]--
    if (misto) for (const st of misto.mat) m.mat[st]--
    if (k.usa) m.mat[k.usa]--
    c.push({ stato: 'lavora', durata: k.tempo / (1 + 0.15 * (m.livello - 1)) })
    c.push(...alTavolo(o, 'uscita', 'posa', () => {
      contaFatto(m)
      const pezzo = K.lavora(m.nome, dentro_, altri)
      pezzo.stelle = Math.min(pezzo.stelle, stelleOperaio(o))
      if (m.nome === 'smontagomme') pezzo.modello = K.modelloPer(m.modello, pezzo, livelloOra())
      if (m.nome === 'verniciatura') pezzo.verniciato = true
      else if (dentro_?.verniciato) pezzo.verniciato = true
      pezzo.o = modelloPezzo(pezzo)
      m.uscita.push(pezzo)
      const a = PILA_TAVOLO(posTavolo(m, 'uscita'), m.uscita.length - 1)
      const da = o.g.localToWorld(new T.Vector3(0, 0.9, 0.45))
      mov.vai(0.25, (x) => pezzo.o.position.lerpVectors(da, a, x)).then(() => suona.gomma())
    }))
    return c
  }
  return [{ stato: 'aspetta', durata: 0.6 }]
}
// ---------- reparti finiti: si archiviano e rendono un guadagno fisso (regole-reparti.md, punto 3) ----------
// guadagno al secondo di un reparto: produzione di tutti i suoi macchinari al livello massimo x moltiplicatore del reparto
function renditaReparto(id) {
  const r = C.reparti[id]
  const piano = (1 + 0.15 * (C.livelloMassimoMacchina - 1))
  let tot = 0
  for (const cap of Object.values(r.capannoni)) for (const n of cap.macchine) { const k = C.macchine[n]; if (k) tot += (C.valori[k.esce] || 0) / (k.tempo / piano) }
  return tot * r.moltiplicatore
}
function renditaArchivio() { return Object.keys(G.archivio).reduce((a, id) => a + (C.reparti[id] ? renditaReparto(id) : 0), 0) }
function controllaArchivio() {
  if (PIENO || G.su || G.disegno || G.guida < 3) return // nella prova di carico i macchinari al massimo restano in vista
  for (const [id, r] of Object.entries(C.reparti)) {
    if (G.archivio[id]) continue
    const nomi = Object.values(r.capannoni).flatMap((c) => c.macchine)
    if (!nomi.length) continue
    const mie = nomi.map((n) => G.macchine.find((m) => m.nome === n && !m.su))
    if (mie.every((m) => m && m.livello >= C.livelloMassimoMacchina)) archivia(id, mie)
  }
}
// toglie un macchinario dalla scena e dal gioco (rulli, pezzi, operaio, tavolini, aree da toccare)
function rimuoviMacchina(m) {
  for (const n of nastri.filter((x) => x.da === m || x.a === m)) togliNastro(n, true)
  for (const x of [...m.entrata, ...m.uscita]) S.scena.remove(x.o)
  if (m.operaio) {
    const o = m.operaio
    if (o.porta) o.g.remove(o.porta.o)
    S.scena.remove(o.g)
    G.operai.splice(G.operai.indexOf(o), 1)
    for (let k = tocchi.length - 1; k >= 0; k--) if (tocchi[k].userData.o === o) tocchi.splice(k, 1)
  }
  S.scena.remove(m.g)
  for (const t of Object.values(m.tavoli)) S.scena.remove(t)
  for (let k = tocchi.length - 1; k >= 0; k--) if (tocchi[k].userData.m === m) tocchi.splice(k, 1)
  G.macchine.splice(G.macchine.indexOf(m), 1)
}
// ---------- vendita di un macchinario: torna la metà di tutto quello che si è speso (macchina, operaio, miglioramenti) ----------
// costo di salire dal livello indicato al successivo: cresce a ogni livello (dati.json → operaio.crescita)
// e con il macchinario: più è avanzato (prezzo alto), più costano operaio e miglioramenti (radice del rapporto col prezzo dello smontagomme)
const fattoreMacchina = (nome) => Math.sqrt(C.macchine[nome].prezzo / C.macchine.smontagomme.prezzo)
const arrotonda5 = (x) => Math.max(5, Math.round(x / 5) * 5)
const costoMigl = (livello, nome) => arrotonda5(C.operaio.migliora * C.operaio.crescita ** (livello - 1) * fattoreMacchina(nome))
const costoOperaio = (nome) => arrotonda5(C.operaio.prezzo * fattoreMacchina(nome))
const speso = (prezzo, livello, nome) => { let t = prezzo; for (let l = 1; l < livello; l++) t += costoMigl(l, nome); return t }
const valoreVendita = (m) => Math.round((speso(C.macchine[m.nome].prezzo, m.livello, m.nome) + (m.operaio ? speso(costoOperaio(m.nome), m.operaio.livello, m.nome) : 0)) / 2)
// perché non si può vendere (testo), o null
function nonSiVende(m) {
  const unico = G.macchine.filter((x) => x.nome === m.nome).length === 1
  if (unico && m.nome === 'smontagomme') return TX.vendita.ultimo
  const o = ordineInCorso()
  if (unico && o && stradaOrdine(o).includes(m.nome)) return TX.vendita.ordine
  return null
}
function vendiMacchina(m) {
  if (m.su || nonSiVende(m)) return false
  const v = valoreVendita(m)
  // chi gli stava portando un pezzo lascia perdere e torna al suo posto
  for (const o of G.operai) {
    if (o.m === m || o.prenotato !== m) continue
    fermaOperaio(o)
    o.compiti = [{ stato: 'va', punti: cammino(o.g.position, o.m.lavoratore) || [P3(o.m.lavoratore)] }]
  }
  if (m.operaio) fermaOperaio(m.operaio)
  for (const [k, n] of Object.entries(m.mat)) G.mat[k] = (G.mat[k] || 0) + n
  rimuoviMacchina(m)
  // gli ordini non accettati che ora non si possono più fare lasciano il posto ad altri
  G.speciali = G.speciali.filter((o) => o.accettato || stradaOrdine(o).every(macchinaDi))
  G.soldi += v
  occupa()
  aggiornaSegni()
  rifaiMagazzino()
  conti(true)
  aggiornaBacheca()
  suona.bene()
  avviso(`+${corto(v)}`)
  salva()
  return true
}
function archivia(id, mie) {
  for (const m of mie) rimuoviMacchina(m)
  G.archivio[id] = true
  occupa()
  aggiornaSegni()
  rifaiMagazzino()
  avviso(TX.archivio.fatto)
  salva()
  if (Object.entries(C.reparti).some(([k, r]) => r.luogo !== G.luogo && !G.archivio[k])) setTimeout(() => SC?.luoghi(true), 1600) // finito il reparto: si offre il luogo nuovo
}
// ---------- lavoro a mano: si entra nel macchinario e si lavora col dito (pagina a parte), poi si torna col pezzo ----------
const haMateriale = (m, x, perOrd) => (m.mat[x] || 0) + (G.mat[x] || 0) + (perOrd ? ordineInCorso()?.riserva?.[x] || 0 : 0) > 0
function puoiAMano(m, perOrd) {
  const k = C.macchine[m.nome]
  if (m.su || m.uscita.length >= C.attesa + 2) return false
  if (k.usa && !haMateriale(m, k.usa, perOrd)) return false
  if (K.conEntrata(m.nome)) {
    if (k.tutti) { if (!mistoTutti(m, true)) return false } else if (!m.entrata.length && !(k.oppure && haMateriale(m, oppureDi(k)[0], perOrd))) return false
  }
  return true
}
function entraAMano(m) {
  salva()
  sessionStorage.setItem(AL_LAVORO, '1') // al ritorno la fabbrica recupera per intero il tempo passato qui
  const o = ordineInCorso() // se c'è un ordine in corso: strada da fare, modello e stelle minime per poter consegnare
  const strada = o && o.accettato && o.fatti < o.n && m.nome === stradaOrdine(o)[0] ? stradaOrdine(o).map(macchinaDi) : null
  // tutta la catena a mano (banco della ruota e postazioni, fino a 12 macchinari) si fa nella stessa scena, senza ricaricare la pagina
  const catena = []
  if (strada) catena.push(...strada.slice(1))
  else {
    let da = m
    while (catena.length < 11) {
      const n = dopoAMano(da, C.macchine[da.nome].esce)
      if (!n || n.id === m.id || catena.some((x) => x.id === n.id)) break
      catena.push(n)
      da = n
    }
  }
  // ordine speciale: tutti i pezzi che restano (e che i materiali permettono) si fanno nella stessa scena, senza caricamenti in mezzo
  let restano = 0
  if (strada) {
    const disp = (x, k) => (o.riserva?.[k] || 0) + (x.mat[k] || 0) + (G.mat[k] || 0)
    restano = Math.max(1, Math.min(o.n - o.fatti, ...strada.filter((x) => C.macchine[x.nome].usa).map((x) => disp(x, C.macchine[x.nome].usa)),
      ...(strada[0].nome === 'smontagomme' ? [strada[0].entrata.length + disp(strada[0], 'cerchio')] : [])))
  }
  // i macchinari mai usati prima: la prima volta c'è il loro mini tutorial
  const nuovi = [m, ...catena].filter((x) => !x.fatti || G.rifaiMini).map((x) => x.nome)
  const ordine = o ? `&min=${o.stelle}${strada ? `&ord=${o.id}&modello=${o.modello || ''}&ordine=${restano}` : ''}` : ''
  location.href = `mano.html?m=${m.nome}&id=${m.id}${nuovi.length ? `&nuovi=${nuovi.join(',')}` : ''}${ordine}${catena.length ? `&catena=${catena.map((x) => `${x.nome}:${x.id}`).join(',')}` : ''}`
}
const AL_LAVORO = 'officina-turbo-al-lavoro'
let assente = 0 // da quando si è usciti per un ordine a mano (0: non si torna da un ordine)
// gli operai hanno continuato a lavorare: si fanno scorrere quei secondi di fabbrica, senza disegnare, con un orologio finto
async function recupera() {
  if (!assente) return
  const vero = Date.now
  const passo = 0.1
  const secondi = Math.min(C.speciali.recuperoMassimo, (vero() - assente) / 1000)
  let ora = vero() - secondi * 1000
  Date.now = () => ora
  try {
    for (let i = 1; i <= secondi / passo; i++) {
      ora += passo * 1000
      ogniFotogramma(passo)
      await null // i movimenti finiti passano a quello dopo
      if (i % 10 === 0) { riordina(); G.soldi += renditaArchivio() }
      if (i % Math.round(C.tunnelFreni.ogni / passo) === 0) portaFreni()
      if (i % 300 === 0) await new Promise((r) => setTimeout(r))
    }
  } finally { Date.now = vero }
  assente = 0
  conti()
  mostraLivello()
  aggiornaBacheca()
  salva()
}
const usaMateriale = (m, x) => { const r = perOrdine ? ordineInCorso()?.riserva : null; if (r && r[x] > 0) r[x]--; else if (m.mat[x] > 0) m.mat[x]--; else if (G.mat[x] > 0) { G.mat[x]--; rifaiMagazzino() } }
// al ritorno dal lavoro a mano: il pezzo fatto va sul tavolino d'uscita del macchinario
let perOrdine = false // il lavoro a mano che si sta contando era la strada di un ordine: finisce dove finisce la strada
function pezzoAMano() {
  let r = null
  try { r = JSON.parse(localStorage.getItem('officina-turbo-mano')) } catch { /* niente */ }
  localStorage.removeItem('officina-turbo-mano')
  if (!r) return
  perOrdine = !!r.ord
  if (!r.serie) return elaboraAMano(r)
  // più pezzi di un ordine fatti di seguito nella stessa scena: si contano tutti, il volo sul foglio resta solo per l'ultimo
  const conStelle = (x, st) => ({ ...x, stelle: st, ...(x.seguito ? { seguito: conStelle(x.seguito, st) } : {}) })
  r.serie.forEach((st, i) => {
    voloOrdine = i === r.serie.length - 1
    elaboraAMano({ ...conStelle(r, st), serie: undefined })
  })
  voloOrdine = true
}
// r = { id, nome, stelle, seguito? }: seguito è il macchinario dopo, già fatto di seguito nella stessa scena
function elaboraAMano(r) {
  const m = r && G.macchine.find((x) => x.id === r.id && x.nome === r.nome)
  if (!m) return
  const k = C.macchine[m.nome]
  let dentro_ = null
  const misto = k.tutti ? mistoTutti(m, true) : null
  const ing = misto ? misto.pezzi : ingressi(m, true)
  if (ing.length) { for (const x of ing) { m.entrata.splice(m.entrata.indexOf(x), 1); S.scena.remove(x.o) } dentro_ = ing[0]; rifaiPila(m, 'entrata') } else if (!k.tutti && k.oppure) usaMateriale(m, oppureDi(k)[0])
  if (misto) for (const st of misto.mat) usaMateriale(m, st)
  if (k.usa) usaMateriale(m, k.usa)
  const pezzo = K.lavora(m.nome, dentro_, ing.slice(1))
  pezzo.stelle = Math.max(1, Math.min(5, r.stelle))
  if (m.nome === 'smontagomme') pezzo.modello = r.modello || K.modelloPer(m.modello, pezzo, livelloOra())
  if (m.nome === 'verniciatura' || dentro_?.verniciato) pezzo.verniciato = true
  pezzo.o = modelloPezzo(pezzo)
  contaFatto(m)
  G.tot.mano = (G.tot.mano || 0) + 1
  avviso(`${TX.macchine[m.nome]}: ${TX.stelle} ${pezzo.stelle}/5`)
  const n = perOrdine && !r.seguito ? null : dopoAMano(m, pezzo.stadio) // in un ordine la strada finisce dove finisce
  if (n) { // il lavoro a mano continua a mano: il pezzo va al macchinario dopo e si entra subito
    pezzo.aMano = true
    n.entrata.unshift(pezzo)
    rifaiPila(n, 'entrata')
    rifaiPila(m)
    salva()
    if (r.seguito && r.seguito.id === n.id) return elaboraAMano(r.seguito) // già fatto di seguito: niente nuova pagina
    if (puoiAMano(n)) setTimeout(() => entraAMano(n), 900)
    return
  }
  fineAMano(m, pezzo)
}
// macchinario dopo per un pezzo a mano: fra tutti quelli comprati (anche con l'operaio); salta quelli senza il materiale che serve
function dopoAMano(m, stadio) {
  const tutti = G.macchine.filter((x) => !x.edificio && !x.su)
  let da = m
  for (let i = 0; i < tutti.length; i++) {
    const c = K.prossimo(da, stadio, tutti)
    if (!c.length) return null
    const buona = c.find((x) => { const u = C.macchine[x.nome].usa; return !u || haMateriale(x, u) })
    if (buona) return buona
    da = c[0]
  }
  return null
}
// fine della catena a mano: se c'è un ordine speciale in corso e il pezzo va bene, conta per l'ordine; altrimenti va sul bancale dei camion
function fineAMano(m, pezzo) {
  const o = ordineInCorso()
  if (o && o.fatti < o.n && combacia(o, pezzo)) return pezzoPerOrdine(o, pezzo, m)
  alBancale(pezzo, m)
}
// il pezzo finito a mano va sul bancale dei camion (se non c'è posto resta sul tavolino d'uscita)
function alBancale(pezzo, m) {
  S.scena.add(pezzo.o)
  if (haPosto(SPIAZZO)) {
    pezzo.o.position.copy(PILA_BANCALE(G.pila.length))
    pezzo.o.rotation.set(0, 0, 0)
    G.pila.push(pezzo)
    ultimoPezzo = Date.now()
  } else {
    const dove = m || G.macchine.find((x) => !x.edificio)
    dove.uscita.push(pezzo)
    rifaiPila(dove)
  }
  salva()
}
// materiali che servono per il prossimo pezzo: quello che consuma sempre e, senza pezzo in entrata, quello di riserva
function materialiPer(m) {
  const k = C.macchine[m.nome]
  const l = []
  if (k.usa) l.push(k.usa)
  if (k.tutti) {
    for (const g of gruppiDi(k)) {
      const st = g.find((s) => oppureDi(k).includes(s))
      const arriva = m.entrata.some((x) => g.includes(x.stadio)) || m.nastriIn.some((n) => !n.mat && g.includes(C.macchine[n.da.nome]?.esce))
      if (st && !arriva) l.push(st)
    }
  } else if (k.oppure && !m.entrata.length && !m.nastriIn.some((n) => !perMateriale(m, C.macchine[n.da?.nome]?.esce))) l.push(oppureDi(k)[0])
  return l
}
// statistiche: ogni pezzo fatto lascia l'ora (ultimi minuti); ogni pezzo venduto si conta per modello e stelle
function contaFatto(m) {
  m.fatti++
  m.log = m.log || []
  m.log.push(Date.now())
  if (m.log.length > 60) m.log.shift()
}
function contaVenduto(p) {
  const t = G.tot
  t.venduti++
  if (K.eRuota(p)) {
    const k = p.modello || 'citta'
    t.ruote[k] = (t.ruote[k] || 0) + 1
    t.stelle[p.stelle] = (t.stelle[p.stelle] || 0) + 1
  }
}
// niente materiali, niente pezzi in giro e pochi soldi: compare il tasto del video (scelta del giocatore) per avere monete
function bloccato() {
  if (G.guida < 3 || G.soldi >= C.aiuto.soglia || G.ordini.length || G.pila.length || G.furgoni.length) return false
  if (Object.values(G.mat).some((n) => n > 0)) return false
  if (nastri.some((n) => n.pezzi.length)) return false
  if (G.operai.some((o) => o.porta)) return false
  return !lavorano().some((m) => m.entrata.length || m.uscita.length || Object.values(m.mat).some((n) => n > 0))
}
function mostraAiuto() { $('#aiuto').classList.toggle('si', bloccato()) }
const stelleOperaio = (o) => (Math.random() < Math.min(0.85, 0.35 + 0.08 * o.livello) ? 4 : 3)
// un segnale sul macchinario quando è fermo per un motivo (per ora: mancano materiali), con avviso di una riga
function segnala(m, motivo) {
  if (m.motivo === motivo) return
  m.motivo = motivo
  if (motivo) avviso(`${TX.macchine[m.nome]}: ${TX[motivo]}`)
  aggiornaSegnale(m)
}
function tieni(o, p) {
  o.porta = p
  o.g.add(p.o)
  p.o.position.set(0, 1.02, 0.34)
  p.o.rotation.set(Math.PI / 2, 0, 0)
}

function pensa(o, dt) {
  const m = o.m
  if (!o.compiti.length) o.compiti = decidi(o)
  const c = o.compiti[0]
  o.stato = c.stato
  const fine = () => { o.compiti.shift(); o.mossa = 0 }
  if (c.stato === 'va') {
    const meta = c.punti[0]
    const d = meta.clone().sub(o.g.position).setY(0)
    const passo_ = C.operaio.passo * dt * (o.porta ? 0.85 : 1) * (trasporti ? trasporti.velocita(o.g.position) : 1)
    if (d.length() <= passo_) {
      o.g.position.copy(meta)
      c.punti.shift()
      if (!c.punti.length) fine()
      return
    }
    // si gira prima di partire, poi cammina
    if (giraVerso(o, d, dt) < 0.6) {
      o.g.position.addScaledVector(d.normalize(), passo_)
      o.fase += (passo_ / 1.25) * Math.PI * 2
    }
    return
  }
  if (c.stato === 'lavora') {
    giraVerso(o, m.g.position.clone().sub(o.g.position), dt)
    c.t = (c.t || 0) + dt
    if (c.t >= c.durata) fine()
    return
  }
  if (c.stato === 'prende' || c.stato === 'posa') {
    giraVerso(o, P3(c.verso).sub(o.g.position), dt)
    o.mossa += dt / 1.1
    if (!c.fatta && o.mossa > 0.5) { c.fatta = true; c.fatto() }
    if (o.mossa >= 1) fine()
    return
  }
  // aspetta: ogni tanto si asciuga la fronte
  giraVerso(o, m.g.position.clone().sub(o.g.position), dt)
  c.t = (c.t || 0) + dt
  o.riposo -= dt
  if (o.riposo < 0) { o.mossa += dt / 1.8; if (o.mossa >= 1) { o.mossa = 0; o.riposo = 5 + Math.random() * 5 } }
  if (c.t >= c.durata && o.mossa === 0) o.compiti.shift()
}


// la posa del corpo segue lo stato; le giunture si muovono morbide verso la posa voluta
function posa(o, dt) {
  const P = o.P
  const v = {} // angoli voluti (x: avanti/indietro)
  let giu = 0
  let piega = 0
  const t = o.t
  if (o.stato === 'va') {
    const f = o.fase
    const passo = 0.42
    v.cosciaS = -Math.sin(f) * passo
    v.cosciaD = Math.sin(f) * passo
    v.stincoS = 0.08 + 0.65 * Math.max(0, Math.cos(f))
    v.stincoD = 0.08 + 0.65 * Math.max(0, -Math.cos(f))
    if (o.porta) {
      v.braccioS = v.braccioD = -0.55
      v.avambraccioS = v.avambraccioD = -1.05
    } else {
      v.braccioS = Math.sin(f) * 0.38
      v.braccioD = -Math.sin(f) * 0.38
      v.avambraccioS = -0.25 - Math.max(0, -Math.sin(f)) * 0.35
      v.avambraccioD = -0.25 - Math.max(0, Math.sin(f)) * 0.35
    }
    v.busto = 0.06
    giu = Math.abs(Math.cos(f)) * 0.025 - 0.012
    P.busto.rotation.y = Math.sin(f) * 0.07
  } else {
    P.busto.rotation.y *= 0.9
    v.cosciaS = v.cosciaD = 0
    v.stincoS = v.stincoD = 0.04
    v.testa = 0.12
    if (o.stato === 'lavora') {
      v.busto = 0.28
      v.testa = 0.35
      v.braccioS = -0.95 + Math.sin(t * 5) * 0.22
      v.braccioD = -0.85 - Math.sin(t * 5 + 1.3) * 0.22
      v.avambraccioS = -0.55 + Math.sin(t * 4) * 0.15
      v.avambraccioD = -0.6
    } else if (o.stato === 'prende' || o.stato === 'posa') {
      piega = campana(o.mossa)
      v.busto = 0.75 * piega
      v.testa = 0.3
      v.cosciaS = v.cosciaD = -0.55 * piega
      v.stincoS = v.stincoD = 1.05 * piega
      giu = -0.2 * piega
      v.braccioS = v.braccioD = -0.4 - 0.6 * piega
      v.avambraccioS = v.avambraccioD = -0.7
    } else {
      // fermo: braccia giù, ogni tanto si asciuga la fronte
      const a = campana(o.mossa)
      v.busto = 0.02
      v.braccioS = 0.04
      v.avambraccioS = -0.15
      v.braccioD = 0.04 - 2.5 * a
      v.avambraccioD = -0.15 - 1.75 * a
      v.testa = 0.05 - 0.15 * a
    }
  }
  const morbido = 1 - Math.exp(-dt * 14)
  for (const k of Object.keys(v)) P[k].rotation.x += (v[k] - P[k].rotation.x) * morbido
  P.bacino.position.y += (o.altezza + giu - P.bacino.position.y) * morbido
  void piega
}

function animaOperaio(o, dt) {
  o.t += dt
  pensa(o, dt)
  posa(o, dt)
}


// ---------- furgone del cliente ----------
// bx è il centro del posto numerato dove il camion si ferma (`POSTI` in esterno.js)
const strada = percorsoCamion // le strade dei camion sono nell'esterno (`esterno.js`): 4 posti numerati dietro il marciapiede
function creaFurgone(bay) {
  const g = new T.Group()
  g.add(Z.pezzi.furgone.clone())
  const F = Z.misure.furgone
  const ruote = []
  for (const x of [-F.passo, F.passo]) {
    for (const s of [-1, 1]) {
      const sterzo = new T.Group()
      sterzo.position.set(x, F.r, s * F.carreggiata)
      const w = Z.pezzi['ruota-furgone'].clone()
      if (s < 0) w.rotation.y = Math.PI
      const gira = new T.Group().add(w)
      sterzo.add(gira)
      g.add(sterzo)
      ruote.push({ sterzo, gira, davanti: x > 0, s })
    }
  }
  g.position.set(0, -100, 0) // nasce fuori vista: la prima mossa lo mette sulla strada
  const f = { g, ruote, bay, bx: POSTI[bay], fase: null, s: 0, curva: null, sterza: 0, prenota: 0, scaricato: false }
  aggiungiTocco(g, 4.9, 2.2, 2.0, { tipo: 'consegne', f })
  return f
}
function viaggio(f, nome, avanti, velocita) {
  f.curva = new T.CatmullRomCurve3(strada(nome, f.bx).map(([x, y]) => V(x, y)), false, 'centripetal')
  f.lungo = f.curva.getLength()
  f.durata = f.lungo / (velocita * valCons('velocita')) + 1.2
  f.t = 0
  f.avanti = avanti
  f.fase = nome
  f.dir = null
}
let sinceFurgone = 0
let ultimoPezzo = 0 // quando è arrivato l'ultimo pezzo sul bancale
function muoviFurgone(dt) {
  sinceFurgone += dt
  // camion dei rifornimenti: parte subito appena ci sono ordini, senza pausa e senza contare nei camion che ritirano i pezzi
  const attesaMat = G.ordini.length > 0 && !G.furgoni.some((f) => f.materiali && !f.scaricato)
  if (attesaMat) {
    const bayMat = [0, 1, 2, 3].find((b) => !G.furgoni.some((f) => f.bay === b))
    if (bayMat != null) {
      const f = creaFurgone(bayMat)
      f.materiali = true
      G.furgoni.push(f)
      S.scena.add(f.g)
      viaggio(f, 'arriva', true, CS.velocitaRifornimenti)
    }
  }
  const posti = valCons('camion')
  if (!attesaMat && G.furgoni.filter((f) => !f.materiali).length < posti && sinceFurgone > CS.pausa) {
    const bay = [0, 1, 2, 3].slice(0, posti).find((b) => !G.furgoni.some((f) => f.bay === b))
    const libere = G.pila.length - G.prenotati
    // parte con il minimo di pezzi; se per attesaPezzi secondi non ne arrivano altri (scorte finite, operai occupati o assenti) basta anche 1 pezzo
    const fermi = libere >= 1 && G.arrivano === 0 && (tut?.attivo() || Date.now() - ultimoPezzo > CS.attesaPezzi * 1000) // nel tutorial il camion parte subito col primo pezzo
    if (bay != null && ((libere >= CS.partenzaMin && G.operai.length) || fermi)) {
      const f = creaFurgone(bay)
      f.prenota = Math.min(libere, valCons('grandi')); G.prenotati += f.prenota // i pezzi che questo camion porta via
      G.furgoni.push(f)
      S.scena.add(f.g)
      viaggio(f, 'arriva', true, 9)
      sinceFurgone = 0
    }
  }
  for (const f of [...G.furgoni]) muoviUnFurgone(f, dt)
}
function muoviUnFurgone(f, dt) {
  if (!f.curva) return
  f.t = Math.min(f.durata, f.t + dt)
  const q = piano(f.t / f.durata)
  const p = f.curva.getPointAt(q)
  const tan = f.curva.getTangentAt(q)
  const dir = f.avanti ? tan : tan.clone().negate()
  const prima = f.g.position.clone()
  f.g.position.copy(p)
  const ang = Math.atan2(-dir.z, dir.x)
  const fatta = p.distanceTo(prima) * (f.avanti ? 1 : -1)
  const cambio = f.dir === null ? 0 : Math.atan2(Math.sin(ang - f.dir), Math.cos(ang - f.dir))
  const curv = Math.abs(fatta) > 1e-4 ? cambio / fatta : 0
  f.sterza += (limita(Math.atan(curv * 2 * Z.misure.furgone.passo), -0.6, 0.6) - f.sterza) * Math.min(1, dt * 6)
  f.dir = ang
  f.g.rotation.y = ang
  for (const r of f.ruote) {
    r.gira.rotation.z -= fatta / Z.misure.furgone.r
    if (r.davanti) r.sterzo.rotation.y = f.sterza
  }
  if (f.t < f.durata) return
  f.curva = null
  if (f.fase === 'arriva') viaggio(f, 'indietro', false, f.materiali ? CS.velocitaRifornimenti / 2 : 2.6)
  else if (f.fase === 'indietro') (f.materiali ? scarica(f) : carica(f))
  else {
    if (!f.materiali) G.tot.camion = (G.tot.camion || 0) + 1
    S.scena.remove(f.g)
    for (let k = tocchi.length - 1; k >= 0; k--) if (tocchi[k].userData.f === f) tocchi.splice(k, 1)
    G.furgoni.splice(G.furgoni.indexOf(f), 1)
  }
}
// il camion lascia i materiali ordinati sul magazzino dello spiazzo
async function scarica(f) {
  f.scaricato = true
  const ordini = G.ordini.splice(0)
  const retro = f.g.localToWorld(new T.Vector3(-2.3, 1.0, 0))
  const a = P3(portaMagazzino(), 0.6)
  for (const o of ordini) {
    const x = modelloMateriale(o.k)
    await mov.vai(0.35 / valCons('velocita'), (q) => { x.position.lerpVectors(retro, a, q); x.position.y += Math.sin(q * Math.PI) * 0.7 })
    S.scena.remove(x)
    G.mat[o.k] = (G.mat[o.k] || 0) + o.n
    rifaiMagazzino()
    suona.posa()
  }
  salva()
  viaggio(f, 'via', true, CS.velocitaRifornimenti)
}
async function carica(f) {
  const carico = G.pila.splice(Math.max(0, G.pila.length - f.prenota)) // porta via le ultime pile
  G.prenotati -= f.prenota
  const n = carico.length
  const retro = f.g.localToWorld(new T.Vector3(-2.3, 1.0, 0))
  let incasso = 0
  for (const p of carico.reverse()) {
    const r = p.o
    const da = r.position.clone()
    await mov.vai(0.32 / valCons('velocita'), (q) => { r.position.lerpVectors(da, retro, q); r.position.y += Math.sin(q * Math.PI) * 0.7 })
    S.scena.remove(r)
    const v = K.valore(p)
    incasso += Math.round(v * bonusCamion())
    contaVenduto(p)
    suona.posa()
  }
  G.soldi += incasso
  G.venduto += n
  guadagno(incasso)
  conti(true)
  suona.bene()
  avviso(`${TX.venduto}: ${n}`)
  viaggio(f, 'via', true, 8)
}
// ---------- cose da toccare: volumi invisibili ----------
const tocchi = []
const invisibile = new T.MeshBasicMaterial({ visible: false })
function aggiungiTocco(padre, l, a, p, dati, x = 0, z = 0) {
  const m = new T.Mesh(new T.BoxGeometry(l, a, p), invisibile)
  m.position.set(x, a / 2, z)
  m.userData = dati
  padre.add(m)
  tocchi.push(m)
  return m
}
function volumeFisso(pos, l, a, p, dati) {
  const g = new T.Group()
  g.position.copy(pos)
  S.scena.add(g)
  aggiungiTocco(g, l, a, p, dati)
  return g
}

function tocca(x, y) {
  sveglia()
  const r = raggio(x, y)
  const h = r.intersectObjects(tocchi).find((k) => k.object.userData.tipo !== 'spiazzo')
  const d = h?.object.userData
  // macchinario sollevato: si posa solo con Conferma
  if (G.su) return
  if (!d) return
  if (G.nastroModo && d.tipo !== 'nastro') return
  // inizio guidato: prima l'ufficio (smontagomme), poi il macchinario (operaio); il resto non risponde
  if (tut && !tut.puoTocco(d)) return
  suona.tac()
  if (d.tipo === 'macchina' && d.m.arredo) return
  if (d.tipo === 'macchina') (d.m.nome === 'ufficio' ? SC.ufficio() : eMag(d.m) ? SC.magazzino('scorte', d.m.nome) : SC.macchina(d.m, tut?.scheda(d.m)))
  else if (d.tipo === 'nastro') schedaNastro(d.n)
  else if (d.tipo === 'operaio') SC.macchina(d.o.m, 'migliora')
  else if (d.tipo === 'bacheca') { bacheca3d?.tocca(); SC.bacheca(); tut?.segna('bacheca'); tut?.segna('ordiniBacheca') }
  else if (d.tipo === 'consegne') { SC.consegne(); tut?.segna('consegne') }
  else if (d.tipo === 'terreno') SC.terreno(d.id)
  else if (d.tipo === 'trasporto') SC.trasporto(d.id)
}
function raggio(x, y) {
  const r = new T.Raycaster()
  r.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), S.camera)
  return r
}
// in modalità nastro: il dito su un quadretto di un rullo già disegnato (da lì parte un ramo)
function ramoSotto(x, y) {
  const p = sulPavimento(x, y)
  if (!p) return null
  const [i, j] = cellaDi(p)
  const n = nastroDiCella(i, j)
  if (!n) return null
  const k = n.celle.findIndex(([a, b]) => a === i && b === j)
  return k >= 0 ? { n, k } : null
}
// in modalità nastro: il dito sul tavolino d'uscita (o sulla fila davanti) o sulla casella gialla di partenza
function partenzaSotto(x, y) {
  const p = sulPavimento(x, y)
  if (!p) return null
  const [i, j] = cellaDi(p)
  for (const m of lavorano()) {
    if (m.su) continue
    if (m.celle.some(([a, b]) => a === i && b === j)) return { m }
    if (dentro(i, j) && occ[chiave(i, j)] === 0 && attacco(m, i, j, 'uscita') != null) return { m, cella: [i, j] }
  }
  for (const g of [ED.magazzino, ED.magazzinoFreni]) {
    if (!g || g.su) continue
    if (g.celle.some(([a, b]) => a === i && b === j)) return { m: g }
    if (dentro(i, j) && occ[chiave(i, j)] === 0 && attaccoLibero(g, i, j) != null) return { m: g, cella: [i, j] }
  }
  return null
}
function macchinaSotto(x, y) {
  const h = raggio(x, y).intersectObjects(tocchi).find((k) => k.object.userData.tipo === 'macchina' && !(G.nastroModo && k.object.userData.m.edificio && !eMag(k.object.userData.m)))
  return h ? h.object.userData.m : null
}
const sulPavimento = (x, y) => { const v = S.sulPiano(x, y, 'y', 0); return v ? piano2d(v) : null }

// ---------- salvataggio sul telefono e guadagno a gioco chiuso ----------
const pz = (p) => ({ stadio: p.stadio, tipo: p.tipo, inCasa: p.inCasa, stelle: p.stelle, verniciato: p.verniciato, grezzo: p.grezzo, modello: p.modello, plus: p.plus, aMano: p.aMano, via: p.via })
// un macchinario come si salva (prima = dove sta davvero: ancora, giro, angolo, tavolini)
function datiMacchina(m, prima = m) {
  const uscita = [...m.uscita, ...nastri.filter((n) => n.da === m && !n.mat).flatMap((n) => n.pezzi.map((x) => x.p))]
  if (m.operaio?.porta && !m.operaio.porta.materiale) uscita.unshift(m.operaio.porta)
  return { id: m.id, nome: m.nome, ancora: prima.ancora, giro: prima.giro, angolo: prima.angolo, tav: prima.tav, livello: m.livello, fatti: m.fatti,
    mat: m.mat, modello: m.modello, operaio: m.operaio ? { livello: m.operaio.livello } : null, entrata: m.entrata.map(pz), uscita: uscita.slice(0, C.attesa + 4).map(pz) }
}
const datiNastro = (n) => ({ id: n.id, padre: n.padre?.id || 0, fonde: n.fondeIn?.id || 0, k: n.k || 0, da: n.da.id, a: n.a === SPIAZZO ? 0 : n.a.id, celle: n.celle, fine: n.fine, colDa: n.colDa })
function statoDaSalvare() {
  // soldi al secondo degli ultimi minuti di gioco (per il guadagno a gioco chiuso)
  const ora = Date.now()
  G.storia = G.storia.filter(([t]) => ora - t < C.offline.finestra * 1000)
  if (G.storia.length >= 3) {
    const tempo = Math.max(60, (ora - G.storia[0][0]) / 1000)
    G.alSecondo = G.storia.reduce((a, [, x]) => a + x, 0) / tempo
  }
  const soldi = G.soldi + (G.su?.nuovo ? G.su.prezzo : 0)
  const macchine = G.macchine.filter((m) => !(G.su?.nuovo && G.su.m === m)).map((m) => datiMacchina(m, G.su && !G.su.nuovo && G.su.m === m ? G.su.prima : m))
  // i materiali sui rulli contano come scorta
  const mat = { ...G.mat }
  for (const n of nastri) if (n.mat) for (const x of n.pezzi) mat[x.p.k] = (mat[x.p.k] || 0) + 1
  return { v: N.versioneSalvataggio, quando: ora, soldi, gemme: G.gemme, terreni: G.terreni, trasporti: G.trasporti, archivio: G.archivio, ob: G.ob, sf: G.sf, punti: G.punti, mat, magazziniere: G.magazziniere, auto: G.auto, ordini: G.ordini, scorta: G.scorta, venduto: G.venduto,
    guida: G.guida, tutV: 2, tut: G.tut, tutN: G.tutN, tutNFatto: G.tutNFatto, tutO: G.tutO, tutOFatto: G.tutOFatto, bac: G.bac, sug: G.sug, rifaiMini: G.rifaiMini, tutFlag: G.tutFlag, tutFatto: G.tutFatto, quant: G.quant, alSecondo: G.alSecondo, consegne: G.consegne, tot: G.tot, storia: G.storia, speciali: G.speciali, inCorso: G.inCorso, attese: G.attese, nSpeciali: G.nSpeciali, pila: G.pila.map(pz), macchine,
    luogo: G.luogo, deposito: G.deposito,
    nastri: G.su && !G.su.nuovo ? [] : nastri.map(datiNastro) }
}
function creaEdifici() {
  for (const nome of [...Object.keys(C.edifici), ...Object.keys(Z.misure.arredi || {})]) {
    if (ED[nome] || (nome === 'magazzinoFreni' && !G.terreni.f1)) continue // il magazzino dei freni c'è da quando si compra il centrale dei freni
    nuovaMacchina(nome, { id: ++ultimoId, ancora: [0, 0], giro: 0, angolo: 0, livello: 1, fatti: 0, tav: { entrata: null, uscita: null }, mat: {} })
    const m = ED[nome]
    m.su = true
    occupa()
    const [x, y] = m.arredo ? [arredoDi(nome).x, arredoDi(nome).y] : C.edifici[nome].posto
    if (m.arredo) mettiCentro(m, (x - X0) / Q - 0.5, (y - Y0) / Q - 0.5); else vicinoA(m, { x, y }) // gli arredi partono dove stavano, senza controlli
    m.su = false
    occupa()
    aggiornaMacchina(m, true)
  }
}
// ---------- partita di prova dell'officina (14/12/2026): ?metti=forno,tornio&guarda=tornio ----------
// Solo nella partita di prova (salvataggio a parte): i macchinari scelti si mettono nel capannone, uno accanto all'altro,
// ognuno col suo operaio, e la camera guarda quello della scheda. La partita vera non cambia mai.
function prova() {
  const q = new URLSearchParams(location.search)
  const attiva = sessionStorage.getItem('officina-prova') === '1'
  return { metti: attiva ? (q.get('metti') || '').split(',').filter((n) => C.macchine[n]) : [], guarda: q.get('guarda'), liv: attiva ? Math.max(0, Math.min(100, Number(q.get('liv')) || 0)) : 0 }
}
// punto del capannone piu lontano da muri e da tutto cio che occupa (il bordo della griglia conta come muro):
// nella prova il macchinario si mette li, cosi si vede bene ogni lato. Parte dal punto di partenza e sceglie il piu libero.
function puntoLibero(da) {
  const dist = new Int16Array(GW * GH).fill(-1)
  const coda = []
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const bordo = i === 0 || j === 0 || i === GW - 1 || j === GH - 1
      if (bordo || occ[chiave(i, j)] !== 0) { dist[chiave(i, j)] = 0; coda.push([i, j]) }
    }
  }
  for (let k = 0; k < coda.length; k++) {
    const [i, j] = coda[k]
    const d = dist[chiave(i, j)]
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = i + a
      const y = j + b
      if (x < 0 || y < 0 || x >= GW || y >= GH || dist[chiave(x, y)] >= 0) continue
      dist[chiave(x, y)] = d + 1
      coda.push([x, y])
    }
  }
  let meglio = null
  let mD = -1
  let mV = 1e9
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const d = dist[chiave(i, j)]
      const p = centroCella(i, j)
      const lontano = Math.hypot(p.x - da.x, p.y - da.y)
      if (d > mD || (d === mD && lontano < mV)) { mD = d; mV = lontano; meglio = p }
    }
  }
  return meglio || da
}
function mettiPerProva({ metti, guarda, liv }) {
  if (!metti.length) return
  const v0 = S.meta.guarda
  // terreni prima: servono per sapere dove sta lo spazio libero. Un macchinario di un altro luogo (es. i freni) si prova nel suo luogo
  const luogoProva = luogoDelReparto(metti[0])
  const terreniPrima = [...new Set(metti.map((n) => TERRENO_DI[n]).filter(Boolean))].filter((id) => !G.terreni[id])
  if (terreniPrima.some((id) => /^f/.test(id)) && !G.terreni.f1) terreniPrima.push('f1') // come nel gioco vero: i freni partono dal centrale f1, che ha il magazzino dei freni
  if (terreniPrima.length || luogoProva !== G.luogo) {
    G.luogo = luogoProva
    for (const id of terreniPrima) G.terreni[id] = true
    preparaGriglia()
    applicaTerreni()
    creaEdifici()
  }
  occupa()
  const lib = puntoLibero({ x: v0.x, y: -v0.z })
  const v = { x: lib.x, z: -lib.y }
  const passo = 4 // metri tra un macchinario e l'altro: vicini, in fila come una catena
  // nella prova i capannoni dei macchinari scelti sono gia' aperti (terreni regalati)
  const terreniDa = [...new Set(metti.map((n) => TERRENO_DI[n]).filter(Boolean))].filter((id) => !G.terreni[id])
  if (terreniDa.length) {
    for (const id of terreniDa) G.terreni[id] = true
    preparaGriglia()
    occupa()
    applicaTerreni()
  }
  metti.forEach((nome, i) => {
    if (G.macchine.some((m) => m.nome === nome)) return
    nuovaMacchina(nome)
    const m = G.su?.m
    if (!m) return
    vicinoA(m, { x: v.x + (i - (metti.length - 1) / 2) * passo, y: -v.z })
    if (liv) m.livello = liv // solo nella partita di prova: vedere gli aspetti (?liv=20)
    aggiornaMacchina(m, true)
    scendi(m)
    if (!m.operaio) assumi(m)
    // se il davanti del macchinario guarda un muro l'operaio non può uscire: nella prova si gira come farebbe il giocatore
    const k = C.macchine[nome]
    const mag = magDi([k.usa, ...oppureDi(k)].find((x) => x && C.materiali[x]) || 'cerchio') || ED.magazzino
    for (let g = 0; g < 3 && mag?.lavoratore && !cammino(m.lavoratore, mag.lavoratore); g++) {
      m.su = true
      occupa()
      gira(m)
      if (!valida(m)) gira(m)
      m.su = false
      occupa()
      aggiornaMacchina(m, true)
    }
  })
  rifaiMagazzino()
  aggiornaSegni()
  conti()
  salva()
  // la camera inquadra i macchinari messi (uno solo: da vicino)
  const messi = G.macchine.filter((m) => metti.includes(m.nome))
  if (!messi.length) return
  const xs = messi.map((m) => m.g.position.x)
  const zs = messi.map((m) => m.g.position.z)
  const mg = messi.find((m) => m.nome === guarda) || messi[0]
  const largo = Math.max(10, Math.max(...xs) - Math.min(...xs) + 7, Math.max(...zs) - Math.min(...zs) + 7)
  const centro = messi.length > 1 ? [(Math.max(...xs) + Math.min(...xs)) / 2, 0, (Math.max(...zs) + Math.min(...zs)) / 2] : [mg.g.position.x, 0, mg.g.position.z]
  setTimeout(() => S.inquadra({ ...C.vista, guarda: centro, largo, alto: largo }), 300)
}
// ---------- prova di carico (21/12/2026): ?prova&pieno&misura ----------
// Solo nella partita di prova: tutti i terreni, tutti i macchinari al massimo, rulli collegati e scorte piene,
// per misurare la fluidità nel caso peggiore. La partita vera non cambia.
function riempiPerProva() {
  G.luogo = 1
  for (const t of Object.keys(C.terreno)) G.terreni[t] = true
  G.punti = C.livelli[C.livelli.length - 1]
  Object.assign(G, { soldi: 9e6, scorta: 999 })
  for (const k of Object.keys(C.materiali)) G.mat[k] = 500
  preparaGriglia()
  applicaTerreni()
  terreni.aggiorna()
  creaEdifici()
  occupa()
  for (const v of Object.keys(G.consegne)) if (CS[v]?.valori) G.consegne[v] = CS[v].valori.length
  apriPosti(valCons('camion'), true)
  const tutte = Object.values(C.reparti).flatMap((r) => Object.values(r.capannoni).flatMap((c) => c.macchine))
  const guarda = new URLSearchParams(location.search).get('guarda') // per fotografare da vicino un macchinario
  mettiPerProva({ metti: tutte, guarda, liv: C.livelloMassimoMacchina })
  for (const m of lavorano()) if (m.operaio) m.operaio.livello = C.livelloMassimoMacchina
  for (const m of G.macchine) if (m.edificio && !m.arredo) m.livello = C.edifici[m.nome]?.livelli?.length || m.livello
  for (const m of G.macchine) aggiornaMacchina(m, true)
  if (!G.magazziniere) { G.magazziniere = true; mettiMagazziniere() }
  rifaiMagazzino()
  occupa()
  for (const m of lavorano()) collegaPerProva(m)
  for (const m of [ED.magazzino, ED.magazzinoFreni]) if (m) for (let i = 0; i < 12; i++) collegaPerProva(m)
  setInterval(() => { for (const k of Object.keys(C.materiali)) G.mat[k] = 500 }, 5000)
  setTimeout(() => {
    const m = G.macchine.find((x) => x.nome === guarda)
    S.inquadra(m ? { ...C.vista, guarda: [m.g.position.x, 0, m.g.position.z], largo: 8, alto: 8 } : C.vista)
  }, 600)
}
// solo nelle partite di prova: per ogni capannone, quanti quadretti liberi ci sono e quanti ci si arriva a piedi dai magazzini
// (se un capannone fosse chiuso, i macchinari messi li' resterebbero fermi: "Strada chiusa")
function analisiStrade() {
  for (const t of Object.keys(C.terreno)) G.terreni[t] = true
  G.luogo = 1
  preparaGriglia()
  applicaTerreni()
  creaEdifici()
  rifaiMagazzino()
  occupa()
  const out = []
  const sorgenti = [['magazzino', ED.magazzino], ['magazzinoFreni', ED.magazzinoFreni]].filter(([, m]) => m)
  for (const [nome, mag] of sorgenti) {
    const [si, sj] = cellaDi(mag.lavoratore)
    const visti = new Uint8Array(GW * GH)
    const coda = [[si, sj]]
    visti[chiave(si, sj)] = 1
    for (let h = 0; h < coda.length; h++) {
      const [i, j] = coda[h]
      for (const [di, dj] of VICINI) {
        const a = i + di
        const b = j + dj
        if (!dentro(a, b) || visti[chiave(a, b)] || passa[chiave(a, b)] !== 1) continue
        visti[chiave(a, b)] = 1
        coda.push([a, b])
      }
    }
    const aree = [['capannone', Z.misure.capannone && [Z.misure.capannone.x0, Z.misure.capannone.y0, Z.misure.capannone.x1, Z.misure.capannone.y1]]]
    for (const t of Z.misure.terreni) if (t.luogo === G.luogo) aree.push([t.id, t.r], [t.id + '-passaggio', t.passaggio])
    for (const [id, r] of aree) {
      if (!r) continue
      let liberi = 0
      let arrivo = 0
      for (let j = 0; j < GH; j++) {
        for (let i = 0; i < GW; i++) {
          const p = centroCella(i, j)
          if (p.x < r[0] || p.x > r[2] || p.y < r[1] || p.y > r[3] || occ[chiave(i, j)] !== 0) continue
          liberi++
          if (visti[chiave(i, j)]) arrivo++
        }
      }
      out.push({ da: nome, zona: id, liberi, arrivo })
    }
  }
  return out
}
// solo nelle partite di prova: perche' un macchinario non trova la strada verso il suo magazzino
function diagnosiStrada(nome) {
  const m = G.macchine.find((x) => x.nome === nome)
  if (!m) return 'macchinario non trovato'
  const k = C.macchine[nome]
  const mat = [k.usa, ...oppureDi(k)].find((x) => x && C.materiali[x]) || 'cerchio'
  const mag = magDi(mat) || ED.magazzino
  const [i, j] = cellaDi(m.lavoratore)
  const [mi, mj] = cellaDi(mag.lavoratore)
  const cella = (a, b) => (dentro(a, b) ? `${occ[chiave(a, b)]}/${passa[chiave(a, b)]}` : 'fuori')
  const vic = VICINI.map(([a, b]) => cella(i + a, j + b)).join(' ')
  const vicMag = VICINI.map(([a, b]) => cella(mi + a, mj + b)).join(' ')
  return `${nome} usa ${mat} magazzino ${mag.nome}: andata ${!!cammino(m.lavoratore, mag.lavoratore)} cella ${[i, j]} ${cella(i, j)} vicini ${vic} | magazzino cella ${[mi, mj]} ${cella(mi, mj)} vicini ${vicMag} | luogo ${G.luogo}`
}
// il rullo più corto che parte da m e arriva dove può (ricerca sui quadretti liberi)
function collegaPerProva(m) {
  if (m.su || (!m.edificio && (m.nastro || !C.macchine[m.nome].esce))) return
  const coda = []
  const visti = new Set()
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    if (occ[chiave(i, j)] !== 0) continue
    const col = attaccoDa(m, i, j)
    if (col != null) { coda.push({ c: [i, j], col, prima: null }); visti.add(chiave(i, j)) }
  }
  for (let h = 0; h < coda.length; h++) {
    const n = coda[h]
    const fine = arrivo(m, ...n.c)
    // si preferisce il macchinario dopo; allo spiazzo vanno solo i prodotti finiti
    if (fine && !fine.fonde && (fine.d !== SPIAZZO || /imball/i.test(m.nome))) {
      const celle = []
      for (let x = n; x; x = x.prima) celle.unshift(x.c)
      const col = coda.find((x) => !x.prima && x.c === celle[0]).col
      if (!m.edificio) { mettiTavolo(m, 'uscita', col); occupa() }
      if (celle.every((c) => occ[chiave(...c)] === 0)) creaNastro(m, fine, celle, true, m.edificio ? col : null)
      return
    }
    for (const [di, dj] of VICINI) {
      const c = [n.c[0] + di, n.c[1] + dj]
      if (!dentro(...c) || visti.has(chiave(...c)) || occ[chiave(...c)] !== 0) continue
      visti.add(chiave(...c))
      coda.push({ c, col: n.col, prima: n })
    }
  }
}
// riquadro con fotogrammi al secondo, disegni e triangoli (solo nella partita di prova, ?misura)
function creaMisura() {
  const el = document.body.appendChild(document.createElement('div'))
  el.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:30;background:#000c;color:#fff;font:700 12px/1.4 monospace;padding:6px 8px;border-radius:6px;white-space:pre;pointer-events:none'
  let n = 0
  let da = performance.now()
  return () => {
    n++
    const ora = performance.now()
    if (ora - da < 2000) return
    const sul = nastri.reduce((a, x) => a + x.pezzi.length, 0)
    el.textContent = `fps ${Math.round((n * 1000) / (ora - da))}  x${S.stato.rapporto()}\ndisegni ${S.r.info.render.calls}  tri ${Math.round(S.r.info.render.triangles / 1000)}k\nmacchine ${lavorano().length}  rulli ${nastri.length}  pezzi ${sul}`
    n = 0
    da = ora
  }
}
let misura = null
let SC = null
let OB = null
let bacheca3d = null
let terreni = null
let trasporti = null
let tunnelFreni = null
let gBacheca = null
let pannelloBac = null
// ---------- bacheca: appesa al muro nord o ovest, si sposta tenendola premuta ----------
const BC = C.bacheca
// posti permessi per il centro lungo un muro (sul nord evita le finestre)
function limitiBac(muro) {
  const c = Z.misure.capannone
  if (muro === 'ovest') return [[c.y0 + BC.mezza, c.y1 - BC.mezza]]
  const x1 = c.x1
  const liberi = []
  let da = c.x0
  for (const [a, b] of BC.finestre) { liberi.push([da, a]); da = b }
  liberi.push([da, x1])
  return liberi.map(([a, b]) => [a + BC.mezza, b - BC.mezza]).filter(([a, b]) => b >= a)
}
function vicinoLimite(muro, t) {
  let meglio = null
  for (const [a, b] of limitiBac(muro)) {
    const q = Math.min(b, Math.max(a, t))
    if (meglio === null || Math.abs(q - t) < Math.abs(meglio - t)) meglio = q
  }
  return meglio
}
// il muro nord pieno: quello del capannone delle ruote, e dopo aver comprato il centrale dei freni quello piu' a nord (il suo)
const muroNordY = () => (G.terreni.f1 ? Z.misure.terreni.find((t) => t.id === 'f1').r[3] : Z.misure.capannone.y1)
function postoBac(b) {
  const c = Z.misure.capannone
  return b.muro === 'ovest' ? { x: c.x0 + BC.muro, y: b.t, rot: Math.PI / 2, n: [1, 0] } : { x: b.t, y: muroNordY() - BC.muro, rot: 0, n: [0, -1] }
}
// la fascia sempre libera davanti alla bacheca: [x0, y0, x1, y1]
function fasciaBac(b) {
  const c = Z.misure.capannone
  if (b.muro === 'ovest') return [c.x0, b.t - 2.6, c.x0 + BC.fascia, b.t + 2.6]
  const y1 = muroNordY()
  return [b.t - 2.6, y1 - BC.fascia, b.t + 2.6, y1]
}
function mettiBacheca(b = G.bac) {
  const p = postoBac(b)
  pannelloBac.position.copy(V(p.x, p.y, BC.altezza))
  pannelloBac.rotation.y = p.rot
  bacheca3d.gruppo.position.copy(V(p.x + p.n[0] * 0.04, p.y + p.n[1] * 0.04, BC.altezza))
  bacheca3d.gruppo.rotation.y = p.rot
  gBacheca.position.copy(V(p.x + p.n[0] * 0.4, p.y + p.n[1] * 0.4, BC.altezza - 1.45))
  gBacheca.rotation.y = p.rot
}
// la fascia è libera? (macchinari, rulli e arredi non possono starci)
function bacOk(b) {
  const [x0, y0, x1, y1] = fasciaBac(b)
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const p = centroCella(i, j)
      if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1 && (occ[chiave(i, j)] > 0 || occ[chiave(i, j)] <= -10)) return false
    }
  }
  return true
}
function sollevaBacheca() {
  G.suB = { prima: { ...G.bac }, cand: { ...G.bac } }
  suona.metallo()
  avviso(TX.sposta)
  aggiornaSegni()
}
function trascinaBacheca(x, y) {
  const c = Z.misure.capannone
  const cand = G.suB.cand
  const nordY = muroNordY() - BC.muro
  const cam = S.camera.position
  const dentro = (q, lungo, a, b) => q && q.y > 0 && q.y < c.alto && lungo >= a && lungo <= b
  const hn = S.sulPiano(x, y, 'z', -nordY)
  const ho = S.sulPiano(x, y, 'x', c.x0 + BC.muro)
  const okN = dentro(hn, hn?.x, c.x0, c.x1)
  const okO = dentro(ho, ho && -ho.z, c.y0, c.y1)
  let muro = cand.muro
  if (okN && okO) muro = hn.distanceTo(cam) <= ho.distanceTo(cam) ? 'nord' : 'ovest'
  else if (okN) muro = 'nord'
  else if (okO) muro = 'ovest'
  else return
  const t = muro === 'nord' ? hn.x : -ho.z
  cand.muro = muro
  cand.t = vicinoLimite(muro, t)
  mettiBacheca(cand)
  aggiornaSegni()
}
function posaBacheca() {
  const b = G.suB.cand
  if (!bacOk(b)) { avviso(TX.nonCentra); return }
  G.bac = { ...b }
  G.suB = null
  preparaGriglia()
  occupa()
  mettiBacheca()
  suona.posa?.()
  salva()
  aggiornaSegni()
}
function annullaBacheca() {
  G.suB = null
  mettiBacheca()
  aggiornaSegni()
}
const bachecaSotto = (x, y) => raggio(x, y).intersectObjects(tocchi).find((k) => k.object.userData.tipo !== 'spiazzo')?.object.userData.tipo === 'bacheca'
// dopo ogni cambio dei terreni: pezzi del capannone, bacheca e righe del pavimento
function applicaTerreni() {
  mostraLuogo()
  terreni.applica()
  trasporti?.applica()
  tunnelFreni?.applica()
  mettiBacheca()
  linee.geometry.dispose()
  linee.geometry = lineeGriglia()
}
// ---------- luoghi (16/12/2026): ruote = luogo 1, freni = luogo 2, due posti completamente diversi ----------
// Il luogo 2 e' disegnato in Blender lontano (luogoDX) e qui si rimette sulle stesse coordinate del luogo 1: magazzino, ufficio, bacheca,
// griglia e camion funzionano uguale. Si vede un luogo alla volta; i macchinari dell'altro luogo restano da parte (depositi) e tornano come erano.
function mostraLuogo() {
  const due = G.luogo === 2
  for (const [n, v] of [['capannone', !due], ['terreno', !due], ['capannone2', due], ['terreno2', due]]) { const o = Z.fermi.getObjectByName(n); if (o) o.visible = v }
  mostraSfondo(!due)
  for (const m of G.macchine) if (m.edificio && !m.arredo) { // magazzino e ufficio: altro aspetto
    m.perno.remove(m.corpo)
    m.corpo = pezzoEdificio(m.nome, m.livello).clone()
    m.perno.add(m.corpo)
  }
  for (const m of G.macchine) if (m.corpo2) { m.corpo.visible = !due; m.corpo2.visible = due } // gli arredi cambiano forma
  if (ED.magazzinoFreni) ED.magazzinoFreni.g.visible = !due // il magazzino dei freni sta solo nel primo luogo
  rifaiMagazzino()
}
const luogoDelReparto = (nome) => Object.values(C.reparti).find((r) => Object.values(r.capannoni).some((c) => c.macchine.includes(nome)))?.luogo || 1
// il luogo n e' aperto quando tutti i reparti dei luoghi prima sono finiti (archiviati)
const luogoPronto = (n) => n === 1 || Object.entries(C.reparti).filter(([, r]) => r.luogo < n).every(([k]) => G.archivio[k])
const luoghiEsistenti = () => [...new Set(Object.values(C.reparti).map((r) => r.luogo))].sort()
// toglie dal gioco i macchinari del luogo (non il magazzino, l'ufficio e gli arredi) e li mette da parte come si salvano
function mettiDaParte() {
  const mie = G.macchine.filter((m) => !m.edificio)
  const dati = { macchine: mie.map((m) => datiMacchina(m)), nastri: nastri.map(datiNastro) }
  const scorta = G.scorta // i rulli tolti tornano in scorta, ma restano usati dal luogo da parte
  for (const m of mie) rimuoviMacchina(m)
  G.scorta = scorta
  return dati
}
function dissolvi(fatto) {
  const v = $('#dissolvi')
  v.classList.add('si')
  setTimeout(() => { fatto(); setTimeout(() => v.classList.remove('si'), 150) }, 380)
}
function vaiAlLuogo(n) {
  if (n === G.luogo || !luogoPronto(n) || G.su || G.suB || G.disegno || G.nastroModo) return false
  dissolvi(() => {
    G.deposito[G.luogo] = mettiDaParte()
    G.luogo = n
    const dep = G.deposito[n]
    delete G.deposito[n]
    preparaGriglia()
    occupa()
    applicaTerreni()
    if (dep) ricostruisciNastri(dep.nastri, ricostruisciMacchine(dep.macchine))
    occupa()
    aggiornaSegni()
    rifaiMagazzino()
    terreni.aggiorna()
    conti(true)
    S.inquadra(C.vista, true)
    salva()
  })
  return true
}
// carrello (primo livello) e poi tunnel a nastri (secondo) in un passaggio tra capannoni: chi ci passa va piu' in fretta
function compraTrasporto(id) {
  const lv = G.trasporti[id] || 0
  const k = C.trasporto[C.trasporto.ordine[lv]]
  if (!k || !G.terreni[id] || G.soldi < k.prezzo) return false
  G.soldi -= k.prezzo
  G.trasporti[id] = lv + 1
  trasporti.applica()
  conti(true)
  suona.bene()
  salva()
  return true
}
// tunnel dei freni: si compra dopo l'ala controllo; porta da solo i freni finiti alla piazzola
function compraTunnelFreni() {
  const k = C.tunnelFreni
  if (G.trasporti.tunnelFreni || !G.terreni.f3 || !paga(k.prezzo)) return false
  G.trasporti.tunnelFreni = 1
  tunnelFreni.applica()
  conti(true)
  suona.bene()
  salva()
  return true
}
// ogni "ogni" secondi un freno finito sale sul tunnel e arriva sul bancale dei camion (se c'è posto)
function portaFreni() {
  if (!tunnelFreni?.attivo() || !caricato) return
  for (const m of G.macchine) {
    if (m.su || m.edificio || !['freno', 'frenoOk', 'frenoImballato'].includes(C.macchine[m.nome]?.esce) || !m.uscita.length || dopo(m, m.uscita[0].stadio) || !haPosto(SPIAZZO)) continue
    const p = m.uscita.shift()
    rifaiPila(m)
    prenota(SPIAZZO)
    S.scena.add(p.o)
    const da = tunnelFreni.inizio.clone()
    const a = tunnelFreni.fine.clone()
    p.o.position.copy(da)
    mov.vai(C.tunnelFreni.durata, (q) => { p.o.position.lerpVectors(da, a, q) }).then(() => {
      S.scena.remove(p.o)
      disdici(SPIAZZO)
      alBancale(p, m)
    })
    return
  }
}
function compraTerreno(id) {
  const t = C.terreno[id]
  if (G.terreni[id] || !sbloccato(t.livello) || G.soldi < t.prezzo || (t.richiede && !G.archivio[t.richiede]) || (t.dopo && !G.terreni[t.dopo])) return false
  G.soldi -= t.prezzo
  G.terreni[id] = true
  preparaGriglia() // (la bacheca sul muro nord sale con lui sul muro pieno del centrale dei freni: `muroNordY`)
  occupa()
  if (id === 'f1') { creaEdifici(); rifaiMagazzino() }
  applicaTerreni()
  aggiornaSegni()
  conti(true)
  suona.bene()
  avviso(TX.terreni.ok)
  salva()
  return true
}
let caricato = false
// ?pieno (prova di carico): la partita finta non si salva mai, quella vera resta com'è. Non vale sul link pubblico.
const PIENO = new URLSearchParams(location.search).has('pieno') && !location.hostname.endsWith('github.io')
function salva() { if (caricato && !PIENO) scrivi(statoDaSalvare()) }
// rifa' i macchinari da come erano salvati (dal salvataggio o dal deposito di un luogo); ritorna id salvato → macchinario
function ricostruisciMacchine(lista) {
  const perId = new Map()
  for (const d of lista) {
    if (!C.macchine[d.nome] && !C.edifici[d.nome] && !arredoDi(d.nome)) continue
    const m = nuovaMacchina(d.nome, d)
    perId.set(d.id, m)
    for (const chi of ['entrata', 'uscita']) {
      for (const p of d[chi] || []) { const x = { ...p }; x.o = modelloPezzo(x); m[chi].push(x) }
      rifaiPila(m, chi)
    }
    if (d.operaio) {
      assumi(m, true)
      m.operaio.livello = d.operaio.livello
    }
  }
  return perId
}
function ricostruisciNastri(lista, perMacchine) {
  const perId = new Map([...G.macchine.map((m) => [m.id, m]), ...perMacchine]) // c'e' anche il magazzino, che sta in tutti i luoghi
  const nuovi = new Map() // nastri salvati (id vecchio) → nastri rifatti, per i rami
  for (const n of lista) {
    const da = perId.get(n.da)
    const a = n.a ? perId.get(n.a) : SPIAZZO
    if (!da || !a) { G.scorta += n.celle.length; continue }
    const padre = n.padre ? nuovi.get(n.padre) : null
    if (n.padre && !padre) { G.scorta += n.celle.length; continue }
    const b = n.fonde ? nuovi.get(n.fonde) : null
    const kf = b ? b.celle.findIndex(([x, y]) => x === n.fine.cellaB?.[0] && y === n.fine.cellaB?.[1]) : -1
    if (n.fonde && kf < 0) { G.scorta += n.celle.length; continue }
    const fatto = creaNastro(da, b ? { d: b.a, fonde: b, kf } : a === SPIAZZO ? { d: SPIAZZO, cella: n.fine.cella } : { d: a, col: n.fine.col }, n.celle, true, n.colDa, padre, n.k || 0)
    if (n.id) nuovi.set(n.id, fatto)
  }
}
function ripristina(st) {
  G.luogo = st.luogo === 2 ? 2 : 1
  G.deposito = st.deposito || {}
  G.terreni = Object.fromEntries(Z.misure.terreni.map((t) => [t.id, !!st.terreni?.[t.id]]))
  preparaGriglia()
  applicaTerreni()
  Object.assign(G, { soldi: st.soldi, gemme: st.gemme || 0, archivio: st.archivio || {}, trasporti: st.trasporti || {}, ob: st.ob || {}, sf: st.sf || {}, punti: st.punti || 0, mat: st.mat || {}, ordini: st.ordini || [], scorta: st.scorta || 0, venduto: st.venduto || 0,
    guida: st.guida ?? 0, tut: !st.tutV && st.tutFatto && st.tut >= 9 ? 99 : st.tut ?? ((st.guida ?? 0) >= 3 ? 99 : 0), tutN: st.tutN || 0, rifaiMini: !!st.rifaiMini, tutNFatto: st.tutNFatto ?? !!st.nastri?.length, tutO: st.tutO || 0, tutOFatto: st.tutOFatto ?? !!(st.speciali?.length || st.attese?.length || st.prossimoSpeciale), sug: st.sug || null, bac: st.bac || { muro: 'nord', t: 0 }, tutFlag: st.tutFlag || {}, tutFatto: st.tutFatto ?? (st.guida ?? 0) >= 3, quant: [1, 10, 100].includes(st.quant) ? st.quant : 1, alSecondo: st.alSecondo || 0, consegne: { ...G.consegne, ...(consegneSalvate(st.consegne) || {}) }, tot: st.tot || G.tot, storia: st.storia || [], speciali: st.speciali || (st.speciale ? [{ ...st.speciale, id: 1, accettato: false, incasso: 0 }] : []), inCorso: st.inCorso || 0, attese: st.attese || [], nSpeciali: st.nSpeciali ?? 99 }) // chi gioca già non rifà il primo giro di ordini
  if (!st.attese) for (const o of G.speciali) o.scade = Date.now() + C.speciali.durata * 1000 // gli ordini già in bacheca restano, con la scadenza nuova
  const perId = ricostruisciMacchine(st.macchine || [])
  creaEdifici()
  G.magazziniere = !!st.magazziniere
  G.auto = st.auto || {}
  if (G.magazziniere) mettiMagazziniere()
  ricostruisciNastri(st.nastri || [], perId)
  for (const p of st.pila || []) { const x = { ...p }; x.o = modelloPezzo(x); x.o.position.copy(PILA_BANCALE(G.pila.length)); G.pila.push(x) }
  rifaiMagazzino()
  occupa()
  trasporti?.applica()
  tunnelFreni?.applica()
  // a gioco chiuso si guadagna una parte di quello che si faceva giocando
  const via = Math.max(0, (Date.now() - st.quando) / 1000)
  const extra = Math.floor(G.alSecondo * via * C.offline.parte + renditaArchivio() * via)
  const daOrdine = sessionStorage.getItem(AL_LAVORO) && via <= C.speciali.recuperoMassimo
  sessionStorage.removeItem(AL_LAVORO)
  if (daOrdine) assente = st.quando
  else if (via > C.offline.minimo && extra > 0) {
    // Ritira dà il guadagno; di fianco c'è sempre il video per averlo doppio. Se si chiude senza scegliere, si ritira il normale.
    let preso = false
    const dai = (n) => { if (preso) return; preso = true; G.soldi += n; conti(true); salva() }
    FIN.apri({
      titolo: TX.mentreVia,
      schede: [{ id: 'u', nome: TX.mentreVia, html: () => `<div class="grande">${MONETA}<b>${corto(extra)}</b></div><div class="tasti">${tasto('ritira', TX.bacheca.ritira)}<button class="tasto forte" data-az="video">${ICONA_VIDEO}x2</button></div>` }],
      az: {
        ritira() { dai(extra); chiudi() },
        async video() { if (preso || !(await mostraPremio('doppio'))) return; dai(extra * 2); avviso(TX.bacheca.doppioOk); chiudi() }
      },
      allaChiusura: () => dai(extra)
    })
  }
}

// ---------- la mano che guida i primi passi ----------
function percorsoMano() {
  if ($('#scheda').classList.contains('si')) return null
  const fermo = (p) => [p, p]
  if (G.su) { const p = G.su.m.g.position.clone().setY(0.8); return [p, p.clone().add(new T.Vector3(1.6, 0, 0))] }
  if (G.nastroModo && !G.disegno) {
    const m = lavorano().find((x) => !x.su && !x.nastro && x.tav.uscita != null)
    if (!m) return null
    const t = P3(posTavolo(m, 'uscita'), 0.9)
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (occ[chiave(i, j)] === 0 && attacco(m, i, j, 'uscita') === m.tav.uscita) return [t, P3(centroCella(i, j), 0.9)]
    return null
  }
  const dito = tut?.passo()?.mira.dito
  if (dito) { const r = $(dito).getBoundingClientRect(); return fermo({ schermo: { x: r.left + r.width / 2, y: r.top + r.height * 0.6 } }) }
  const mira = tut?.passo()?.mira.mondo
  if (mira) {
    const mac = lavorano()[0]
    const M = Z.misure
    if (mira === 'vista') { const g = S.meta.guarda; return [g.clone().add(new T.Vector3(2.5, 0, 0)), g.clone().add(new T.Vector3(-2.5, 0, 0))] }
    if (mira === 'ufficio') return fermo(ED.ufficio.g.position.clone().setY(1.2))
    if (mira === 'smontagomme' || mira === 'equilibratrice') { const x = lavorano().find((k) => k.nome === mira); return x ? fermo(x.g.position.clone().setY(1.0)) : null }
    if (mira === 'macchina') return mac ? fermo(mac.g.position.clone().setY(1.0)) : null
    if (mira === 'magazzino') return fermo(P3(portaMagazzino(), 1.0))
    if (mira === 'spiazzo') return fermo(V(POSTI[0], -9.2 - SPOSTA, 0.3)) // il primo posteggio: la piazzola dei camion
    if (mira === 'bacheca') { bacheca3d.gruppo.updateMatrixWorld(true); return fermo(bacheca3d.gruppo.localToWorld(new T.Vector3(0, -0.15, 0.15))) }
  }
  // senza materiali la manina indica il magazzino, dove si ordinano
  if (G.guida >= 2 && !G.ordini.length && !Object.values(G.mat).some((n) => n > 0) && !lavorano().some((m) => Object.values(m.mat).some((n) => n > 0))) return fermo(P3(portaMagazzino(), 1.0))
  return null
}

// ---------- tocchi: un dito sposta la vista, due dita avvicinano; tieni premuto un macchinario per spostarlo; ----------
// ---------- in modalità nastro si disegna partendo da un macchinario ----------
function dita() {
  const tela = $('#tela')
  const su = new Map()
  let inizio = null
  let distanza = 0
  let angolo = 0
  let mezzo = 0
  const apertura = () => { const [a, b] = [...su.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const verso = () => { const [a, b] = [...su.values()]; return Math.atan2(b.y - a.y, b.x - a.x) }
  const altezza = () => { const [a, b] = [...su.values()]; return (a.y + b.y) / 2 }
  tela.addEventListener('pointerdown', (e) => {
    tela.setPointerCapture(e.pointerId)
    su.set(e.pointerId, { x: e.clientX, y: e.clientY })
    mano.tocco()
    if (su.size === 1) {
      inizio = { x: e.clientX, y: e.clientY, t: performance.now(), mosso: false, cosa: null, tieni: 0 }
      const m = macchinaSotto(e.clientX, e.clientY)
      if (G.suB) {
        if (!m && bachecaSotto(e.clientX, e.clientY)) inizio.cosa = 'trascinaB'
      } else if (G.su) {
        if (m === G.su.m || G.su.m.celle.some(([i, j]) => { const p = sulPavimento(e.clientX, e.clientY); if (!p) return false; const [a, b] = cellaDi(p); return a === i && b === j })) inizio.cosa = 'trascina'
      } else if (G.nastroModo && !m && ramoSotto(e.clientX, e.clientY)) {
        const { n, k } = ramoSotto(e.clientX, e.clientY)
        if (iniziaRamo(n, k)) inizio.cosa = 'disegno'
      } else if (G.nastroModo && (m || partenzaSotto(e.clientX, e.clientY))) {
        const p = partenzaSotto(e.clientX, e.clientY)
        inizio.cosa = 'disegno'
        iniziaDisegno(m || p.m)
        if (p?.cella) disegnaVerso(centroCella(...p.cella))
      } else if (m && (!tut || tut.puoTieni())) {
        const qui = inizio
        qui.tieni = setTimeout(() => { if (inizio === qui && !qui.mosso && su.size === 1) { qui.cosa = 'trascina'; solleva(m); aggiornaSegni() } }, C.tieni * 1000)
      } else if (!m && !G.nastroModo && (!tut || tut.puoTieni()) && bachecaSotto(e.clientX, e.clientY)) {
        const qui = inizio
        qui.tieni = setTimeout(() => { if (inizio === qui && !qui.mosso && su.size === 1) { qui.cosa = 'trascinaB'; sollevaBacheca() } }, C.tieni * 1000)
      }
    }
    if (su.size === 2) {
      distanza = apertura()
      angolo = verso()
      mezzo = altezza()
      if (inizio) {
        inizio.mosso = true
        clearTimeout(inizio.tieni)
        if (inizio.cosa === 'disegno') finisciDisegno()
        inizio.cosa = null
      }
    }
  })
  tela.addEventListener('pointermove', (e) => {
    const d = su.get(e.pointerId)
    if (!d) return
    if (su.size === 1 && inizio) {
      if (Math.hypot(e.clientX - inizio.x, e.clientY - inizio.y) > 12) { inizio.mosso = true; clearTimeout(inizio.tieni) }
      const p = sulPavimento(e.clientX, e.clientY)
      if (inizio.cosa === 'disegno') { if (p) disegnaVerso(p) } else if (inizio.cosa === 'trascina') {
        if (p && inizio.mosso) { trascina(G.su.m, p); aggiornaSegni() }
      } else if (inizio.cosa === 'trascinaB') {
        if (inizio.mosso) trascinaBacheca(e.clientX, e.clientY)
      } else if (inizio.mosso) {
        const a = S.sulPiano(d.x, d.y, 'y', 0)
        const b = S.sulPiano(e.clientX, e.clientY, 'y', 0)
        if (a && b) {
          const g = S.meta.guarda
          g.x = limita(g.x + a.x - b.x, -34, 92)
          g.z = limita(g.z + a.z - b.z, -14, 14)
          S.vista.guarda.x += g.x - S.vista.guarda.x
          S.vista.guarda.z += g.z - S.vista.guarda.z
          tut?.segna('vista')
        }
      }
    }
    d.x = e.clientX
    d.y = e.clientY
    if (su.size === 2) {
      const ora = apertura()
      S.giro.zoom = limita((S.giro.zoom * distanza) / ora, C.zoom[0], C.zoom[1])
      tut?.segna('vista')
      distanza = ora
      // girando le due dita la vista gira intorno all'officina; spostandole su o giù si inclina
      const a = verso()
      S.giro.lato += (Math.atan2(Math.sin(a - angolo), Math.cos(a - angolo)) * 180) / Math.PI
      angolo = a
      const h = altezza()
      S.giro.su = limita(S.giro.su + (h - mezzo) * 0.25, C.inclina[0], C.inclina[1])
      mezzo = h
    }
  })
  const via = (e) => {
    if (!su.delete(e.pointerId)) return
    if (!su.size) mano.lascia(false)
    if (inizio) clearTimeout(inizio.tieni)
    if (inizio && !su.size) {
      if (inizio.cosa === 'disegno') {
        const vuoto = G.disegno?.padre && !G.disegno.celle.length
        finisciDisegno()
        if (vuoto && !inizio.mosso) tocca(e.clientX, e.clientY) // un tocco sul rullo apre la sua scheda
      } else if (!inizio.cosa && !inizio.mosso && performance.now() - inizio.t < 500) tocca(e.clientX, e.clientY)
      inizio = null
    }
  }
  tela.addEventListener('pointerup', via)
  tela.addEventListener('pointercancel', via)
}

// ---------- tutto insieme ----------
// barra in basso mentre si sposta un macchinario: Annulla, Gira, Conferma (nascosto se il posto è rosso)
function aggiornaPosa() {
  $('#posa').classList.toggle('si', !!(G.su || G.suB))
  $('#gira').style.visibility = G.suB ? 'hidden' : ''
  if (G.su) $('#conferma').classList.toggle('via', !valida(G.su.m))
  else if (G.suB) $('#conferma').classList.toggle('via', !bacOk(G.suB.cand))
}
let tempo = 0
let rulliInsieme = null
let operaiInsieme = null
function ogniFotogramma(dt) {
  tempo += dt
  mov.passo(dt)
  muoviNastri(dt)
  for (const o of G.operai) animaOperaio(o, dt)
  animaMagazziniere(dt)
  bacheca3d?.anima(dt, tempo)
  terreni?.anima(S.camera)
  trasporti?.anima(dt)
  tunnelFreni?.anima(dt)
  muoviFurgone(dt)
  apriPosti(valCons('camion'))
  muoviEsterno(dt)
  // i macchinari girano morbidi verso il loro angolo
  for (const m of G.macchine) {
    m.perno.rotation.y += (m.angolo - m.perno.rotation.y) * Math.min(1, dt * 12)
    if (m.operaio?.stato === 'lavora') for (const g of m.gira) g.rotation[m.nome === 'collaudoFreni' ? 'x' : 'y'] += dt * 6 // ruota e disco in prova
    if (m.ram) { // il pressore scende e risale mentre l'operaio lavora, poi torna su
      const giu = m.operaio?.stato === 'lavora' ? 0.5 - 0.5 * Math.cos((tempo * 2 * Math.PI) / C.pressa.periodo) : 0
      m.ram.position.y += (-C.pressa.corsa * giu - m.ram.position.y) * Math.min(1, dt * 10)
    }
  }
  aggiornaPosa()
  if (G.nastroModo && !G.disegno) { const q = 0.5 + 0.5 * Math.sin(tempo * C.pulsa * 2 * Math.PI); segni.material.color.setScalar(0.82 + 0.18 * q) } else segni.material.color.setScalar(1)
  mano.passo(dt, percorsoMano())
  rulliInsieme?.()
  operaiInsieme?.([...G.operai, ...(magazziniere ? [magazziniere] : [])].map((o) => o.g))
  misura?.()
}

try {
  S = creaScena($('#tela'), { vicino: 0.5, lontano: 300 })
  S.lampada.intensity = 0
  S.r.toneMappingExposure = C.esposizione
  S.lampada.castShadow = false
  S.r.shadowMap.type = T.PCFShadowMap
  const fondo = new T.Color(0xb9b2a6)
  S.scena.background = fondo
  S.scena.fog = new T.Fog(fondo, 170, 400)
  Z = await S.caricaZona((q) => { $('#velo .barra i').style.transform = `scaleX(${q})` })
  // meno disegni, stesso aspetto: parti dello stesso materiale unite, rulli disegnati tutti insieme (compatta.js)
  const perni = [...GIUNTURE, ...Object.values(PARTI).flat()]
  for (const [nome, p] of Object.entries(Z.pezzi)) {
    if (C.macchine[nome] || perni.includes(nome) || ['piano', 'pressa-ram', 'rulli', 'rulli-curva', 'rulli-T', 'op-bacino'].includes(nome)) compatta(p, perni)
  }
  for (const p of Object.values(Z.aspetti || {})) compatta(p, perni)
  rulliInsieme = creaIstanze(S.scena, ['rulli', 'rulli-curva', 'rulli-T', 'tavolo'])
  operaiInsieme = creaSquadre(S.scena)
  // sole dal vivo: ombre di tutto quello che si muove
  const sole = new T.DirectionalLight(0xfff1dc, Z.misure.sole.forza)
  sole.position.fromArray(Z.misure.sole.verso).multiplyScalar(45)
  sole.castShadow = true
  sole.shadow.mapSize.set(C.sole.mappa, C.sole.mappa)
  const ca = sole.shadow.camera
  ca.left = ca.bottom = -C.sole.lato
  ca.right = ca.top = C.sole.lato
  ca.near = 5
  ca.far = 95
  sole.shadow.bias = -0.0004
  sole.shadow.normalBias = 0.03
  S.scena.add(sole, sole.target)
  creaEsterno(S, Z, 1)
  preparaGriglia()
  occupa()
  creaSegni()
  const M = Z.misure
  gBacheca = volumeFisso(V(0, 0, 0), 5, 2.9, 0.8, { tipo: 'bacheca' })
  bacheca3d = creaBacheca({ scena: S.scena, V, bacheca: [0, 0, 0], quanti: C.speciali.massimo, scala: C.bacheca.scala })
  pannelloBac = Z.pezzi['bacheca-pannello'].clone() // sughero e cornice (di Blender), si appendono al muro nord o ovest
  S.scena.add(pannelloBac)
  mettiBacheca()
  terreni = creaTerreni({ scena: S.scena, V, Z, C, G, TX, corto, livello: livelloOra, volumeFisso, tocchi })
  trasporti = creaTrasporti({ scena: S.scena, V, Z, C, G, volumeFisso, tocchi })
  trasporti.applica()
  tunnelFreni = creaTunnelFreni({ scena: S.scena, V, C, G })
  tunnelFreni.applica()
  volumeFisso(V((M.spiazzo[0] + M.spiazzo[2]) / 2, (M.spiazzo[1] + M.spiazzo[3]) / 2), M.spiazzo[2] - M.spiazzo[0], 0.4, M.spiazzo[3] - M.spiazzo[1], { tipo: 'consegne' })
  volumeFisso(V(2.3, -8.7 - SPOSTA), 12.4, 0.3, 8.4, { tipo: 'consegne' }) // anche il piazzale dei posteggi dei camion, fuori dal muro, apre le consegne
  mano = creaMano($('#mano'), S)
  S.inquadra(C.vista, true)
  dita()
  // le barre in basso restano sopra la barra del browser del telefono: si alzano di quanto la pagina esce dalla parte visibile
  const vv = window.visualViewport
  const alzaBarre = () => { const giu = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0; document.documentElement.style.setProperty('--giu', `${Math.round(giu)}px`) }
  if (vv) { vv.addEventListener('resize', alzaBarre); vv.addEventListener('scroll', alzaBarre) }
  addEventListener('resize', alzaBarre)
  alzaBarre()
  const eraAzzerato = azzeraORipristina(N.azzeraVersione)
  if (eraAzzerato) setTimeout(() => avviso(TX.azzerato), 1500)
  const salvato = leggi()
  if (salvato) ripristina(salvato); else creaEdifici()
  rifaiMagazzino()
  applicaTerreni()
  terreni.aggiorna()
  apriPosti(valCons('camion'), true)
  // per provare: aprire il gioco con ?livello=3 porta la fabbrica a quel livello, con soldi e materiali
  const salto = Number(new URLSearchParams(location.search).get('livello'))
  const perProva = prova()
  if (senzaTutorial) Object.assign(G, { guida: 3, tut: 99, tutFatto: true, tutNFatto: true, tutOFatto: true }) // partita di prova: tutorial solo con l'interruttore
  if (salto > 0) {
    G.punti = Math.max(G.punti, C.livelli[Math.min(salto, C.livelli.length) - 1])
    G.soldi = Math.max(G.soldi, 50000)
    if (salto > 1 && G.guida < 3) { G.guida = 3; G.tut = 99; G.tutFatto = true } // per provare un livello alto: niente inizio guidato
    for (const [k, m] of Object.entries(C.materiali)) if (salto >= m.livello) G.mat[k] = Math.max(G.mat[k] || 0, 20)
    conti()
    rifaiMagazzino()
    history.replaceState(null, '', location.pathname)
  }
  OB = creaObiettivi({ C, G, livello: livelloOra, lavorano })
  tut = creaTutorial({ G, C, TX, costoOperaio, lavorano, avviso, suona, salva, conti, livello: livelloOra })
  SC = creaSchermate({ segna: (k) => tut?.segna(k), tutAttivo: () => !!tut?.attivo(), tutRiavvia: () => tut.riavvia(), suoniAccesi, cambiaSuoni, vibraAccesa, cambiaVibra, azzera, C, K, G, TX, FIN, OB, mostraPremio, compra, conti, aggiornaBacheca, moneta: MONETA, corto, tasto, puoiAMano, entraAMano, sbloccato, paga, salva, assumi, vendiMacchina, valoreVendita, costoMigl, costoOperaio, nonSiVende, modoNastro, solleva, aggiornaSegni, ED,
    assumiMagazziniere, autoRegola, autoCambia, livelloMag, tipiMag, scortaDi, cambiaModello, compraTerreno, compraTrasporto, compraTunnelFreni, vaiAlLuogo, luogoPronto, luoghi: luoghiEsistenti, suona, accettaOrdine, continuaOrdine, pagaOrdine, cambiaOrdine, saltaAttesa, valoreSpeciale: (p) => Math.round(K.valore(p) * C.speciali.paga * bonusCamion()), valorePrevisto, stradaOrdine, iconaOrdine, avviso, nuovaMacchina, materialiPer, iconaRuota })
  caricato = true
  tut.aggiorna()
  tut.mostra()
  setInterval(() => tut.aggiorna(), 500)
  pezzoAMano()
  mettiPerProva(perProva)
  if (sessionStorage.getItem('officina-prova') === '1') window.__prova = { G, C, analisiStrade, diagnosiStrada } // solo nelle partite di prova: serve alle prove automatiche
  if (PIENO) { Object.assign(G, { guida: 3, tut: 99, tutFatto: true, tutNFatto: true, tutOFatto: true }); riempiPerProva() }
  if (new URLSearchParams(location.search).has('misura')) misura = creaMisura()
  mostraLivello()
  await recupera()
  // ordine finito ma non ancora pagato (gioco chiuso con la finestra aperta): la ricompensa si riapre
  setTimeout(() => { const o = ordineInCorso(); if (o && o.fatti >= o.n && !FIN.aperta()) SC.ordineFinito(o) }, 3000)
  $('#livello').onclick = () => { sveglia(); if (G.guida < 3) return; suona.tac(); SC.fabbrica() }
  setInterval(controllaSpeciale, 1000)
  setInterval(salva, 10000)
  setInterval(riordina, 1000)
  setInterval(portaFreni, C.tunnelFreni.ogni * 1000)
  setInterval(() => { controllaArchivio(); for (const m of G.macchine) aspetto(m, C, Z.aspetti) }, 3000)
  setInterval(() => { const r = renditaArchivio(); if (r > 0 && !document.hidden) { G.soldi += r; conti(true) } }, 1000)
  setInterval(mostraAiuto, 2000)
  aggiornaBacheca()
  setInterval(aggiornaBacheca, 1500)
  setInterval(() => terreni.aggiorna(), 1500)
  $('#cgemme').onclick = () => { sveglia(); if (G.guida < 3) return; suona.tac(); SC.gemme() }
  $('#csoldi').onclick = () => { sveglia(); if (G.guida < 3) return; suona.tac(); SC.cambio() }
  $('#aiuto').onclick = async () => {
    sveglia(); suona.tac()
    if (!(await mostraPremio('soldi'))) return
    G.soldi += C.aiuto.premio
    conti(true); suona.bene(); avviso(`${TX.aiutoVideo}: +${C.aiuto.premio}`); mostraAiuto(); salva()
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) salva() })
  conti()
  aggiornaBarra()
  $('#fine-nastro').onclick = () => { sveglia(); suona.tac(); modoNastro(false) }
  $('#gira').onclick = () => { sveglia(); if (G.su) { gira(G.su.m); aggiornaSegni() } }
  $('#conferma').onclick = () => { sveglia(); if (G.su) { posaMacchina(); aggiornaSegni() } else if (G.suB) posaBacheca() }
  $('#annulla').onclick = () => { sveglia(); suona.tac(); if (G.su) { annullaMacchina(); aggiornaSegni() } else if (G.suB) annullaBacheca() }
  for (const [k, t] of Object.entries({ annulla: TX.annulla, gira: TX.gira, conferma: TX.conferma })) $('#' + k).setAttribute('aria-label', t)
  $('#conferma b').textContent = TX.conferma
  $('#impost').onclick = () => { sveglia(); suona.tac(); SC.impostazioni() }
  S.avvia(ogniFotogramma)
  requestAnimationFrame(() => $('#velo').classList.add('via'))
} catch (e) {
  console.error(e)
  $('#velo').insertAdjacentHTML('beforeend', `<p>${TESTI.errore3d}</p>`)
}
