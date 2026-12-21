// Finestra unica del gioco: parte a mezza altezza, si allarga a tutta pagina. Ha delle schede: se ne vede una alla volta.
// Chi la usa passa { chiave, titolo, schede: [{ id, nome, html(), vivo? }], az: { nomeAzione(valore) }, scheda }.
// Se la finestra è già aperta con la stessa chiave resta com'è (scheda, scorrimento, mezza/tutta): si aggiorna solo il contenuto.
const $ = (s) => document.querySelector(s)
const ICONA_ALLARGA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10V5h5M19 10V5h-5M5 14v5h5M19 14v5h-5"/></svg>'
const ICONA_RIDUCI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5v5H5M14 5v5h5M10 19v-5H5M14 19v-5h5"/></svg>'

export function creaFinestra({ sveglia, suona, testi, puo, dopo }) {
  let def = null
  let corrente = null
  let tutta = false
  let giro = 0
  const dentro = () => $('#scheda .dentro')

  // numero rosso sulle schede che hanno qualcosa da ritirare (s.segno)
  let segni = ''
  const conSegni = () => def.schede.map((s) => s.segno?.() || 0).join()
  function disegnaSchede() {
    segni = conSegni()
    const barra = $('#scheda .schede')
    barra.innerHTML = def.schede.length > 1 ? def.schede.map((s) => `<button class="${s.id === corrente ? 'su' : ''}" data-scheda="${s.id}">${s.nome}${s.segno?.() ? `<i>${s.segno()}</i>` : ''}</button>`).join('') : ''
    barra.style.display = def.schede.length > 1 ? '' : 'none'
  }
  function disegnaContenuto(tieni) {
    const s = def.schede.find((x) => x.id === corrente) || def.schede[0]
    const d = dentro()
    const su = tieni ? d.scrollTop : 0
    d.innerHTML = s.html()
    d.scrollTop = su
  }
  function mostra() {
    $('#scheda h2').textContent = def.titolo
    $('#scheda').classList.toggle('tutta', tutta)
    $('#scheda .allarga').innerHTML = tutta ? ICONA_RIDUCI : ICONA_ALLARGA
    $('#scheda .allarga').setAttribute('aria-label', tutta ? testi.riduci : testi.allarga)
  }
  function apri(nuova) {
    const stessa = def && nuova.chiave && def.chiave === nuova.chiave && $('#scheda').classList.contains('si')
    def = nuova
    if (!stessa) { corrente = nuova.scheda || nuova.schede[0].id; tutta = false } else if (nuova.scheda) corrente = nuova.scheda
    mostra()
    disegnaSchede()
    disegnaContenuto(stessa)
    $('#scheda').classList.add('si')
    $('#velo-scheda').classList.add('si')
    clearInterval(giro)
    giro = setInterval(() => { // le schede "vive" si aggiornano da sole (tempi, stato)
      if (def && conSegni() !== segni) disegnaSchede()
      const s = def?.schede.find((x) => x.id === corrente)
      if (s?.vivo && $('#scheda').classList.contains('si')) disegnaContenuto(true)
    }, 1000)
  }
  function chiudi() {
    $('#scheda').classList.remove('si', 'tutta')
    $('#velo-scheda').classList.remove('si')
    clearInterval(giro)
    const fine = def?.allaChiusura
    def = null
    tutta = false
    fine?.()
  }
  const aperta = () => !!def
  $('#scheda').addEventListener('click', (e) => {
    if (e.target.closest('.chiudi')) return chiudi()
    if (e.target.closest('.allarga')) { sveglia(); suona.tac(); tutta = !tutta; mostra(); return }
    const t = e.target.closest('[data-scheda]')
    if (t && def) { sveglia(); suona.tac(); corrente = t.dataset.scheda; disegnaSchede(); disegnaContenuto(false); dopo?.(); return }
    const b = e.target.closest('[data-az]')
    if (b && def?.az[b.dataset.az]) {
      if (puo && !puo(b.dataset.az, b.dataset.v)) return // il tutorial lascia toccare solo il tasto del passo
      sveglia(); suona.tac(); def.az[b.dataset.az](b.dataset.v); dopo?.() }
  })
  $('#velo-scheda').addEventListener('pointerdown', chiudi)
  return { apri, chiudi, aperta }
}
