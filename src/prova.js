// Partita di prova dell'officina (15/12/2026): il tutorial obbligatorio non parte, tranne con l'interruttore
// "Tutorial" acceso nella Prova (?tutorial). Vale per tutorial d'inizio, nastro, ordini, mini dei macchinari e manine.
// La partita vera (senza ?prova) non cambia.
export const senzaTutorial = (() => {
  try {
    const q = new URLSearchParams(location.search)
    if (q.has('prova')) sessionStorage.setItem('officina-tutorial', q.has('tutorial') ? '1' : '0')
    return sessionStorage.getItem('officina-prova') === '1' && sessionStorage.getItem('officina-tutorial') !== '1'
  } catch { return false }
})()
