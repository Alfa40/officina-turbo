// L'esterno del gioco (portato dall'esempio approvato): piazzola a 4 posti numerati per i camion, sfondo (`sfondo.js`),
// alberi che si muovono, persona sul marciapiede. Tutto sta in un gruppo spostato di 3,5 m verso sud (le misure sono quelle
// dell'esempio, dove il capannone era 3,5 m piu' a nord): la piazzola riempie il cortile, la strada e' 3,5 m piu' giu'.
// I posti si aprono con `apriPosti(n)`, i camion del gioco (fabbrica.js) usano `POSTI` e `YPOSTO`.
import * as T from 'three'
import { creaSfondo } from './sfondo.js'
import { mergeGeometries } from './lib/utils/BufferGeometryUtils.js'

export const SPOSTA = 3.5 // metri verso sud rispetto alle misure dell'esempio
const rnd = (a, b) => a + Math.random() * (b - a)
const V = (x, y, z = 0) => new T.Vector3(x, z, -y) // dal disegno di Blender (y verso il fondo) alla scena
let Z, radice, sfondo, persona
const blocchi = [] // cosa si vede su un posto non ancora sbloccato
const alberi = []
let tempo = 0
let quantiAperti = 1

const mat = (c, r = 0.8, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
function scatola(w, h, d, m, x, y, z, ombra = true) { // w lungo x, h alto, d lungo y del disegno
  const o = new T.Mesh(new T.BoxGeometry(w, h, d), m)
  o.position.copy(V(x, y, z + h / 2))
  o.castShadow = ombra
  o.receiveShadow = true
  return o
}
// asfalto con un po' di grana, così il rifacimento non sembra una macchia piatta
function texAsfalto() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#48484c'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2600; i++) {
    const v = 56 + Math.random() * 34
    g.fillStyle = `rgb(${v},${v},${v + 2})`
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6)
  }
  const t = new T.CanvasTexture(c)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(5, 3)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function texNumero(n) {
  const c = document.createElement('canvas')
  c.width = c.height = 256 // doppia risoluzione: i bordi restano netti da vicino
  const g = c.getContext('2d')
  g.scale(2, 2)
  g.fillStyle = '#ece8dc'
  g.font = '800 104px Inter, system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(String(n), 64, 70)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function texCartello(draw) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.scale(2, 2)
  draw(g)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

// ---------- il piazzale: 4 posteggi in fila, dietro il marciapiede (da y -11,7 al muro del capannone) ----------
export const POSTI = [-2.05, 0.85, 3.75, 6.65] // x del centro di ogni posteggio (2,9 m l'uno, dentro il varco del marciapiede)
export const YPOSTO = -9.2 // y del centro del camion fermo (il muso a -11,65, il retro a -6,75)
const ZP = 0.012 // altezza dell'asfalto del piazzale
function texLucchetto() {
  return texCartello((c) => {
    c.fillStyle = '#7d8a91'; c.beginPath(); c.roundRect(4, 4, 120, 120, 16); c.fill()
    c.fillStyle = '#34343a'; c.fillRect(34, 56, 60, 46)
    c.strokeStyle = '#34343a'; c.lineWidth = 11; c.beginPath(); c.arc(64, 56, 20, Math.PI, 0); c.stroke()
    c.fillStyle = '#e8b62a'; c.beginPath(); c.arc(64, 78, 7, 0, 7); c.fill()
  })
}
function texStriscePericolo() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  g.scale(2, 2)
  g.fillStyle = '#e8b62a'
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = '#34343a'
  for (let k = -2; k < 6; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32 + 16, 0); g.lineTo(k * 32 + 16 + 128, 128); g.lineTo(k * 32 + 128, 128); g.fill() }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(2.4, 4)
  return t
}
function costruisciPiazzale() {
  const g = new T.Group()
  const ast = new T.MeshStandardMaterial({ map: texAsfalto(), roughness: 0.92 })
  const bianco = mat(0xece8dc, 0.6)
  const giallo = mat(0xe8b62a, 0.6)
  const nero = mat(0x34343a, 0.7)
  const grigio = mat(0x9a958c, 0.85)
  // asfalto del piazzale: dal marciapiede al muro, sopra il vecchio cortile e la terra lasciata libera dal capannone spostato
  const pav = new T.Mesh(new T.PlaneGeometry(16.4, 7.0), ast)
  pav.rotation.x = -Math.PI / 2
  pav.position.copy(V(2, -8.2, ZP))
  pav.receiveShadow = true
  g.add(pav)
  // il varco del marciapiede (da x -3,5 a 8) e' asfalto, come il resto
  const varco = new T.Mesh(new T.PlaneGeometry(11.5, 1.7), ast)
  varco.rotation.x = -Math.PI / 2
  varco.position.copy(V(2.25, -12.5, ZP))
  varco.receiveShadow = true
  g.add(varco)
  for (const x of [-6.3, 10.3]) g.add(scatola(0.2, 0.14, 7.0, grigio, x, -8.2, 0))
  // righe dei posteggi (5 righe)
  for (let k = 0; k <= 4; k++) g.add(scatola(0.12, 0.012, 5.4, bianco, -3.5 + k * 2.9, -8.9, ZP, false))
  const texNumeri = [1, 2, 3, 4].map(texNumero)
  const lucchetto = texLucchetto()
  const strisce = texStriscePericolo()
  POSTI.forEach((x, i) => {
    const n = new T.Mesh(new T.PlaneGeometry(1.0, 1.0), new T.MeshBasicMaterial({ map: texNumeri[i], transparent: true, depthWrite: false }))
    n.rotation.x = -Math.PI / 2
    n.position.copy(V(x, -10.6, ZP + 0.02))
    g.add(n)
    // fermaruota giallo e palo col numero (si vede dalla strada) dove finisce il posteggio
    g.add(scatola(2.2, 0.1, 0.2, giallo, x, -6.35, ZP))
    g.add(scatola(0.08, 1.7, 0.08, nero, x, -5.15, ZP))
    const cartello = new T.MeshBasicMaterial({ map: texCartello((c) => {
      c.fillStyle = '#2d6db5'; c.beginPath(); c.roundRect(4, 4, 120, 120, 16); c.fill()
      c.fillStyle = '#fff'; c.font = '800 92px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 64, 70)
    }) })
    const numeroMappa = cartello.map
    const t = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), cartello)
    t.position.copy(V(x, -5.5, ZP + 1.55))
    t.rotation.y = Math.PI
    g.add(t)
    // posto bloccato: strisce gialle e nere a terra, sbarra a righe, due coni e lucchetto sul cartello
    const b = new T.Group()
    const piastra = new T.Mesh(new T.PlaneGeometry(2.6, 5.2), new T.MeshStandardMaterial({ map: strisce, roughness: 0.85 }))
    piastra.rotation.x = -Math.PI / 2
    piastra.position.copy(V(x, -9.0, ZP + 0.014))
    piastra.receiveShadow = true
    b.add(piastra)
    for (const s of [-1, 1]) b.add(scatola(0.12, 1.0, 0.12, nero, x + s * 1.2, -11.45, ZP))
    for (let k = 0; k < 5; k++) b.add(scatola(0.48, 0.14, 0.1, k % 2 ? bianco : mat(0xc23b32, 0.6), x - 0.96 + k * 0.48, -11.45, ZP + 0.78))
    for (const s of [-1, 1]) {
      const cono = new T.Mesh(new T.ConeGeometry(0.22, 0.6, 12), mat(0xe8742a, 0.6))
      cono.position.copy(V(x + s * 0.7, -10.9, ZP + 0.3))
      cono.castShadow = true
      const fascia = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.1, 12), bianco)
      fascia.position.copy(V(x + s * 0.7, -10.9, ZP + 0.3))
      b.add(cono, fascia)
    }
    b.userData.vivo = true // si alza e si abbassa: unisciFermi non deve incollarlo allo sfondo
    g.add(b)
    blocchi.push({ b, cartello, numeroMappa, lucchetto, q: 1, aperto: false })
  })
  // striscia gialla e nera lungo il muro (zona di carico)
  for (let k = 0; k < 32; k++) g.add(scatola(0.4, 0.014, 0.26, k % 2 ? nero : giallo, -5.2 + k * 0.4, -4.95, ZP, false))
  // cartello blu con la P e il camion, all'ingresso (dentro il cortile, a sinistra)
  const asta = scatola(0.1, 2.6, 0.1, mat(0x7d8a91, 0.5, 0.3), -5.7, -10.4, ZP)
  const cart = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshStandardMaterial({ map: texCartello((c) => {
    c.fillStyle = '#2d6db5'; c.beginPath(); c.roundRect(4, 4, 120, 120, 16); c.fill()
    c.fillStyle = '#fff'; c.font = '800 70px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('P', 64, 72)
    c.fillRect(24, 92, 56, 16); c.fillRect(80, 98, 22, 10); c.beginPath(); c.arc(40, 112, 7, 0, 7); c.arc(92, 112, 7, 0, 7); c.fill()
  }), roughness: 0.6 }))
  cart.position.copy(V(-5.7, -10.5, ZP + 2.3))
  cart.rotation.y = Math.PI
  g.add(asta, cart)
  // lampioni ai due angoli del piazzale (lato muro)
  const palo = mat(0x7d8a91, 0.5, 0.3)
  for (const x of [-5.5, 9.6]) {
    const l = cilindro(0.07, 5.0, palo, x, -5.4)
    l.position.y += ZP
    g.add(l)
    g.add(scatola(0.5, 0.12, 0.3, mat(0xefe7d2, 0.4), x, -5.7, ZP + 4.95))
  }
  // angolo in ordine a destra: gomme su un bancale, due bidoni, un carrello elevatore fermo
  g.add(scatola(1.1, 0.14, 1.0, mat(0xb08a58, 0.9), 9.2, -6.1, ZP))
  for (let i = 0; i < 3; i++) {
    const gm = Z.pezzi['gomma-pila']?.clone()
    if (gm) { gm.position.copy(V(8.95 + (i % 2) * 0.5, -6.1, ZP + 0.14 + Math.floor(i / 2) * 0.2)); g.add(gm) }
  }
  const verde = mat(0x3f7d56, 0.7)
  const coperchio = mat(0x2f6444, 0.7)
  for (const y of [-7.5, -8.4]) g.add(scatola(0.8, 1.0, 0.7, verde, 9.4, y, ZP), scatola(0.85, 0.08, 0.75, coperchio, 9.4, y, ZP + 1.0))
  const ca = carrello(9.3, -10.3, Math.PI / 2)
  ca.position.y += ZP
  g.add(ca)
  radice.add(g)
  apriPosti(quantiAperti, true)
}
function mostraBlocco(q) {
  q.b.position.y = -1.3 * (1 - q.q)
  q.b.visible = q.q > 0.02
  q.cartello.map = q.aperto ? q.numeroMappa : q.lucchetto
  q.cartello.needsUpdate = true
}
// i primi `n` posti sono aperti, gli altri bloccati (sbarra, strisce, coni, lucchetto); la sbarra scende e sale piano
export function apriPosti(n, subito = false) {
  if (!subito && n === quantiAperti) return
  quantiAperti = n
  blocchi.forEach((q, i) => {
    q.aperto = i < n
    if (subito) q.q = q.aperto ? 0 : 1
    mostraBlocco(q)
  })
}
function muoviPosti(dt) {
  for (const q of blocchi) {
    const mira = q.aperto ? 0 : 1
    if (Math.abs(q.q - mira) > 0.001) { q.q += Math.sign(mira - q.q) * Math.min(Math.abs(mira - q.q), dt * 0.9); mostraBlocco(q) }
  }
}
function cilindro(r, h, m, x, y) {
  const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 12), m)
  o.position.copy(V(x, y, h / 2))
  o.castShadow = true
  return o
}
function carrello(x, y, rot) {
  const g = new T.Group()
  const arancio = mat(0xe08a2e, 0.55)
  const nero = mat(0x34343a, 0.8)
  const corpo = new T.Mesh(new T.BoxGeometry(1.3, 0.6, 0.9), arancio)
  corpo.position.set(0, 0.6, 0)
  const cabina = new T.Mesh(new T.BoxGeometry(0.7, 0.9, 0.85), mat(0x3a3a3e, 0.6))
  cabina.position.set(-0.2, 1.3, 0)
  const albero = new T.Mesh(new T.BoxGeometry(0.1, 1.8, 0.7), nero)
  albero.position.set(0.75, 0.95, 0)
  for (const z of [-0.25, 0.25]) { const f = new T.Mesh(new T.BoxGeometry(1.0, 0.06, 0.1), nero); f.position.set(1.25, 0.12, z); g.add(f) }
  for (const [px, pz] of [[-0.45, -0.5], [-0.45, 0.5], [0.45, -0.5], [0.45, 0.5]]) {
    const r = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.16, 12), nero)
    r.rotation.x = Math.PI / 2
    r.position.set(px, 0.22, pz)
    g.add(r)
  }
  corpo.castShadow = cabina.castShadow = true
  g.add(corpo, cabina, albero)
  g.position.copy(V(x, y, 0))
  g.rotation.y = rot
  return g
}

// ---------- alberi, siepi e aiuole: si muovono piano col vento ----------
function albero(x, y, s = 1) { // gli alberi sono istanze (un disegno per parte, non per albero): si creano in `finisciAlberi`
  alberi.push({ x, y, s, fase: Math.random() * 6.28, forza: 0.025 + Math.random() * 0.02, a: 0 })
}
const VERDI = [0x5f9a54, 0x72ad5f, 0x4f8a4a]
let istTronchi = null
let istChiome = []
function finisciAlberi() {
  const n = alberi.length
  if (!n) return
  istTronchi = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.16, 1.6, 8), mat(0x6b4a30, 0.9), n)
  istChiome = VERDI.map((c) => new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mat(c, 0.85), n))
  const m = new T.Matrix4()
  const q = new T.Quaternion()
  const sc = new T.Vector3()
  alberi.forEach((a, k) => {
    const p = V(a.x, a.y, 0.8 * a.s)
    m.compose(p, q.identity(), sc.setScalar(a.s))
    istTronchi.setMatrixAt(k, m)
  })
  for (const o of [istTronchi, ...istChiome]) { o.castShadow = false; o.frustumCulled = false; o.userData.vivo = true; radice.add(o) }
  muoviAlberi(0)
}
const _m = new T.Matrix4()
const _q = new T.Quaternion()
const _p = new T.Vector3()
const _s = new T.Vector3()
const _z = new T.Vector3(0, 0, 1)
function muoviAlberi(t) {
  alberi.forEach((a, k) => {
    const ang = Math.sin(t * 1.4 + a.fase) * a.forza
    const c = Math.cos(ang)
    const sn = Math.sin(ang)
    _q.setFromAxisAngle(_z, ang)
    for (let i = 0; i < 3; i++) {
      const bx = (i - 1) * 0.28 * a.s
      const by = i * 0.5 * a.s
      const bz = ((i * 7) % 3 - 1) * 0.2 * a.s
      _p.set(a.x + bx * c - by * sn, 1.5 * a.s + bx * sn + by * c, -a.y + bz)
      _m.compose(_p, _q, _s.setScalar((0.95 - i * 0.18) * a.s))
      istChiome[i].setMatrixAt(k, _m)
    }
  })
  for (const o of istChiome) o.instanceMatrix.needsUpdate = true
}
function siepe(x0, x1, y) {
  const g = new T.Group()
  const m = mat(0x4f8a4a, 0.9)
  for (let x = x0; x <= x1; x += 0.9) {
    const b = new T.Mesh(new T.IcosahedronGeometry(0.5, 1), m)
    b.position.copy(V(x, y, 0.45))
    b.scale.y = 0.8
    b.castShadow = true
    g.add(b)
  }
  radice.add(g)
}

// ---------- persona sul marciapiede ----------
function creaPersona() {
  const g = new T.Group()
  const corpo = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.8, 10), mat(0x4a78a8, 0.8))
  corpo.position.y = 1.0
  const testa = new T.Mesh(new T.SphereGeometry(0.17, 12, 10), mat(0xf0c8a0, 0.8))
  testa.position.y = 1.62
  const gambe = [-1, 1].map((s) => {
    const p = new T.Group()
    p.position.set(0, 0.62, s * 0.1)
    const gm = new T.Mesh(new T.BoxGeometry(0.14, 0.62, 0.14), mat(0x3b3f4a, 0.9))
    gm.position.y = -0.31
    p.add(gm)
    g.add(p)
    return p
  })
  corpo.castShadow = testa.castShadow = true
  g.add(corpo, testa)
  return { g, gambe, x: -20, dir: 1, t: 0 }
}
function muoviPersona(dt) {
  const p = persona
  p.t += dt
  p.x += p.dir * 1.1 * dt
  if (p.x > 70) p.dir = -1
  if (p.x < -38) p.dir = 1
  p.g.position.copy(V(p.x, -20.5, 0.16))
  p.g.rotation.y = p.dir > 0 ? 0 : Math.PI
  const a = Math.sin(p.t * 6) * 0.55
  p.gambe[0].rotation.z = a
  p.gambe[1].rotation.z = -a
}

// ---------- camion fermi dello sfondo (stesso furgone del gioco, senza tocco) ----------
function creaCamion() {
  const g = new T.Group()
  g.add(Z.pezzi.furgone.clone())
  const F = Z.misure.furgone
  for (const x of [-F.passo, F.passo]) {
    for (const s of [-1, 1]) {
      const w = Z.pezzi['ruota-furgone'].clone()
      if (s < 0) w.rotation.y = Math.PI
      const sterzo = new T.Group().add(w)
      sterzo.position.set(x, F.r, s * F.carreggiata)
      g.add(sterzo)
    }
  }
  return { g }
}

// ---------- il gioco chiama queste ----------
export function creaEsterno(S, zona, aperti) {
  Z = zona
  quantiAperti = aperti
  radice = new T.Group()
  radice.name = 'esterno'
  radice.position.z = SPOSTA // y del disegno - 3,5 = z della scena + 3,5
  S.scena.add(radice)
  const scenaFinta = { scena: radice, r: S.r }
  costruisciPiazzale()
  sfondo = creaSfondo({ S: scenaFinta, Z, V, mat, scatola, rnd, albero, siepe, carrello, creaCamion, texCartello, texAsfalto })
  persona = creaPersona()
  persona.g.userData.vivo = true
  radice.add(persona.g)
  finisciAlberi()
  unisciFermi()
}
// luogo 1: si vede lo sfondo (fabbriche, parcheggi...); luogo 2: si vede quello di Blender (terreno2). La piazzola dei camion resta in tutti e due.
export function mostraSfondo(si) {
  if (!radice) return
  sfondo.gruppo.visible = si
  for (const o of radice.children) if (o.userData.sfondo) o.visible = si
}
export function muoviEsterno(dt) {
  tempo += dt
  muoviPosti(dt)
  sfondo.muovi(dt)
  muoviPersona(dt)
  if (istTronchi) muoviAlberi(tempo)
}

// strade dei camion nel mondo del gioco (y dell'esempio meno lo spostamento): arriva dalla strada, entra a marcia indietro nel posto, riparte
const strade = {
  arriva: (x) => [[42, -15], [20, -15], [x + 6, -15], [x - 2.8, -15]],
  indietro: (x) => [[x - 2.8, -15], [x - 1.4, -14.5], [x - 0.5, -13.6], [x, -12.4], [x, YPOSTO]],
  via: (x) => [[x, YPOSTO], [x, -12.6], [x - 0.9, -14.3], [x - 4.1, -15], [-12, -15], [-44, -15]]
}
export const percorsoCamion = (nome, x) => strade[nome](x).map(([px, py]) => [px, py - SPOSTA])
export const postoCamionY = YPOSTO - SPOSTA // y del centro del camion fermo nel posto (il retro guarda il muro)

// ---------- meno disegni: le cose ferme con lo stesso materiale e vicine si uniscono in un pezzo solo ----------
// i modelli di Blender hanno i numeri compressi (interi): per spostarli e unirli servono numeri normali
function inFloat(g) {
  for (const nome of Object.keys(g.attributes)) {
    const a = g.attributes[nome]
    if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array) continue
    const n = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) n[i * a.itemSize + k] = a.getComponent(i, k)
    g.setAttribute(nome, new T.BufferAttribute(n, a.itemSize))
  }
  return g
}
// materiali semplici (solo colore, opachi): il colore passa nei vertici e tutti quelli con la stessa lucidita' usano un materiale solo
const semplice = (m) => m.type === 'MeshStandardMaterial' && !m.map && !m.transparent && m.opacity === 1 && m.emissive.getHex() === 0 && !m.vertexColors && !m.normalMap && !m.alphaMap
const matVertici = new Map()
function materialeVertici(m) {
  const r = Math.round(m.roughness * 10) / 10
  const me = Math.round(m.metalness * 10) / 10
  const k = `${r}|${me}|${m.side}`
  if (!matVertici.has(k)) matVertici.set(k, new T.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: me, side: m.side }))
  return matVertici.get(k)
}
function coloraVertici(g, colore) {
  const n = g.attributes.position.count
  const c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { c[i * 3] = colore.r; c[i * 3 + 1] = colore.g; c[i * 3 + 2] = colore.b }
  g.setAttribute('color', new T.BufferAttribute(c, 3))
}
const firma = (m) => [m.type, m.color?.getHex(), m.roughness, m.metalness, m.map?.uuid, m.transparent, m.opacity, m.side, m.depthWrite, m.emissive?.getHex(), m.emissiveIntensity, m.envMapIntensity, m.flatShading].join('|')
function unisciFermi() {
  radice.updateMatrixWorld(true)
  radice.traverse((o) => { if (o.isInstancedMesh) o.castShadow = false })
  const gruppi = new Map()
  const daTogliere = []
  const vivo = (o) => { for (let p = o; p && p !== radice; p = p.parent) if (p.userData.vivo) return true; return false }
  const nelloSfondo = (o) => { for (let p = o; p && p !== radice; p = p.parent) if (p === sfondo.gruppo) return true; return false }
  radice.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || vivo(o) || !o.visible) return
    const g = o.geometry
    if (!g.attributes.position || !g.attributes.normal) return
    const e = new T.Vector3().setFromMatrixPosition(o.matrixWorld)
    if (!(e.x > -12 && e.x < 14 && e.z > 6 && e.z < 17)) o.castShadow = false // solo la piazzola proietta ombre dal vivo: le altre sono gia' nella luce cotta del terreno
    const sv = semplice(o.material) && !g.attributes.color
    const chiave = [nelloSfondo(o) ? 'sfondo' : 'piazzola', sv ? 'V' + firma(materialeVertici(o.material)) : firma(o.material), sv ? 'col' : '', o.castShadow, o.receiveShadow, Math.floor(e.x / 60), Math.floor(e.z / 60), Object.keys(g.attributes).sort().join(',')].join('#')
    if (!gruppi.has(chiave)) gruppi.set(chiave, { mat: sv ? materialeVertici(o.material) : o.material, vertici: sv, ombra: o.castShadow, riceve: o.receiveShadow, sfondo: nelloSfondo(o), lista: [] })
    gruppi.get(chiave).lista.push(o)
    daTogliere.push(o)
  })
  const inverso = new T.Matrix4().copy(radice.matrixWorld).invert()
  for (const g of gruppi.values()) {
    if (g.lista.length < 2) continue
    const geos = g.lista.map((o) => {
      const c = inFloat(o.geometry.clone())
      if (g.vertici) coloraVertici(c, o.material.color)
      c.applyMatrix4(new T.Matrix4().multiplyMatrices(inverso, o.matrixWorld))
      return c
    })
    const tutteConIndice = geos.every((c) => c.index)
    const nessunaIndice = geos.every((c) => !c.index)
    const pari = tutteConIndice || nessunaIndice ? geos : geos.map((c) => (c.index ? c.toNonIndexed() : c))
    const uno = mergeGeometries(pari, false)
    for (const c of geos) c.dispose()
    if (!uno) continue
    const m = new T.Mesh(uno, g.mat)
    m.castShadow = g.ombra
    m.receiveShadow = g.riceve
    m.userData.sfondo = g.sfondo // i pezzi dello sfondo si nascondono nel luogo 2 (mostraSfondo)
    radice.add(m)
    for (const o of g.lista) o.parent?.remove(o)
  }
}
