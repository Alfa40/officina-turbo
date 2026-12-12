// Tutorial obbligatorio dell'inizio: un passo alla volta, una frase corta in alto, la manina (o un contorno sul tasto) sul punto
// giusto e tocchi bloccati su tutto il resto. I passi si controllano da soli sullo stato del gioco ("fatto quando...").
// Frasi in lingue/*.json (capannone.tutorial.*), premio in dati.json (capannone.tutorial.premio).
export function creaTutorial({ G, C, TX, lavorano, avviso, suona, salva, conti, livello }) {
  const IMPOSTAZIONI = ['azzera', 'annulla', 'suoni', 'vibra', 'tutorial'] // tasti della finestra impostazioni: mai bloccati
  const flag = () => G.tutFlag
  const servono = (n) => () => { if (G.soldi < n) { G.soldi = n; conti() } } // il tutorial non si blocca mai per le monete
  // tocco: cosa si può toccare nella scena; az: azioni delle finestre; mira: dove punta la manina / il contorno
  const PASSI = [
    { id: 'vista', fatto: () => flag().vista, mira: { mondo: 'vista' }, tocco: [], az: [] },
    { id: 'compra', fatto: () => lavorano().length > 0, mira: { mondo: 'ufficio', dom: ['[data-az=compra]', '[data-az=tecnica][data-v=smontagomme]'] }, tocco: ['ufficio'], az: ['tecnica', 'indietro', 'compra'], entra: servono(C.macchine.smontagomme.prezzo) },
    { id: 'posa', fatto: () => lavorano().length > 0 && !G.su, mira: { dom: ['#conferma'] }, tocco: [], az: [] },
    { id: 'sposta', fatto: () => flag().sposta, mira: { mondo: 'macchina' }, tocco: [], az: [], tieni: true },
    { id: 'operaio', fatto: () => !!lavorano()[0]?.operaio, mira: { mondo: 'macchina', dom: ['[data-az=assumi]'] }, tocco: ['macchina'], az: ['assumi'], scheda: 'migliora', entra: servono(C.operaio.prezzo) },
    { id: 'ordina', fatto: () => flag().ordine, mira: { mondo: 'magazzino', dom: ['[data-az=ordina]'] }, tocco: ['magazzino'], az: ['ordina'], entra: servono(C.materiali.cerchio.prezzo * C.ordina * 2) },
    { id: 'vendi', fatto: () => G.venduto >= 1, mira: {}, tocco: [], az: [] },
    { id: 'migliora', fatto: () => flag().migliora, mira: { mondo: 'macchina', dom: ['[data-az=migliora]', '[data-scheda=migliora]'] }, tocco: ['macchina'], az: ['migliora'], scheda: 'migliora', entra: servono(C.operaio.migliora * 2) },
    { id: 'mano', fatto: () => (G.tot.mano || 0) >= 1, mira: { mondo: 'macchina', dom: ['[data-az=entra]', '[data-scheda=opzioni]'] }, tocco: ['macchina'], az: ['entra'], scheda: 'opzioni' },
    { id: 'consegne', fatto: () => flag().consegne, mira: { mondo: 'spiazzo' }, tocco: ['consegne'], az: [] },
    { id: 'bacheca', fatto: () => flag().bacheca, mira: { mondo: 'bacheca' }, tocco: ['bacheca'], az: [] }
  ]
  // mini tutorial del nastro: parte da solo quando il nastro si sblocca (e ci sono due macchinari), dopo il tutorial dell'inizio
  const NASTRO = [
    { id: 'nastro0', fatto: () => flag().nastroAperto, mira: { mondo: 'macchina', dom: ['[data-az=disegna]', '[data-scheda=opzioni]'] }, tocco: ['macchina'], az: ['disegna'], scheda: 'opzioni' },
    { id: 'nastro1', fatto: () => flag().nastroDisegnato, mira: {}, tocco: [], az: [], tieni: true, entra: servono(C.nastro.pezzo * 12) },
    { id: 'nastro2', fatto: () => flag().nastroDisegnato && !G.nastroModo, mira: { dom: ['#fine-nastro'] }, tocco: [], az: [], tieni: true }
  ]
  const N = PASSI.length
  let entrato = ''
  const attivo = () => G.tut < N
  const nastroAttivo = () => !attivo() && G.tutFatto && !G.tutNFatto && livello() >= C.nastro.livello && (G.tutN > 0 || lavorano().length >= 2)
  const lista = () => (attivo() ? PASSI : NASTRO)
  const indice = () => (attivo() ? G.tut : G.tutN)
  const passo = () => (attivo() || nastroAttivo() ? lista()[indice()] : null)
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
    el.querySelector('b').textContent = `${indice() + 1}/${lista().length}`
    el.querySelector('span').textContent = TX.tutorial[p.id]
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
  function aggiorna() {
    if (!attivo()) return aggiornaNastro()
    let cambiato = false
    while (attivo() && PASSI[G.tut].fatto()) { G.tut++; cambiato = true }
    if (!attivo()) return finisci()
    if (cambiato || entrato !== `p${G.tut}`) {
      entrato = `p${G.tut}`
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
    passo,
    aggiorna,
    mostra,
    segna(k) { if (attivo() || nastroAttivo()) { flag()[k] = true; aggiorna() } },
    scheda: () => passo()?.scheda,
    // si può toccare questa cosa della scena?
    puoTocco(d) { const p = passo(); return !p || p.tocco.includes(chiaveTocco(d)) },
    puoTieni() { const p = passo(); return !p || !!p.tieni },
    puoAz(az) { const p = passo(); return !p || p.az.includes(az) || IMPOSTAZIONI.includes(az) }, // i tasti delle impostazioni (anche Cancella progresso) valgono sempre
    chiaveTocco
  }
}
