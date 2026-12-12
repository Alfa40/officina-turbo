// Blocco dei tocchi del browser (regola 04). Non togliere niente.
export function bloccaTocchiBrowser() {
  const ferma = (e) => e.preventDefault()
  const opz = { passive: false }

  // pizzico su iPhone
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, ferma, opz)
  // pizzico e scorrimento con più dita
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) e.preventDefault()
    else if (!e.target.closest('#pannello-dentro, #scheda .dentro, .lista')) e.preventDefault() // niente trascina-per-ricaricare
  }, opz)
  // doppio tocco: il secondo tocco entro 300 ms fuori dai tasti non deve zoomare
  // (sui tasti basta touch-action: manipulation, così i tocchi veloci restano validi)
  let ultimoTocco = 0
  document.addEventListener('touchend', (e) => {
    const ora = Date.now()
    if (ora - ultimoTocco < 300 && !e.target.closest('button, #bersaglio')) e.preventDefault()
    ultimoTocco = ora
  }, opz)
  for (const ev of ['dblclick', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(ev, ferma, opz)
  // zoom con ctrl + rotella sul PC
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault() }, opz)
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault()
  })
}
