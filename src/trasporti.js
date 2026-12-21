// Trasporto tra capannoni (regole-reparti.md, punto 6): in ogni passaggio di 3 m tra due capannoni si compra prima un carrello (muletto che fa avanti e
// indietro) e poi il tunnel a nastri. Effetto vero: chi passa di lì cammina piu' in fretta (dati.json → capannone.trasporto, velocita).
// I pezzi 3D sono fatti nel codice con forme semplici (colori pieni e opachi).
import * as T from 'three'

const mat = (hex, rug = 0.6, met = 0) => new T.MeshStandardMaterial({ color: hex, roughness: rug, metalness: met })
const M = { giallo: mat(0xe0b43a), scuro: mat(0x2b2f33, 0.7), grigio: mat(0x8a949b, 0.4, 0.6), legno: mat(0xc9a77a, 0.8), cartone: mat(0xcfa66a, 0.8), nastro: mat(0x3a3f44, 0.8), azzurro: mat(0x6f8fa3, 0.5, 0.3) }
const box = (l, h, p, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(l, h, p), m); o.position.set(x, y, z); return o }
const cil = (r, h, m, x, y, z) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 16), m); o.position.set(x, y, z); return o }

// carrello elevatore: guarda verso +x; carico = pallet con tre scatole sulle forche
function creaMuletto() {
  const g = new T.Group()
  g.add(box(1.1, 0.55, 0.85, M.giallo, -0.25, 0.55, 0))
  g.add(box(0.5, 0.5, 0.8, M.giallo, -0.45, 1.0, 0))
  for (const s of [-1, 1]) g.add(box(0.04, 1.05, 0.04, M.scuro, 0.28, 1.4, s * 0.3)) // tettuccio
  g.add(box(0.95, 0.05, 0.8, M.scuro, -0.2, 1.93, 0))
  for (const s of [-1, 1]) g.add(box(0.04, 0.9, 0.04, M.scuro, -0.62, 1.45, s * 0.3))
  g.add(box(0.1, 1.6, 0.6, M.grigio, 0.42, 0.95, 0)) // montante
  const forche = new T.Group()
  forche.add(box(0.9, 0.05, 0.12, M.scuro, 0.9, 0.12, -0.25), box(0.9, 0.05, 0.12, M.scuro, 0.9, 0.12, 0.25))
  const pallet = new T.Group()
  pallet.add(box(0.9, 0.1, 0.8, M.legno, 0.95, 0.2, 0))
  for (const [x, z] of [[0.75, -0.2], [0.75, 0.2], [1.1, 0]]) pallet.add(box(0.3, 0.3, 0.3, M.cartone, x, 0.4, z))
  forche.add(pallet)
  g.add(forche)
  g.userData.carico = pallet
  for (const [x, z] of [[0.15, -0.46], [0.15, 0.46], [-0.65, -0.46], [-0.65, 0.46]]) {
    const r = cil(0.2, 0.18, M.nastro, x, 0.2, z)
    r.rotation.x = Math.PI / 2
    g.add(r)
  }
  return g
}

// tunnel a nastri: arco aperto con il nastro dentro e scatole che scorrono
function creaTunnel(lung, larg) {
  const g = new T.Group()
  g.add(box(lung, 0.12, larg * 0.5, M.scuro, 0, 0.5, 0))
  g.add(box(lung, 0.04, larg * 0.42, M.nastro, 0, 0.58, 0))
  for (const s of [-1, 1]) {
    g.add(box(lung, 0.5, 0.06, M.azzurro, 0, 0.7, s * larg * 0.27))
    for (let x = -lung / 2 + 0.3; x < lung / 2; x += 0.6) g.add(box(0.06, 0.5, 0.06, M.grigio, x, 0.25, s * larg * 0.27))
  }
  for (let x = -lung / 2 + 0.2; x <= lung / 2; x += (lung - 0.4) / 3) {
    const arco = new T.Mesh(new T.TorusGeometry(larg * 0.27, 0.035, 8, 20, Math.PI), M.grigio)
    arco.rotation.y = Math.PI / 2
    arco.position.set(x, 0.95, 0)
    g.add(arco)
  }
  const scatole = []
  for (let i = 0; i < 4; i++) {
    const s = box(0.4, 0.3, 0.4, M.cartone, 0, 0.77, 0)
    g.add(s)
    scatole.push(s)
  }
  g.userData.scatole = scatole
  g.userData.lung = lung
  return g
}

export function creaTrasporti({ scena, V, Z, C, G, volumeFisso, tocchi }) {
  const luoghi = {}
  for (const t of Z.misure.terreni) {
    const [x0, y0, x1, y1] = t.passaggio
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const g = new T.Group()
    g.position.copy(V(cx, cy, 0))
    scena.add(g)
    const area = volumeFisso(V(cx, cy, 0), x1 - x0, 0.4, y1 - y0, { tipo: 'trasporto', id: t.id })
    luoghi[t.id] = { id: t.id, luogo: t.luogo, r: t.passaggio, g, area, livello: -1, muletto: null, tunnel: null, t: Math.random() * 6 }
  }
  const livelloDi = (id) => G.trasporti[id] || 0
  // mostra il pezzo giusto in ogni passaggio aperto; l'area da toccare c'e' solo se il capannone di la' e' comprato
  function applica() {
    for (const l of Object.values(luoghi)) {
      const aperto = !!G.terreni[l.id] && l.luogo === G.luogo // i passaggi dell'altro luogo non ci sono
      l.area.visible = aperto
      for (const m of l.area.children) {
        const k = tocchi.indexOf(m)
        if (!aperto && k >= 0) tocchi.splice(k, 1)
        else if (aperto && k < 0) tocchi.push(m)
      }
      const lv = aperto ? livelloDi(l.id) : 0
      if (lv === l.livello) continue
      l.livello = lv
      l.g.clear()
      l.muletto = l.tunnel = null
      const lung = l.r[2] - l.r[0]
      const larg = l.r[3] - l.r[1]
      if (lv === 1) { l.muletto = creaMuletto(); l.g.add(l.muletto) }
      if (lv >= 2) { l.tunnel = creaTunnel(lung, larg); l.g.add(l.tunnel) }
    }
  }
  // il muletto va e viene lungo il passaggio (in Blender y e' nord: in three l'asse z e' -y); il tunnel fa scorrere le scatole
  function anima(dt) {
    for (const l of Object.values(luoghi)) {
      if (l.muletto) {
        const lung = l.r[2] - l.r[0] - 1.8
        l.t += dt * 1.1
        const ciclo = (l.t % (2 * lung + 2)) // andata, sosta, ritorno, sosta
        let x
        let verso
        if (ciclo < lung) { x = -lung / 2 + ciclo; verso = 0 } else if (ciclo < lung + 1) { x = lung / 2; verso = 0 } else if (ciclo < 2 * lung + 1) { x = lung / 2 - (ciclo - lung - 1); verso = Math.PI } else { x = -lung / 2; verso = Math.PI }
        l.muletto.position.set(x, 0, 0)
        l.muletto.rotation.y = verso
        l.muletto.userData.carico.visible = verso === 0 // all'andata porta il carico, al ritorno torna vuoto
      }
      if (l.tunnel) {
        const s = l.tunnel.userData.scatole
        const lung = l.tunnel.userData.lung
        l.t += dt * 0.5
        s.forEach((b, i) => { b.position.x = -lung / 2 + 0.3 + (((l.t + i / s.length) % 1) * (lung - 0.6)) })
      }
    }
  }
  // moltiplicatore di passo per chi cammina nel passaggio (posizione di three: x, z = -y)
  function velocita(p) {
    for (const l of Object.values(luoghi)) {
      const lv = livelloDi(l.id)
      if (!lv || !G.terreni[l.id] || l.luogo !== G.luogo) continue
      const [x0, y0, x1, y1] = l.r
      if (p.x >= x0 - 0.5 && p.x <= x1 + 0.5 && -p.z >= y0 && -p.z <= y1) return C.trasporto[C.trasporto.ordine[lv - 1]].velocita
    }
    return 1
  }
  return { applica, anima, velocita }
}
