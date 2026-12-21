// Tunnel a nastri dei freni: parte dall'ala controllo (est), esce fuori dai capannoni sul lato est, scende e arriva alla piazzola dei camion.
// Si compra dopo l'ala controllo (dati.json → capannone.tunnelFreni). Porta da solo i freni finiti: senza disegnare rulli.
// Pezzi 3D fatti nel codice con forme semplici (colori pieni e opachi); il percorso in metri sta in dati.json → tunnelFreni.percorso (x, y come in Blender).
import * as T from 'three'

const mat = (hex, rug = 0.6, met = 0) => new T.MeshStandardMaterial({ color: hex, roughness: rug, metalness: met })
const M = { scuro: mat(0x2b2f33, 0.7), nastro: mat(0x3a3f44, 0.8), azzurro: mat(0x6f8fa3, 0.5, 0.3), grigio: mat(0x8a949b, 0.4, 0.6), cartone: mat(0xcfa66a, 0.8) }

export function creaTunnelFreni({ scena, V, C, G }) {
  const K = C.tunnelFreni
  const alto = K.alto
  const g = new T.Group()
  scena.add(g)
  g.visible = false
  const punti = K.percorso.map(([x, y]) => V(x, y, alto))
  const tratti = []
  let totale = 0
  for (let i = 0; i < punti.length - 1; i++) {
    const a = punti[i]
    const b = punti[i + 1]
    const lung = a.distanceTo(b)
    const dir = new T.Vector3().subVectors(b, a).normalize()
    tratti.push({ a, b, lung, da: totale })
    totale += lung
    const ang = Math.atan2(-dir.z, dir.x)
    const mezzo = new T.Vector3().addVectors(a, b).multiplyScalar(0.5)
    const t = new T.Group()
    t.position.copy(mezzo)
    t.rotation.y = ang
    const base = new T.Mesh(new T.BoxGeometry(lung + 0.5, 0.14, 1.0), M.scuro)
    const cinghia = new T.Mesh(new T.BoxGeometry(lung + 0.5, 0.05, 0.8), M.nastro)
    cinghia.position.y = 0.09
    t.add(base, cinghia)
    for (const s of [-1, 1]) {
      const sponda = new T.Mesh(new T.BoxGeometry(lung + 0.5, 0.35, 0.06), M.azzurro)
      sponda.position.set(0, 0.2, s * 0.5)
      t.add(sponda)
    }
    g.add(t)
    for (let d = 0; d <= lung; d += 3) { // gambe che reggono il tunnel da terra
      const p = new T.Vector3().copy(a).addScaledVector(dir, d)
      const gamba = new T.Mesh(new T.BoxGeometry(0.12, alto, 0.12), M.grigio)
      gamba.position.set(p.x, alto / 2 - 0.08, p.z)
      g.add(gamba)
    }
  }
  const scatole = []
  for (let i = 0; i < K.scatole; i++) {
    const s = new T.Mesh(new T.BoxGeometry(0.45, 0.3, 0.45), M.cartone)
    g.add(s)
    scatole.push(s)
  }
  let t = 0
  const su = () => !!G.trasporti.tunnelFreni && !!G.terreni.f3 && G.luogo === 1
  function applica() { g.visible = su() }
  function anima(dt) {
    if (!g.visible) return
    t += dt * K.velocita
    scatole.forEach((b, i) => {
      const d = (((t / totale + i / scatole.length) % 1) * totale)
      const tr = tratti.find((x) => d >= x.da && d <= x.da + x.lung) || tratti[tratti.length - 1]
      b.position.lerpVectors(tr.a, tr.b, Math.min(1, (d - tr.da) / tr.lung))
      b.position.y += 0.3
    })
  }
  return { applica, anima, attivo: su, inizio: punti[0], fine: punti[punti.length - 1] }
}
