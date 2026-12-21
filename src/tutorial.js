// Tutorial obbligatorio dell'inizio: un passo alla volta, una frase corta in alto, la manina (o un contorno sul tasto) sul punto
// giusto e tocchi bloccati su tutto il resto. I passi si controllano da soli sullo stato del gioco ("fatto quando...").
// Frasi in lingue/*.json (capannone.tutorial.*), premio in dati.json (capannone.tutorial.premio).
import { senzaTutorial } from './prova.js'
export function creaTutorial({ G, C, TX, lavorano, avviso, suona, salva, conti, livello }) {
  const IMPOSTAZIONI = ['azzera', 'annulla', 'suoni', 'vibra', 'tutorial'] // tasti della finestra impostazioni: mai bloccati
  const flag = () => G.tutFlag
  const servono = (n) => () => { if (G.soldi < n) { G.soldi = n; conti() } } // il tutorial non si blocca mai per le monete
  // tocco: cosa si può toccare nella scena; az: azioni delle finestre; mira: dove punta la manina / il contorno
  const PASSI = [
    { id: 'vista', fatto: () => flag().vista, mira: { mondo: 'vista' }, tocco: [], az: [] },
    { id: 'compra', fatto: () => lavorano().length > 0, mira: { mondo: 'ufficio', dom: ['[data-az=compra]', '[data-az=tecnica][data-v=smontagomme]'] }, tocco: ['ufficio'], az: ['tecnica', 'indietro', 'compra'], entra: servono(C.macchine.smontagomme.prezzo) },
    { id: 'posa', fatto: () => lavorano().length > 0 && !G.su, mira: { dom: ['#conferma'] }, tocco: [], az: [] },
    { id: 'sposta', fatto: () => flag().sposta, mira: { mondo: 'macchina', dom: ['#conferma'] }, tocco: [], az: [], tieni: true }, // sollevato il macchinario, si illumina Conferma
    { id: 'operaio', fatto: () => !!lavorano()[0]?.operaio, mira: { mondo: 'macchina', dom: ['[data-az=assumi]'] }, tocco: ['macchina'], az: ['assumi'], scheda: 'migliora', entra: servono(C.operaio.prezzo) },
    { id: 'ordina', fatto: () => flag().ordine, mira: { mondo: 'magazzino', dom: ['[data-az=ordina]'] }, tocco: ['magazzino'], az: ['ordina'], entra: servono(C.materiali.cerchio.prezzo * C.ordina * 2) },
    { id: 'migliora', fatto: () => flag().migliora, mira: { mondo: 'macchina', dom: ['[data-az=migliora]', '[data-scheda=migliora]'] }, tocco: ['macchina'], az: ['migliora'], scheda: 'migliora', entra: servono(C.operaio.migliora * 2) },
    { id: 'consegne', fatto: () => flag().consegne, mira: { mondo: 'spiazzo' }, tocco: ['consegne'], az: [] },
    { id: 'bacheca', fatto: () => flag().bacheca, mira: { mondo: 'bacheca' }, tocco: ['bacheca'], az: [] }
  ]
  // mini tutorial del nastro: parte da solo quando il nastro si sblocca (e ci sono due macchinari), dopo il tutorial dell'inizio
  const NASTRO = [
    { id: 'nastro0', fatto: () => flag().nastroAperto, mira: { mondo: 'macchina', dom: ['[data-az=disegna]', '[data-scheda=opzioni]'] }, tocco: ['macchina'], az: ['disegna'], scheda: 'opzioni' },
    { id: 'nastro1', fatto: () => flag().nastroDisegnato, mira: {}, tocco: [], az: [], tieni: true, entra: servono(C.nastro.pezzo * 12) },
    { id: 'nastro2', fatto: () => flag().nastroDisegnato && !G.nastroModo, mira: { dom: ['#fine-nastro'] }, tocco: [], az: [], tieni: true }
  ]
  // mini tutorial degli ordini: parte da solo quando compare il primo ordine (livello degli ordini) e ci sono smontagomme ed equilibratrice
  const ORDINI = [
    { id: 'ordini0', fatto: () => flag().ordiniBacheca, mira: { mondo: 'bacheca' }, tocco: ['bacheca'], az: [] },
    { id: 'ordini1', fatto: () => flag().ordineAccettato, mira: { mondo: 'bacheca', dom: ['[data-az=accetta]'] }, tocco: ['bacheca'], az: ['accetta'] }
  ]
  const N = PASSI.length
  let entrato = ''
  const attivo = () => G.tut < N
  const haLaStrada = () => ['smontagomme', 'equilibratrice'].every((nome) => lavorano().some((m) => m.nome === nome))
  const ordiniAttivo = () => !attivo() && G.tutFatto && !G.tutOFatto && livello() >= C.speciali.livello && !(G.tutN > 0 && !G.tutNFatto) && (G.tutO > 0 || (G.speciali.some((o) => !o.accettato) && haLaStrada()))
  const nastroAttivo = () => !attivo() && !ordiniAttivo() && G.tutFatto && !G.tutNFatto && livello() >= C.nastro.livello && (G.tutN > 0 || lavorano().length >= 2)
  const lista = () => (attivo() ? PASSI : ordiniAttivo() ? ORDINI : NASTRO)
  const indice = () => (attivo() ? G.tut : ordiniAttivo() ? G.tutO : G.tutN)
  const bloccante = () => (attivo() || ordiniAttivo() || nastroAttivo() ? lista()[indice()] : null)
  // suggerimenti che non bloccano: una manina per ogni novità sbloccata (macchinario, materiale, ruota), una alla volta, in ordine
  const SUG = () => C.suggerimenti || []
  const ruotaMacchina = () => lavorano().find((m) => m.nome === 'smontagomme')
  const sugFatta = (s) => G.sug.includes(s.id) || (s.tipo === 'macchina' && lavorano().some((m) => m.nome === s.cosa)) || (s.tipo === 'ruota' && ruotaMacchina()?.modello === s.cosa)
  const sugOk = (s) => livello() >= s.livello && !sugFatta(s) && (s.tipo !== 'ruota' || !!ruotaMacchina())
  const sugCorrente = () => (!senzaTutorial && G.sug && G.tutFatto && !bloccante() ? SUG().find(sugOk) || null : null)
  function passoSug() {
    const s = sugCorrente()
    if (!s) return null
    const testo = TX.suggerimento?.[s.id] || ''
    if (s.tipo === 'macchina') return { id: s.id, sug: true, testo, mira: { mondo: 'ufficio', dom: [`[data-az=tecnica][data-v=${s.cosa}]`] } }
    if (s.tipo === 'ruota') return { id: s.id, sug: true, testo, scheda: 'opzioni', mira: { mondo: 'smontagomme', dom: [`[data-az=modello][data-v=${s.cosa}]`, '[data-scheda=opzioni]'] } }
    return { id: s.id, sug: true, testo, mira: { mondo: 'magazzino', dom: [] } }
  }
  const passo = () => bloccante() || passoSug()
  // il tipo di tocco sulla scena: l'ufficio, il magazzino o un macchinario di lavoro
  const chiaveTocco = (d) => (d.tipo === 'macchina' ? (d.m.nome === 'ufficio' ? 'ufficio' : d.m.nome === 'magazzino' ? 'magazzino' : 'macchina') : d.tipo)
  function finisci() {
    G.tut = N
    G.guida = 3
    if (!G.tutFatto) { // il premio si prende una volta sola, anche se il tutorial si rifà
      for (const [k, n] of Object.entries(C.tutorial.premio)) G.mat[k] = (G.mat[k] || 0) + n
      avviso(TX.tutorial.fine)
    }
    G.tutFatto = true
    suona.bene()
    mostra()
    conti()
    salva()
  }
  function mostra() {
    const p = passo()
    const el = document.getElementById('tutorial')
    document.body.classList.toggle('tut', !!p)
    if (!p || !el) { if (el) el.classList.remove('si'); evidenzia(null); return }
    el.querySelector('b').textContent = p.sug ? '!' : `${indice() + 1}/${lista().length}`
    el.querySelector('span').textContent = p.sug ? p.testo : TX.tutorial[p.id]
    el.onclick = p.sug ? () => { if (!G.sug.includes(p.id)) G.sug.push(p.id); salva(); aggiorna() } : null // un tocco sulla striscia chiude il suggerimento
    el.classList.add('si')
  }
  // contorno sul tasto da toccare (il primo che esiste fra quelli del passo)
  function evidenzia(sels) {
    for (const e of document.querySelectorAll('.tut-qui')) e.classList.remove('tut-qui')
    if (!sels) return
    for (const s of sels) { const e = document.querySelector(s); if (e && e.offsetParent !== null) { e.classList.add('tut-qui'); return } }
  }
  // chiamato ogni mezzo secondo: passa ai passi già fatti (anche più di uno) e aggiorna scritta e contorno
  function aggiornaNastro() {
    if (!nastroAttivo()) return
    let cambiato = false
    while (G.tutN < NASTRO.length && NASTRO[G.tutN].fatto()) { G.tutN++; cambiato = true }
    if (G.tutN >= NASTRO.length) { G.tutNFatto = true; suona.bene(); mostra(); evidenzia(null); salva(); return }
    if (cambiato || entrato !== `n${G.tutN}`) { entrato = `n${G.tutN}`; suona.tac(); mostra(); salva() }
    passo().entra?.()
    evidenzia(passo().mira.dom)
  }
  function aggiornaOrdini() {
    let cambiato = false
    while (G.tutO < ORDINI.length && ORDINI[G.tutO].fatto()) { G.tutO++; cambiato = true }
    if (G.tutO >= ORDINI.length) { G.tutOFatto = true; suona.bene(); mostra(); evidenzia(null); salva(); return }
    if (cambiato || entrato !== `o${G.tutO}`) { entrato = `o${G.tutO}`; suona.tac(); mostra(); salva() }
    evidenzia(passo().mira.dom)
  }
  function aggiornaSug() {
    if (!G.sug) G.sug = G.tutFatto ? SUG().filter((s) => livello() >= s.livello).map((s) => s.id) : [] // vecchi salvataggi: niente suggerimenti per quello già sbloccato
    const p = passoSug()
    if (!p) { if (entrato) { entrato = ''; mostra() } return }
    if (entrato !== `s${p.id}`) { entrato = `s${p.id}`; suona.tac(); mostra() }
    evidenzia(p.mira.dom)
  }
  function segnaSug(k) {
    if (!G.sug) return
    const cor = sugCorrente()
    let cambiato = false
    for (const s of SUG()) {
      const si = (s.tipo === 'macchina' && k === `tecnica:${s.cosa}`) || (s.tipo === 'ruota' && k === `modello:${s.cosa}`) || (s.tipo === 'materiale' && k === 'magazzino' && s === cor)
      if (si && !G.sug.includes(s.id)) { G.sug.push(s.id); cambiato = true }
    }
    if (cambiato) { salva(); aggiorna() }
  }
  function aggiorna() {
    if (!attivo()) return ordiniAttivo() ? aggiornaOrdini() : nastroAttivo() ? aggiornaNastro() : aggiornaSug()
    let cambiato = false
    while (attivo() && PASSI[G.tut].fatto()) { G.tut++; cambiato = true }
    if (!attivo()) return finisci()
    if (cambiato || entrato !== `p${G.tut}`) {
      entrato = `p${G.tut}`
      if (cambiato) document.querySelector('#scheda .chiudi')?.click() // la finestra del passo fatto si chiude: il contorno del passo nuovo non finisce su un'altra finestra
      PASSI[G.tut].entra?.()
      suona.tac()
      mostra()
      salva()
    }
    passo().entra?.() // le monete servono sempre: il tasto del passo non resta mai bloccato
    evidenzia(passo().mira.dom)
  }
  function riavvia() {
    G.tut = 0
    G.tutFlag = {}
    G.tutN = 0
    G.tutNFatto = false
    G.tutO = 0
    G.tutOFatto = false
    G.sug = []
    G.rifaiMini = true // i mini tutorial dei macchinari si rifanno anche per quelli già usati
    try { localStorage.removeItem('officina-turbo-mini') } catch { /* niente */ }
    entrato = ''
    aggiorna()
  }
  return {
    riavvia,
    N,
    attivo,
    nastroAttivo,
    ordiniAttivo,
    passo,
    aggiorna,
    mostra,
    segna(k) { if (attivo() || ordiniAttivo() || nastroAttivo()) { flag()[k] = true; aggiorna() } segnaSug(k) },
    scheda: (m) => bloccante()?.scheda || (passoSug()?.scheda && m?.nome === 'smontagomme' ? passoSug().scheda : undefined),
    // si può toccare questa cosa della scena?
    puoTocco(d) { const p = bloccante(); return !p || p.tocco.includes(chiaveTocco(d)) },
    puoTieni() { const p = bloccante(); return !p || !!p.tieni },
    puoAz(az) { const p = bloccante(); return !p || p.az.includes(az) || IMPOSTAZIONI.includes(az) }, // i tasti delle impostazioni (anche Cancella progresso) valgono sempre
    chiaveTocco
  }
}
