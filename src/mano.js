// Lavoro a mano: una sola scena per tutta la catena dei macchinari (banco della ruota e postazioni degli altri macchinari).
// La pagina non si ricarica mai: i due ambienti (banco e capannone) si caricano una volta, il secondo in sottofondo, e si
// passa dall'uno all'altro con una dissolvenza breve. Quello che non serve più si scarica. Stelle e "Fatto" una volta sola, alla fine.
import * as T from 'three'
import { bloccaTocchiBrowser } from './tocchi.js'
import { creaScena } from './scena.js'
import { TESTI, N } from './dati.js'
import { sveglia, cambiaSuoni, suoniAccesi } from './suoni.js'
import { mostraAiutoMano, mostraMini } from './aiuto-mano.js'
import { creaBanco } from './ruota.js'
import { creaLavoro, N_PASSI } from './lavoro.js'
import { senzaTutorial } from './prova.js'

bloccaTocchiBrowser()
const $ = (q) => document.querySelector(q)
const C = N.capannone
const DOMANDA = new URLSearchParams(location.search)
const BANCO = ['smontagomme', 'equilibratrice']

// macchinari della catena: il primo è quello da cui si entra, poi ?catena=nome:id,...
const STAZIONI = [{ nome: DOMANDA.get('m'), id: Number(DOMANDA.get('id')) },
  ...(DOMANDA.get('catena') || '').split(',').filter(Boolean).map((s) => { const [nome, id] = s.split(':'); return { nome, id: Number(id) } })]
  .filter((x) => C.macchine[x.nome]).slice(0, 12)
const MIN = Number(DOMANDA.get('min')) || 0
const SOLO_BANCO = STAZIONI.every((x) => BANCO.includes(x.nome))
const ORD = Number(DOMANDA.get('ord')) || 0 // id dell'ordine speciale: la strada è quella dell'ordine
const ORDINE = ORD ? Number(DOMANDA.get('ordine')) || 1 : 0 // pezzi da fare di seguito per l'ordine
const RIPARTE = ORDINE > 1 && !SOLO_BANCO // la catena riparte da capo per ogni pezzo (il solo banco fa le ruote di seguito da sé)

// tratti di catena: il banco (smontagomme, poi equilibratrice) o una fila di postazioni
const segmenti = []
for (let i = 0; i < STAZIONI.length; i++) {
  const s = STAZIONI[i]
  if (s.nome === 'smontagomme') {
    const due = STAZIONI[i + 1]?.nome === 'equilibratrice'
    segmenti.push({ tipo: 'banco', stazioni: STAZIONI.slice(i, i + (due ? 2 : 1)), primo: 0, ultimo: due ? 7 : 4 })
    if (due) i++
  } else if (s.nome === 'equilibratrice') segmenti.push({ tipo: 'banco', stazioni: [s], primo: 5, ultimo: 7 })
  else if (segmenti.at(-1)?.tipo === 'zona') segmenti.at(-1).stazioni.push(s)
  else segmenti.push({ tipo: 'zona', stazioni: [s] })
}
let totale = 0
for (const g of segmenti) {
  g.base = totale
  totale += g.tipo === 'banco' ? g.ultimo - g.primo + 1 : g.stazioni.reduce((a, s) => a + (N_PASSI[s.nome] || 2), 0)
}

// mini tutorial dei macchinari mai usati: uno per macchinario, la prima volta; il segno resta in memoria (officina-turbo-mini)
const NUOVI = (DOMANDA.get('nuovi') || '').split(',').filter(Boolean)
const MINI = 'officina-turbo-mini'
const miniFatti = () => { try { return JSON.parse(localStorage.getItem(MINI)) || [] } catch { return [] } }
let mini = null // { nome, ultimo, via }: il mini tutorial che si sta mostrando
function inizioPasso(nome, k) {
  const frasi = TESTI.capannone.mini?.[nome]
  if (senzaTutorial || !frasi?.[k] || !NUOVI.includes(nome) || miniFatti().includes(nome)) return false
  mini?.via()
  mini = { nome, ultimo: !frasi[k + 1], via: mostraMini(frasi[k]) }
  return true
}
function fineAiuto() {
  nascondiAiuto()
  if (!mini) return
  mini.via()
  if (mini.ultimo) { try { localStorage.setItem(MINI, JSON.stringify([...miniFatti(), mini.nome])) } catch { /* niente */ } }
  mini = null
}
const serie = [] // stelle delle ruote dell'ordine già finite
const amb = {} // ambienti caricati: banco { st }, zona { Z }
const carichi = {}
let S
let stanza = null
let attivo = null
let segnale = null
let nascondiAiuto = () => {}

const barra = (q) => { $('#velo .barra i').style.transform = `scaleX(${q})` }
function carica(tipo, avanza = () => {}) {
  carichi[tipo] ||= tipo === 'banco'
    ? S.caricaStile('C', avanza).then((st) => (amb.banco = { st, env: st.env, radice: st.fermi }))
    : S.caricaZona(avanza, false).then((Z) => (amb.zona = { Z, env: Z.env, radice: Z.fermi }))
  return carichi[tipo]
}
// libera la memoria di un ambiente che non serve più
function scarica(tipo) {
  const a = amb[tipo]
  if (!a) return
  const visti = new Set()
  const pulisci = (o) => o.traverse((x) => {
    if (x.geometry) x.geometry.dispose()
    for (const m of [].concat(x.material || [])) {
      if (visti.has(m)) continue
      visti.add(m)
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose()
      m.dispose()
    }
  })
  pulisci(a.radice)
  for (const p of Object.values(a.st?.pezzi || a.Z?.pezzi || {})) pulisci(p)
  a.env?.dispose?.()
  delete amb[tipo]
  delete carichi[tipo]
}

// ---------- ambienti: luce, riflessi, sfondo ----------
function impostaStanza(tipo) {
  stanza = new T.Group()
  S.scena.add(stanza)
  if (tipo === 'banco') {
    S.usaStile(amb.banco.st, stanza)
    S.lampada.castShadow = true
    S.r.toneMappingExposure = N.esposizione
    S.scena.background = new T.Color(0x2a2826)
  } else {
    S.scena.environment = amb.zona.env
    stanza.add(amb.zona.radice)
    S.lampada.intensity = 0
    S.lampada.castShadow = false
    S.r.toneMappingExposure = C.esposizione
    S.scena.background = new T.Color(0xb9b2a6)
  }
}
const dissolvi = (si) => new Promise((ok) => {
  $('#dissolvi').classList.toggle('si', si)
  setTimeout(ok, 380)
})

// ---------- risultato per il capannone: ogni macchinario della catena, uno dentro l'altro ----------
function risultato(n, serieFatta) {
  let r = null
  for (let i = STAZIONI.length - 1; i >= 0; i--) {
    r = { id: STAZIONI[i].id, nome: STAZIONI[i].nome, stelle: n, ...(r ? { seguito: r } : {}) }
    if (i === 0) {
      if (DOMANDA.get('modello')) r.modello = DOMANDA.get('modello')
      if (ORD) r.ord = ORD
      if (serieFatta) r.serie = serieFatta
    }
  }
  return r
}
function consegna(n, extra = {}) {
  if (RIPARTE && serie.length + 1 < ORDINE) { // un altro pezzo dell'ordine: la catena riparte dal primo macchinario
    serie.push(n)
    $('#fine').classList.remove('si')
    attivo = null
    eseguiSegmento(0, [], false).catch(errore)
    return
  }
  localStorage.setItem('officina-turbo-mano', JSON.stringify(risultato(n, RIPARTE ? [...serie, n] : extra.serie)))
  location.href = './'
}

// ---------- una dopo l'altra, senza ricaricare ----------
async function eseguiSegmento(i, votiPrima, primo) {
  const g = segmenti[i]
  if (!primo) await dissolvi(true)
  await carica(g.tipo, primo ? barra : () => {})
  segnale?.abort()
  segnale = new AbortController()
  if (stanza) S.scena.remove(stanza)
  impostaStanza(g.tipo)
  const SP = Object.create(S) // la scena del modulo è il gruppo della sua stanza; il resto è quello comune
  SP.scena = stanza
  const ultimo = i === segmenti.length - 1
  const ctx = {
    S: SP, amb: amb[g.tipo], base: g.base, ultimo, votiPrima, serie, segnale: segnale.signal, nascondiAiuto: fineAiuto, inizioPasso,
    prova: DOMANDA.has('prova'), consegna,
    opz: g.tipo === 'banco'
      ? { primo: g.primo, ultimo: g.ultimo, min: MIN, ordine: SOLO_BANCO ? ORDINE : 0 }
      : { stazioni: g.stazioni, min: MIN },
    avanti: (voti) => {
      attivo = null
      $('#fine').classList.remove('si')
      $('#misura').classList.remove('si')
      scarica2(i)
      eseguiSegmento(i + 1, [...votiPrima, ...voti], false).catch(errore)
    }
  }
  attivo = await (g.tipo === 'banco' ? creaBanco : creaLavoro)(ctx)
  if (primo) requestAnimationFrame(() => $('#velo').classList.add('via'))
  else await dissolvi(false)
  // l'altro ambiente, se serve dopo, si prepara in sottofondo
  const dopo = segmenti.slice(i + 1).find((x) => x.tipo !== g.tipo)
  if (dopo && !carichi[dopo.tipo]) setTimeout(() => carica(dopo.tipo), 1500)
}
// un ambiente che nessun tratto dopo userà più si scarica
function scarica2(i) {
  const g = segmenti[i]
  if (!RIPARTE && !segmenti.slice(i + 1).some((x) => x.tipo === g.tipo)) setTimeout(() => scarica(g.tipo), 600)
}

function errore(e) {
  $('#velo').classList.remove('via')
  $('#velo').innerHTML = `<p>${TESTI.errore3d}</p>`
  console.error(e)
}

try {
  S = creaScena($('#tela'), { vicino: 0.1, lontano: 120 })
  $('.passi div').innerHTML = '<i></i>'.repeat(totale)
  $('#video b').textContent = TESTI.videoFinto
  const tasto = $('#suoni')
  const mostraSuoni = () => tasto.classList.toggle('muto', !suoniAccesi())
  mostraSuoni()
  tasto.onclick = () => { sveglia(); cambiaSuoni(); mostraSuoni() }
  nascondiAiuto = mostraAiutoMano(TESTI.capannone.tutorial.manoDita)
  // freccia indietro: le ruote già finite di un ordine si salvano
  document.querySelector('a.tondo[href="./"]')?.addEventListener('click', () => {
    if (!serie.length) return
    const r = risultato(serie[0], [...serie])
    localStorage.setItem('officina-turbo-mano', JSON.stringify(r))
  })
  S.avvia((dt) => attivo?.ogni(dt))
  if (DOMANDA.has('prova')) Object.assign(window, { mano: { S, T, amb, segmenti, STAZIONI, memoria: () => ({ ...S.r.info.memory }), scarica } })
  await eseguiSegmento(0, [], true)
} catch (e) {
  errore(e)
}
