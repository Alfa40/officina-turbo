// I terreni da comprare: comprandoli il capannone si allarga (muri, pavimento e recinti sono pezzi di Blender che il gioco
// sposta o mostra). Finché un terreno è in vendita ha un cartello 3D e si tocca per comprarlo.
import * as T from 'three'

const L = 512 // tela del cartello
const A = 320

export function creaTerreni({ scena, V, Z, C, G, TX, corto, livello, volumeFisso, tocchi }) {
  const E = Z.misure.ext
  const O = Z.exp
  const lotti = {}
  // ogni pezzo di Blender ha il suo punto d'origine al centro: gli spostamenti si sommano a quello
  const base = Object.fromEntries(Object.entries(O).map(([k, o]) => [k, o.position.clone()]))
  const metti = (k, x, z) => O[k].position.set(base[k].x + x, base[k].y, base[k].z + z)
  const cartello = (r) => {
    const tela = document.createElement('canvas')
    tela.width = L
    tela.height = A
    const tex = new T.CanvasTexture(tela)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    const g = new T.Group()
    const legno = new T.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.7 })
    const tavola = new T.Mesh(new T.BoxGeometry(2.4, 1.5, 0.08), [legno, legno, legno, legno, new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.9 }), legno])
    tavola.position.y = 1.9
    const palo = new T.BoxGeometry(0.14, 1.9, 0.14)
    for (const x of [-0.9, 0.9]) {
      const p = new T.Mesh(palo, legno)
      p.position.set(x, 0.95, -0.05)
      g.add(p)
    }
    tavola.castShadow = true
    g.add(tavola)
    // al centro del lotto (il muro nord alto nasconde il terreno subito dietro)
    g.position.copy(V((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 0))
    g.scale.setScalar(1.8)
    scena.add(g)
    return { g, tela, tex, tavola }
  }
  for (const t of Z.misure.terreni) {
    const r = t.r
    const l = { id: t.id, r, luogo: t.luogo, ...cartello(r), firma: '' }
    const area = volumeFisso(V((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 0), r[2] - r[0], 0.5, r[3] - r[1], { tipo: 'terreno', id: t.id })
    l.area = area
    lotti[t.id] = l
  }
  function disegna(l) {
    const t = C.terreno[l.id]
    const manca = (!!t.richiede && !G.archivio[t.richiede]) || (!!t.dopo && !G.terreni[t.dopo])
    const abilita = livello() >= t.livello && !manca
    const f = `${abilita}${manca}`
    if (f === l.firma) return
    l.firma = f
    const g = l.tela.getContext('2d')
    g.fillStyle = '#f4efe6'
    g.fillRect(0, 0, L, A)
    g.fillStyle = '#2a2826'
    g.font = '900 84px Inter, system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(TX.terreni.vendita, L / 2, 100)
    g.fillStyle = abilita ? '#4caf6a' : '#e58a1f'
    g.beginPath(); g.roundRect(60, 190, L - 120, 90, 45); g.fill()
    g.fillStyle = '#fff'
    g.font = '900 60px Inter, system-ui, sans-serif'
    g.fillText(abilita ? corto(t.prezzo) : manca ? '...' : `${TX.livello} ${t.livello}`, L / 2, 238)
    l.tex.needsUpdate = true
  }
  // mostra o sposta i pezzi secondo i terreni comprati (la geometria dei pezzi è già disegnata dove serve)
  // lotto 'nord' = capannone dei Grezzi, lotto 'est' = capannone del Controllo: comprandoli compaiono pavimento e muri, spariscono i recinti
  function applica() {
    // muro nord e finestre del capannone delle ruote: spariscono comprando il centrale dei freni (restano le colonne)
    if (O['muro-ruote-nord']) O['muro-ruote-nord'].visible = G.luogo === 1 && !G.terreni.f1
    for (const [id, l] of Object.entries(lotti)) {
      const comprato = !!G.terreni[id]
      const qui = l.luogo === G.luogo // i lotti dell'altro luogo non si vedono
      O['pav-' + id].visible = qui && comprato
      O['muro-' + id].visible = qui && comprato
      O['recinto-' + id].visible = qui && !comprato
    }
    for (const [id, l] of Object.entries(lotti)) {
      const venduto = G.terreni[id] || l.luogo !== G.luogo // niente cartello ne' tocco se e' comprato o e' nell'altro luogo
      l.g.visible = !venduto
      l.area.visible = !venduto
      for (const m of l.area.children) {
        const k = tocchi.indexOf(m)
        if (venduto && k >= 0) tocchi.splice(k, 1)
        else if (!venduto && k < 0) tocchi.push(m)
      }
    }
  }
  function aggiorna() { for (const [id, l] of Object.entries(lotti)) if (!G.terreni[id]) disegna(l) }
  // i cartelli guardano chi gioca
  function anima(camera) {
    for (const [id, l] of Object.entries(lotti)) {
      if (G.terreni[id] || l.luogo !== G.luogo) continue
      l.g.rotation.y = Math.atan2(camera.position.x - l.g.position.x, camera.position.z - l.g.position.z)
    }
  }
  return { applica, aggiorna, anima, E }
}
