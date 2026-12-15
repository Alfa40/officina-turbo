// Salvataggio sul telefono (memoria del browser). Una sola partita.
const CHIAVE = 'officina-turbo-fabbrica'
export function leggi() {
  try { return JSON.parse(localStorage.getItem(CHIAVE)) } catch { return null }
}
let fermo = false // dopo "cancella progresso" non si salva più, se no la partita tornerebbe da sola
export function azzera() {
  fermo = true
  try { localStorage.removeItem(CHIAVE) } catch { /* niente da cancellare */ }
}
export function scrivi(stato) {
  if (fermo) return
  try { localStorage.setItem(CHIAVE, JSON.stringify(stato)) } catch { /* memoria piena o non disponibile: si gioca senza salvare */ }
}
// Ripartire da zero: ?azzera tiene una copia del salvataggio e lo cancella; ?ripristina rimette la copia.
const RISERVA = `${CHIAVE}-prima`
// azzeraVersione (dati.json): se è un numero nuovo per questo telefono, si riparte da zero una volta sola (serve per l'app sulla home, senza indirizzo)
export function azzeraORipristina(azzeraVersione) {
  const q = new URLSearchParams(location.search)
  const VISTA = `${CHIAVE}-azzerata`
  let vecchio = false // true se c'era un salvataggio e per la versione nuova si riparte da zero
  try {
    if (azzeraVersione && localStorage.getItem(VISTA) !== String(azzeraVersione)) {
      localStorage.setItem(VISTA, String(azzeraVersione))
      q.set('azzera', '')
      vecchio = !!localStorage.getItem(CHIAVE)
    }
    if (q.has('azzera')) {
      const v = localStorage.getItem(CHIAVE)
      if (v) localStorage.setItem(RISERVA, v)
      localStorage.removeItem(CHIAVE)
      localStorage.removeItem('officina-turbo-mano')
      localStorage.removeItem('officina-turbo-mini')
    } else if (q.has('ripristina')) {
      const v = localStorage.getItem(RISERVA)
      if (v) localStorage.setItem(CHIAVE, v)
    } else return false
    // via solo azzera/ripristina: gli altri (es. ?livello=25 per provare) restano per il resto del gioco
    q.delete('azzera')
    q.delete('ripristina')
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''))
  } catch { /* memoria non disponibile */ }
  return vecchio
}
