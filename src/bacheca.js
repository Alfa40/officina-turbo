// La bacheca 3D sul muro nord: il telaio e il sughero sono nel modello del capannone (Blender); qui si appendono i fogli
// con i progressi veri (disegnati su una tela) e il cartellino rosso col numero dei premi da ritirare.
import * as T from 'three'

const L = 300 // larghezza della tela di un foglio
const A = 230 // altezza
export function creaBacheca({ scena, V, bacheca, quanti = 3, scala = 2 }) {
  const gruppo = new T.Group()
  // la bacheca è sul muro nord e guarda verso sud (verso chi gioca): i fogli stanno appena davanti al sughero
  gruppo.position.copy(V(bacheca[0], bacheca[1] - 0.04, bacheca[2]))
  gruppo.scale.setScalar(scala)
  scena.add(gruppo)
  const foglio = new T.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.9 })
  const puntina = new T.MeshStandardMaterial({ color: 0xd9534a, roughness: 0.35, metalness: 0.2 })
  const col = 3
  const larg = 0.62
  const alt = larg * (A / L)
  const fogli = []
  for (let i = 0; i < quanti; i++) {
    const tela = document.createElement('canvas')
    tela.width = L
    tela.height = A
    const tex = new T.CanvasTexture(tela)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 8
    const mat = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.9 })
    const f = new T.Mesh(new T.BoxGeometry(larg, alt, 0.012), [foglio, foglio, foglio, foglio, mat, foglio])
    const c = i % col
    const r = Math.floor(i / col)
    f.position.set((c - (Math.min(col, quanti - r * col) - 1) / 2) * 0.68, quanti <= 3 ? 0.05 : 0.33 - r * 0.68 * (alt / larg) - (r ? 0.04 : 0), 0.01)
    f.rotation.z = [-0.035, 0.03, -0.02, 0.025, -0.03, 0.02][i % 6]
    f.castShadow = true
    const p = new T.Mesh(new T.SphereGeometry(0.035, 16, 12), puntina)
    p.position.set(0, alt / 2 - 0.05, 0.02)
    f.add(p)
    gruppo.add(f)
    fogli.push({ f, tela, tex })
  }
  // cartellino rosso col numero dei premi
  const tn = document.createElement('canvas')
  tn.width = tn.height = 128
  const texN = new T.CanvasTexture(tn)
  texN.colorSpace = T.SRGBColorSpace
  const segno = new T.Group()
  const disco = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.06, 40), new T.MeshStandardMaterial({ color: 0xd9534a, roughness: 0.4 }))
  disco.rotation.x = Math.PI / 2
  const cifra = new T.Mesh(new T.CircleGeometry(0.2, 40), new T.MeshBasicMaterial({ map: texN }))
  cifra.position.z = 0.032
  segno.add(disco, cifra)
  segno.position.set(1.0, 0.64, 0.12)
  segno.visible = false
  gruppo.add(segno)

  // foglio di un ordine speciale: una ruota, "x3", le stelle chieste; se è accettato una barra con i pezzi fatti
  const STELLA = (g, x, y, r, piena) => {
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr)
    }
    g.closePath()
    g.fillStyle = piena ? '#e58a1f' : '#e4dccc'
    g.fill()
  }
  // sagome semplici del prodotto, una per tipo di ordine
  function disegnaProdotto(g, tipo) {
    const c = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(80, 78, r, 0, Math.PI * 2); g.fill() }
    const buchi = (col) => { g.fillStyle = col; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(80 + Math.cos(i * 1.2566) * 20, 78 + Math.sin(i * 1.2566) * 20, 6, 0, Math.PI * 2); g.fill() } }
    const raggi = (col) => { g.strokeStyle = col; g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(80 + Math.cos(i * 1.2566) * 10, 78 + Math.sin(i * 1.2566) * 10); g.lineTo(80 + Math.cos(i * 1.2566) * 44, 78 + Math.sin(i * 1.2566) * 44); g.stroke() } }
    const goccia = () => { g.fillStyle = '#e07a24'; g.beginPath(); g.arc(122, 122, 20, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff0d8'; g.beginPath(); g.arc(122, 125, 8, 0, Math.PI * 2); g.fill() }
    const ruota = () => { c(56, '#34343a'); c(34, '#c4c8cc'); c(9, '#34343a') }
    if (tipo === 'ruota' || tipo === 'montata') ruota()
    else if (tipo === 'ruotaVerniciata') { ruota(); goccia() }
    else if (tipo === 'cerchio') { c(56, '#a9aeb4'); buchi('#6b7178'); c(12, '#6b7178') }
    else if (tipo === 'verniciato') { c(56, '#e8a056'); buchi('#b86a28'); c(12, '#b86a28') }
    else if (tipo === 'lega') { c(56, '#e4e8ec'); raggi('#9aa1a8'); c(12, '#9aa1a8') }
    else if (tipo === 'gomma') { c(56, '#34343a'); c(26, '#232327') }
    else if (tipo === 'collaudata') { ruota(); g.strokeStyle = '#3f9b57'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(104, 118); g.lineTo(118, 132); g.lineTo(142, 104); g.stroke() }
    else if (tipo === 'disco' || tipo === 'discoVern') { c(56, tipo === 'disco' ? '#b9bfc6' : '#4a4e55'); c(24, '#6b7178'); c(8, '#e4e8ec') }
    else if (tipo === 'pastFinita') { g.fillStyle = '#4a4a50'; g.beginPath(); g.moveTo(28, 62); g.quadraticCurveTo(80, 28, 132, 62); g.lineTo(122, 112); g.quadraticCurveTo(80, 94, 38, 112); g.fill() }
    else if (tipo === 'pinza' || tipo === 'freno' || tipo === 'frenoOk') {
      if (tipo !== 'pinza') { c(56, '#b9bfc6'); c(22, '#6b7178') }
      g.strokeStyle = '#d9534a'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.arc(80, 78, 46, -1.1, 1.1); g.stroke()
      if (tipo === 'frenoOk') { g.strokeStyle = '#3f9b57'; g.lineWidth = 12; g.beginPath(); g.moveTo(104, 118); g.lineTo(118, 132); g.lineTo(142, 104); g.stroke() }
    }
    else { // imballata, completa, frenoImballato: una scatola con la ruota dentro
      g.fillStyle = '#cfa66a'; g.beginPath(); g.roundRect(26, 26, 108, 100, 12); g.fill()
      g.fillStyle = '#b8905a'; g.beginPath(); g.roundRect(26, 26, 108, 30, 12); g.fill()
      g.fillStyle = '#e8c880'; g.fillRect(68, 26, 24, 56)
      g.fillStyle = '#3a3a40'; g.beginPath(); g.arc(80, 94, 26, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c4c8cc'; g.beginPath(); g.arc(80, 94, 14, 0, Math.PI * 2); g.fill()
      if (tipo === 'completa') goccia()
    }
  }
  function disegnaFoglio({ tela, tex }, d) {
    const g = tela.getContext('2d')
    g.fillStyle = d.accettato ? '#fff3dc' : '#fbf9f5'
    g.fillRect(0, 0, L, A)
    // prodotto che chiede l'ordine
    disegnaProdotto(g, d.tipo || 'ruota')
    // un puntino per ogni lavoro della strada
    const lavori = d.lavori || 2
    for (let i = 0; i < lavori; i++) { g.fillStyle = '#8f979e'; g.beginPath(); g.arc(160 + i * 17, 130, 6, 0, Math.PI * 2); g.fill() }
    // quantità
    g.fillStyle = '#2a2826'
    g.font = '900 78px Inter, system-ui, sans-serif'
    g.textBaseline = 'middle'
    g.fillText(`x${d.n}`, 154, 80)
    // stelle chieste
    for (let i = 0; i < 5; i++) STELLA(g, 40 + i * 54, 176, 22, i < d.stelle)
    // pezzi fatti, se accettato
    if (d.accettato) {
      g.fillStyle = '#e4dccc'
      g.beginPath(); g.roundRect(16, 208, L - 32, 14, 7); g.fill()
      g.fillStyle = '#4caf6a'
      g.beginPath(); g.roundRect(16, 208, Math.max(14, (L - 32) * (d.fatti / d.n)), 14, 7); g.fill()
    }
    tex.needsUpdate = true
  }
  let firma = ''
  // d: elenco degli ordini speciali, n: premi da ritirare
  function aggiorna(d, n) {
    const f = JSON.stringify([d.map((x) => [x.id, x.n, x.fatti, x.stelle, x.accettato, x.tipo, x.lavori]), n])
    if (f === firma) return
    firma = f
    fogli.forEach((s, i) => { s.f.visible = !!d[i]; if (d[i]) disegnaFoglio(s, d[i]) })
    segno.visible = n > 0
    if (n > 0) {
      const g = tn.getContext('2d')
      g.fillStyle = '#c8372d'
      g.fillRect(0, 0, 128, 128)
      g.fillStyle = '#fff'
      g.font = '900 84px Inter, system-ui, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(n), 64, 70)
      texN.needsUpdate = true
    }
  }
  // il tocco: la bacheca si schiaccia un attimo
  let colpo = 0
  const tocca = () => { colpo = 1 }
  const pulsa = () => { colpo = 1 }
  function anima(dt, tempo) {
    colpo = Math.max(0, colpo - dt * 5)
    gruppo.scale.setScalar(scala * (1 - 0.03 * Math.sin(colpo * Math.PI)))
    if (segno.visible) {
      segno.scale.setScalar(1 + Math.max(0, Math.sin(tempo * 5)) * 0.14)
      segno.rotation.z = Math.sin(tempo * 2) * 0.08
    }
  }
  return { gruppo, aggiorna, anima, tocca, pulsa, ridisegna: () => { firma = '' } }
}
