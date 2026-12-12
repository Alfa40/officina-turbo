// Obiettivi a gradini, sfide del giorno e della settimana, gemme. Numeri in dati.json (capannone.obiettivi, .sfide, .gemme),
// testi in lingue (capannone.bacheca). Lo stato sta in G: gemme, ob (gradini ritirati per obiettivo), sf (sfide in corso).
export function creaObiettivi({ C, G, livello, lavorano }) {
  const somma = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0)
  // quanto vale ogni cosa che si conta (i totali crescono solo; macchinari e operai si leggono dalle liste vere)
  const FONTI = {
    ruote: () => somma(G.tot.ruote),
    soldi: () => G.tot.soldi || 0,
    mano: () => G.tot.mano || 0,
    camion: () => G.tot.camion || 0,
    stelle5: () => G.tot.stelle?.[5] || 0,
    macchine: () => lavorano().length,
    operai: () => G.operai.length
  }
  const valore = (fonte) => FONTI[fonte]()
  const ob = () => C.obiettivi.map((o) => {
    const preso = Math.min(G.ob[o.id] || 0, o.passi.length)
    const finito = preso >= o.passi.length
    const passo = o.passi[Math.min(preso, o.passi.length - 1)]
    const v = valore(o.fonte)
    return { id: o.id, v, passo, preso, finito, premio: o.premi[Math.min(preso, o.premi.length - 1)], passi: o.passi.length, pronto: !finito && v >= passo }
  })
  // sfide: scadono e se ne fanno di nuove; numeri e premi crescono col livello della fabbrica
  const periodi = { g: C.sfide.giorno, s: C.sfide.settimana }
  function nuove(k) {
    const P = periodi[k]
    const l = Math.max(0, livello() - 1)
    const sc = (x, f) => Math.max(1, Math.round(x * (1 + f * l)))
    const pool = [...P.pool]
    const voci = []
    while (voci.length < P.quante && pool.length) {
      const q = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
      const meta = sc(q.meta, C.sfide.cresceMeta)
      const premio = { monete: sc(q.monete, C.sfide.crescePremio) }
      if (q.gemme) premio.gemme = q.gemme
      if (q.mat) premio.mat = Object.fromEntries(Object.entries(q.mat).map(([a, n]) => [a, sc(n, C.sfide.crescePremio)]))
      voci.push({ fonte: q.fonte, meta, base: valore(q.fonte), premio, preso: false })
    }
    return { fine: Date.now() + P.durata * 1000, voci }
  }
  // da chiamare ogni tanto: rinnova le sfide scadute; dice se è cambiato qualcosa
  function aggiorna() {
    let cambiato = false
    for (const k of ['g', 's']) {
      if (!G.sf[k] || Date.now() >= G.sf[k].fine) { G.sf[k] = nuove(k); cambiato = true }
    }
    return cambiato
  }
  const sfide = (k) => (G.sf[k]?.voci || []).map((s, i) => {
    const v = Math.max(0, Math.min(s.meta, valore(s.fonte) - s.base))
    return { i, fonte: s.fonte, meta: s.meta, v, premio: s.premio, preso: s.preso, pronto: !s.preso && v >= s.meta }
  })
  const resta = (k) => Math.max(0, Math.round(((G.sf[k]?.fine || 0) - Date.now()) / 1000))
  const pronti = () => ob().filter((o) => o.pronto).length + ['g', 's'].reduce((a, k) => a + sfide(k).filter((s) => s.pronto).length, 0)
  // i fogli della bacheca: prima quelli col premio pronto, poi i più vicini al traguardo
  function fogli(quanti) {
    return ob().filter((o) => !o.finito).sort((a, b) => (b.pronto - a.pronto) || (b.v / b.passo - a.v / a.passo)).slice(0, quanti)
  }
  function dai(premio) {
    G.soldi += premio.monete || 0
    G.gemme += premio.gemme || 0
    for (const [k, n] of Object.entries(premio.mat || {})) G.mat[k] = (G.mat[k] || 0) + n
  }
  // ritira un gradino (id obiettivo) o una sfida (k = 'g' o 's', i = posto); restituisce il premio o null
  function ritiraOb(id) {
    const o = ob().find((x) => x.id === id)
    if (!o?.pronto) return null
    G.ob[id] = o.preso + 1
    dai(o.premio)
    return o.premio
  }
  function ritiraSf(k, i) {
    const s = sfide(k)[i]
    if (!s?.pronto) return null
    G.sf[k].voci[i].preso = true
    dai(s.premio)
    return s.premio
  }
  // cambio gemme → monete (pacchetti in dati.json)
  function cambia(i) {
    const p = C.gemme.cambio[i]
    if (!p || G.gemme < p.gemme) return null
    G.gemme -= p.gemme
    G.soldi += p.monete
    return p
  }
  return { ob, sfide, aggiorna, resta, pronti, fogli, dai, ritiraOb, ritiraSf, cambia, valore }
}
