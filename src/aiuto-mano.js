// Nel lavoro a mano, durante il tutorial del capannone, una striscia in alto spiega i comandi: sparisce al primo passo fatto.
// Mini tutorial di un macchinario nuovo: una frase per passo, sempre mostrata (anche a tutorial dell'inizio finito)
export function mostraMini(testo) {
  const el = document.getElementById('tutorial')
  if (!el) return () => {}
  el.querySelector('b').style.display = 'none'
  el.querySelector('span').textContent = testo
  el.classList.add('si')
  return () => el.classList.remove('si')
}
export function mostraAiutoMano(testo) {
  const el = document.getElementById('tutorial')
  if (!el) return () => {}
  try {
    const st = JSON.parse(localStorage.getItem('officina-turbo-fabbrica'))
    if (!st || st.tutFatto || (st.tut ?? 99) >= 11) return () => {}
  } catch { return () => {} }
  el.querySelector('b').style.display = 'none'
  el.querySelector('span').textContent = testo
  el.classList.add('si')
  return () => el.classList.remove('si')
}
