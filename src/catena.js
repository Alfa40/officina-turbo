// Catena del reparto ruote: cosa entra ed esce da ogni macchinario, chi viene dopo, quanto vale un pezzo.
// Tutti i numeri stanno in dati.json (capannone.macchine, valori, stelle, livelli...).
// Un pezzo è { stadio, tipo: 'acciaio' | 'lega', inCasa, stelle, modello } (modello: città, fuoristrada... dalla smontagomme).

export function creaCatena(C) {
  const M = C.macchine
  const posto = (nome) => C.ordine.indexOf(nome)
  // il macchinario prende questo pezzo dal suo tavolino d'entrata?
  const accetta = (nome, stadio) => (M[nome].entra || []).includes(stadio)
  // ha bisogno del tavolino d'entrata? (la pressa, il forno e la fabbrica gomme partono dai materiali)
  const conEntrata = (nome) => (M[nome].entra || []).length > 0
  // pezzo che esce, a partire da quello che entra (o dal materiale)
  function lavora(nome, dentro, altri = []) {
    const k = M[nome]
    // i pezzi "migliorati" (disco verniciato, pastiglia smussata, ruota collaudata...) alzano il valore di ciò che si fa con loro
    const plus = [dentro, ...altri].reduce((a, x) => a + (x ? (x.plus || 0) + (C.pregiati?.[x.stadio] || 0) : 0), 0) || undefined
    // la ruota fatta da un cerchio non saldato (grezzo della pressa o cerchio comprato) vale un po' meno: segno "grezzo"
    if (dentro) return { plus, stadio: k.esce, tipo: dentro.tipo, inCasa: dentro.inCasa, stelle: Math.min(dentro.stelle, ...altri.map((x) => x.stelle)), modello: dentro.modello, grezzo: dentro.grezzo || (nome === 'smontagomme' && dentro.stadio === 'grezzo') || undefined }
    // dal materiale: la smontagomme usa un cerchio comprato, gli altri fanno tutto in casa
    return { stadio: k.esce, tipo: ['colato', 'lega'].includes(k.esce) ? 'lega' : 'acciaio', inCasa: k.esce !== 'montata' && nome !== 'verniciatura', stelle: 5, grezzo: nome === 'smontagomme' || undefined }
  }
  // tra i macchinari che accettano il pezzo, il primo nell'ordine della catena dopo quello di partenza
  function prossimo(da, stadio, macchine) {
    const qui = da ? posto(da.nome) : -1
    const buone = macchine.filter((x) => x !== da && accetta(x.nome, stadio) && posto(x.nome) > qui)
    if (!buone.length) return []
    const primo = Math.min(...buone.map((x) => posto(x.nome)))
    return buone.filter((x) => posto(x.nome) === primo)
  }
  const RUOTA = ['montata', 'equilibrata', 'collaudata', 'imballata'] // stadi in cui il pezzo è già una ruota
  const eRuota = (p) => RUOTA.includes(p.stadio)
  // il modello di ruota che la smontagomme fa: quello scelto, se è sbloccato e va bene col cerchio; se no città
  const modelloPer = (scelto, cerchio, livello) => {
    const r = C.ruote[scelto]
    return r && livello >= r.livello && (!r.cerchio || r.cerchio === cerchio.tipo) ? scelto : 'citta'
  }
  const valore = (p) => {
    const base = C.valori[p.stadio] || 0
    const lega = p.tipo === 'lega' && !['colato', 'lega'].includes(p.stadio) ? C.lega : 1
    const casa = p.inCasa && eRuota(p) ? C.inCasa : 1
    const modello = eRuota(p) ? C.ruote[p.modello]?.valore ?? 1 : 1
    const grezzo = p.grezzo && eRuota(p) ? C.grezzoValore : 1
    return Math.round(base * lega * casa * modello * grezzo * (1 + (p.plus || 0)) * (C.stelle[p.stelle] ?? 1))
  }
  // livello della fabbrica dai punti (ogni pezzo venduto dà punti)
  function livello(punti) {
    let l = 1
    while (l < C.livelli.length && punti >= C.livelli[l]) l++
    const da = C.livelli[l - 1]
    const a = C.livelli[l] ?? null
    return { l, da, a, q: a == null ? 1 : (punti - da) / (a - da) }
  }
  return { posto, accetta, conEntrata, lavora, prossimo, valore, livello, eRuota, modelloPer }
}
