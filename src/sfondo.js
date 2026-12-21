// Lo sfondo del gioco: fabbriche, magazzini, parcheggio di auto nuove, strade, verde (portato dall'esempio approvato).
// Le coordinate sono quelle dell'esempio (capannone 3,5 m piu' a nord): `esterno.js` mette tutto in un gruppo spostato
// di 3,5 m verso sud, cosi' combacia con il capannone del gioco. Ogni cosa solida registra la sua area e un controllo
// (in console) segnala le sovrapposizioni.
import * as T from 'three'

export function creaSfondo(H) {
  const { S, Z, V, mat, scatola, rnd, albero, siepe, carrello, creaCamion, texCartello, texAsfalto } = H
  // il vecchio edificio-scatola di Blender a ovest (x -21,5..-9,5, y -9..13) sporgerebbe oltre la fabbrica nuova: si toglie dall'immagine.
  // (Il clipping toglie solo dentro la scatola; i piani sono nel mondo, non seguono il gruppo spostato.)
  // (nel mondo a reparti il vecchio edificio a ovest e' spostato piu' lontano: niente clipping)
  const gruppo = new T.Group()
  S.scena.add(gruppo)
  let add = (...o) => gruppo.add(...o)
  // mette un pezzo di sfondo piu' in la (dx a est, dy a nord): il mondo a reparti ha 3 capannoni da x -41 a 23
  let off = [0, 0]
  function spostato(dx, dy, fn) {
    const g = new T.Group()
    gruppo.add(g)
    const prima = add
    add = (...o) => g.add(...o)
    off = [dx, dy]
    fn()
    off = [0, 0]
    add = prima
    g.position.set(dx, 0, -dy)
  }

  // ---------- registro delle aree (x0, y0, x1, y1 nel disegno di Blender) ----------
  const aree = []
  const RISERVE = [
    ['capannoni e lotti da comprare', -42.5, -4.7, 24.5, 33.5],
    ['piazzale dei camion', -6.8, -11.7, 10.6, -4.7],
    ['strada e marciapiedi', -62, -21.4, 100, -11.6]
  ]
  const occupa = (nome, x0, y0, x1, y1) => aree.push({ nome, x0, y0, x1, y1 })
  const dentro = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
  function controllo() {
    let n = 0
    for (let i = 0; i < aree.length; i++) {
      for (const [nome, x0, y0, x1, y1] of RISERVE) if (dentro(aree[i], { x0, y0, x1, y1 })) { console.warn('SOVRAPPOSTO', aree[i].nome, 'con', nome); n++ }
      for (let j = i + 1; j < aree.length; j++) if (dentro(aree[i], aree[j])) { console.warn('SOVRAPPOSTO', aree[i].nome, 'con', aree[j].nome); n++ }
    }
    console.info('controllo aree:', aree.length, 'cose,', n, 'sovrapposizioni')
  }

  // ---------- texture ----------
  function tex(w, h, disegna) {
    const c = document.createElement('canvas')
    c.width = w * 2 // doppia risoluzione: righe e bordi netti
    c.height = h * 2
    const g = c.getContext('2d')
    g.scale(2, 2)
    disegna(g, w, h)
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  const lamiera = (col) => tex(64, 64, (g, w, h) => { // lamiera ondulata: strisce verticali
    const base = new T.Color(col)
    for (let i = 0; i < 16; i++) {
      const k = i % 2 ? 0.92 : 1.04
      g.fillStyle = `rgb(${Math.min(255, base.r * 255 * k)|0},${Math.min(255, base.g * 255 * k)|0},${Math.min(255, base.b * 255 * k)|0})`
      g.fillRect(i * 4, 0, 4, h)
    }
  })
  const vetrata = tex(128, 32, (g, w, h) => { // fascia di finestre lunghe, 4 m
    g.fillStyle = '#c9ccce'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 4; i++) {
      const gr = g.createLinearGradient(0, 4, 0, h - 4)
      gr.addColorStop(0, '#7f9bad')
      gr.addColorStop(1, '#4f6b7d')
      g.fillStyle = gr
      g.fillRect(i * 32 + 3, 4, 26, h - 8)
    }
  })
  const rullo = tex(32, 64, (g, w, h) => { // portone a serranda
    g.fillStyle = '#8f979c'
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 4) { g.fillStyle = y % 8 ? '#848c91' : '#9aa2a7'; g.fillRect(0, y, w, 4) }
  })
  const erba = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#7d9a5c'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 1400; i++) { const v = 100 + Math.random() * 50; g.fillStyle = `rgb(${v - 28},${v + 8},${v - 50})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) }
  })
  const cemento = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#b3b0a8'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) { const v = 150 + Math.random() * 40; g.fillStyle = `rgb(${v},${v - 2},${v - 8})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) }
    g.strokeStyle = 'rgba(90,88,82,.55)'
    g.strokeRect(0, 0, w, h)
  })
  const ripeti = (t, rx, ry) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c }
  const matT = (t, r = 0.9) => new T.MeshStandardMaterial({ map: t, roughness: r })

  function scatolaM(w, h, d, mats, x, y, z) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), mats)
    o.position.copy(V(x, y, z + h / 2))
    o.castShadow = o.receiveShadow = true
    return o
  }
  // una macchia piatta sul terreno (erba, cemento, asfalto): non e' un ingombro. Il materiale e' uno solo per tipo (cosi' si uniscono in un disegno solo):
  // la ripetizione della texture sta nelle coordinate della forma, non nella texture
  const matErba = matT(erba, 1)
  const matCemento = matT(cemento, 0.95)
  let matAsfalto = null
  function piatto(x0, y0, x1, y1, m, rx, ry, z = 0.02, h = 0.03) {
    const o = scatola(x1 - x0, h, y1 - y0, m, (x0 + x1) / 2, (y0 + y1) / 2, z, false)
    const uv = o.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry)
    add(o)
  }
  const prato = (x0, y0, x1, y1) => piatto(x0, y0, x1, y1, matErba, (x1 - x0) / 4, (y1 - y0) / 4, 0.014)
  const cementoPiatto = (x0, y0, x1, y1) => piatto(x0, y0, x1, y1, matCemento, (x1 - x0) / 4, (y1 - y0) / 4, 0.016)
  const asfaltoPiatto = (x0, y0, x1, y1, z = 0.02) => {
    if (!matAsfalto) { const t = texAsfalto().clone(); t.needsUpdate = true; t.repeat.set(1, 1); matAsfalto = new T.MeshStandardMaterial({ map: t, roughness: 0.92 }) }
    piatto(x0, y0, x1, y1, matAsfalto, (x1 - x0) / 6, (y1 - y0) / 6, z)
  }

  // ---------- terreno e strada più larghi ----------
  {
    const grande = new T.Mesh(new T.PlaneGeometry(900, 900), mat(0xa39b86, 1))
    grande.rotation.x = -Math.PI / 2
    grande.position.copy(V(2, 4, -0.2))
    grande.receiveShadow = true
    add(grande)
    // la strada continua oltre il modello di Blender, con marciapiedi e righe
    const bianco = mat(0xece8dc, 0.6)
    const marcia = mat(0xa59c90, 0.9)
    for (const [a, b] of [[47, 100], [-62, -43]]) {
      const cx = (a + b) / 2
      const lung = b - a
      const t = texAsfalto().clone()
      t.needsUpdate = true
      t.repeat.set(lung / 6, 1)
      add(scatola(lung, 0.1, 6.4, new T.MeshStandardMaterial({ map: t, roughness: 0.92 }), cx, -16.5, -0.105, false))
      add(scatola(lung, 0.16, 1.6, marcia, cx, -12.5, -0.1, false))
      add(scatola(lung, 0.16, 1.6, marcia, cx, -20.5, -0.1, false))
    }
    const righe = new T.InstancedMesh(new T.BoxGeometry(1.6, 0.012, 0.14), bianco, 140)
    const m = new T.Matrix4()
    let k = 0
    for (let x = 47.5; x < 100 && k < 70; x += 3.2) { m.setPosition(V(x, -16.5, 0.002)); righe.setMatrixAt(k++, m) }
    for (let x = -43.5; x > -62 && k < 140; x -= 3.2) { m.setPosition(V(x, -16.5, 0.002)); righe.setMatrixAt(k++, m) }
    righe.count = k
    add(righe)
  }
  // passi carrai: una piastra d'asfalto sopra il marciapiede dove le auto e i camion entrano
  const carraio = (x0, x1, nord) => {
    const y = nord ? -12.5 : -20.5
    add(scatola(x1 - x0, 0.2, 1.7, mat(0x4a4a4e, 0.92), (x0 + x1) / 2, y, -0.1, false))
  }

  // ---------- edifici ----------
  const tonoTetto = 0x8d9092
  function facce(base, w, d, tetto) {
    const a = matT(ripeti(base, d / 2.2, 1), 0.8)
    const b = matT(ripeti(base, w / 2.2, 1), 0.8)
    return [a, a, tetto, tetto, b, b]
  }
  function edificio({ nome, x0, y0, x1, y1, h, col }) {
    const w = x1 - x0, d = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    occupa(nome, x0, y0, x1, y1)
    const roofM = mat(tonoTetto, 0.85)
    add(scatola(w + 0.1, 1.1, d + 0.1, mat(0x9d9a92, 0.9), cx, cy, 0))
    const hv = h - 1.1 - 2
    add(scatolaM(w, hv, d, facce(lamiera(col), w, d, roofM), cx, cy, 1.1))
    const vm = (b) => matT(ripeti(vetrata, b / 4, 1), 0.5)
    const va = vm(d), vb = vm(w)
    add(scatolaM(w, 2, d, [va, va, roofM, roofM, vb, vb], cx, cy, 1.1 + hv))
    add(scatola(w + 0.4, 0.4, d + 0.4, mat(0xc4c4c2, 0.8), cx, cy, h))
    return { w, d, cx, cy, tetto: h + 0.4 }
  }
  // portone con serranda, due paraurti e una lampada; faccia: 'S' 'N' 'E' 'O'
  function portone(e, faccia, pos, larg = 3.2, alto = 3.4, banchina = true) {
    const { x0, y0, x1, y1 } = e
    const horiz = faccia === 'S' || faccia === 'N'
    const px = horiz ? pos : faccia === 'E' ? x1 + 0.08 : x0 - 0.08
    const py = !horiz ? pos : faccia === 'N' ? y1 + 0.08 : y0 - 0.08
    const t = ripeti(rullo, 1, alto / 2)
    const porta = scatola(horiz ? larg : 0.14, alto, horiz ? 0.14 : larg, matT(t, 0.6), px, py, 0.1)
    add(porta)
    const cornice = mat(0x555a5e, 0.7)
    add(scatola(horiz ? larg + 0.3 : 0.1, alto + 0.2, horiz ? 0.1 : larg + 0.3, cornice, px + (faccia === 'E' ? -0.03 : faccia === 'O' ? 0.03 : 0), py + (faccia === 'N' ? -0.03 : faccia === 'S' ? 0.03 : 0), 0.05))
    if (!banchina) return
    const nero = mat(0x1f2124, 0.9)
    const fuori = faccia === 'E' || faccia === 'N' ? 1 : -1
    for (const s of [-1, 1]) {
      const bx = horiz ? px + s * (larg / 2 - 0.2) : px + fuori * 0.35
      const by = horiz ? py + fuori * 0.35 : py + s * (larg / 2 - 0.2)
      add(scatola(0.25, 0.5, 0.25, nero, bx, by, 1.0))
    }
    add(scatola(horiz ? 0.4 : 0.1, 0.25, horiz ? 0.1 : 0.4, mat(0xe8b62a, 0.6), horiz ? px : px + fuori * 0.1, horiz ? py + fuori * 0.1 : py, alto + 0.3))
  }
  function targa(e, faccia, pos, z, testo) {
    const t = texCartello((c) => {
      c.fillStyle = '#34383d'; c.beginPath(); c.roundRect(4, 4, 120, 120, 14); c.fill()
      c.fillStyle = '#ece8dc'; c.font = '800 84px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, 64, 70)
    })
    const o = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), new T.MeshBasicMaterial({ map: t }))
    const horiz = faccia === 'S' || faccia === 'N'
    const px = horiz ? pos : faccia === 'E' ? e.x1 + 0.13 : e.x0 - 0.13
    const py = !horiz ? pos : faccia === 'N' ? e.y1 + 0.13 : e.y0 - 0.13
    o.position.copy(V(px, py, z))
    o.rotation.y = faccia === 'N' ? Math.PI : faccia === 'S' ? 0 : faccia === 'E' ? Math.PI / 2 : -Math.PI / 2
    add(o)
  }
  // tetto a denti di sega (shed) con vetrate sul lato verticale; i denti salgono verso nord
  function shed(x0, y0, x1, y1, z, passo = 6, alt = 1.7) {
    const w = x1 - x0
    const n = Math.max(1, Math.floor((y1 - y0) / passo))
    const forma = new T.Shape()
    forma.moveTo(0, 0); forma.lineTo(passo, 0); forma.lineTo(passo, alt); forma.closePath()
    const geo = new T.ExtrudeGeometry(forma, { depth: w, bevelEnabled: false })
    geo.rotateY(Math.PI / 2)
    const mt = mat(0x7d8084, 0.8)
    const vetro = mat(0x86a3b3, 0.35, 0.1)
    for (let i = 0; i < n; i++) {
      const o = new T.Mesh(geo, mt)
      o.position.copy(V(x0, y0 + i * passo, z))
      o.castShadow = true
      add(o)
      add(scatola(w - 0.4, alt - 0.25, 0.06, vetro, (x0 + x1) / 2, y0 + i * passo + passo + 0.02, z + 0.1, false))
    }
  }
  const condizionatore = (x, y, z) => {
    add(scatola(1.7, 0.9, 1.2, mat(0xb4b2ab, 0.7), x, y, z))
    const v = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.06, 14), mat(0x2c2f33, 0.7))
    v.position.copy(V(x, y, z + 0.93))
    add(v)
  }
  const sfiato = (x, y, z) => {
    const c = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.9, 12), mat(0xa9a59c, 0.6, 0.3))
    c.position.copy(V(x, y, z + 0.45))
    const t = new T.Mesh(new T.ConeGeometry(0.42, 0.28, 12), mat(0x7d8a91, 0.6, 0.3))
    t.position.copy(V(x, y, z + 1.04))
    c.castShadow = t.castShadow = true
    add(c, t)
  }
  const lucernario = (x, y, z, w = 3, d = 1.8) => add(scatola(w, 0.4, d, mat(0x9ec4d8, 0.35, 0.1), x, y, z))

  // ---------- camini con il fumo ----------
  const fumi = []
  function ciminiera(x, y, z, alto = 9) {
    const c = new T.Mesh(new T.CylinderGeometry(0.5, 0.75, alto, 16), mat(0xb5614a, 0.85))
    c.position.copy(V(x, y, z + alto / 2))
    c.castShadow = true
    const anello = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 0.3, 16), mat(0x34343a, 0.8))
    anello.position.copy(V(x, y, z + alto - 0.4))
    add(c, anello)
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(new T.IcosahedronGeometry(0.7, 1), mat(0xd9d5cc, 1))
      m.userData.vivo = true // si muove: non si unisce agli altri pezzi
      add(m)
      fumi.push({ m, t: i / 6, x, y, z: z + alto })
    }
  }

  // ---------- alberi e siepi (con il loro ingombro) ----------
  function alberello(x, y, s = 1) {
    occupa('albero', x - 0.9 * s, y - 0.9 * s, x + 0.9 * s, y + 0.9 * s)
    albero(x + off[0], y + off[1], s) // alberi e siepi sono a istanze (fuori dal gruppo): lo spostamento si somma qui
  }
  function fila(x0, y0, x1, y1, passo, s = 1) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / passo))
    for (let i = 0; i <= n; i++) alberello(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, s * (0.9 + ((i * 7) % 4) * 0.08))
  }
  function siepeFila(x0, x1, y) {
    occupa('siepe', x0 - 0.5, y - 0.5, x1 + 0.5, y + 0.5)
    siepe(x0 + off[0], x1 + off[0], y + off[1])
  }

  // ---------- recinti ----------
  function recinto(x0, y0, x1, y1, aperture = []) { // aperture: [lato, da, a] lato 'S','N','E','O'
    const palo = mat(0x6e777c, 0.6, 0.4)
    const rete = mat(0x8e979b, 0.7, 0.3)
    const tratto = (ax, ay, bx, by, lato) => {
      const L = Math.hypot(bx - ax, by - ay)
      const segs = []
      let da = 0
      const ap = aperture.filter((a) => a[0] === lato).sort((p, q) => p[1] - q[1])
      for (const [, a, b] of ap) { segs.push([da, a]); da = b }
      segs.push([da, L])
      for (const [s0, s1] of segs) {
        if (s1 - s0 < 0.1) continue
        const dx = (bx - ax) / L, dy = (by - ay) / L
        const sx = ax + dx * s0, sy = ay + dy * s0, ex = ax + dx * s1, ey = ay + dy * s1
        add(scatola(Math.abs(ex - sx) + 0.05, 0.9, Math.abs(ey - sy) + 0.05, rete, (sx + ex) / 2, (sy + ey) / 2, 0.5, false))
        add(scatola(Math.abs(ex - sx) + 0.1, 0.06, Math.abs(ey - sy) + 0.1, palo, (sx + ex) / 2, (sy + ey) / 2, 1.38, false))
        const np = Math.max(1, Math.round((s1 - s0) / 3))
        for (let i = 0; i <= np; i++) add(scatola(0.09, 1.45, 0.09, palo, sx + ((ex - sx) * i) / np, sy + ((ey - sy) * i) / np, 0))
      }
    }
    tratto(x0, y0, x1, y0, 'S'); tratto(x0, y1, x1, y1, 'N'); tratto(x0, y0, x0, y1, 'O'); tratto(x1, y0, x1, y1, 'E')
  }

  // ---------- auto nuove (tutte insieme: pochi oggetti ripetuti) ----------
  const TIPI = {
    berlina: { L: 4.5, W: 1.82, Hs: 0.72, cL: 2.2, cH: 0.52, cO: -0.15, ruote: 0.33 },
    utilitaria: { L: 3.85, W: 1.7, Hs: 0.74, cL: 2.05, cH: 0.58, cO: -0.12, ruote: 0.3 },
    suv: { L: 4.6, W: 1.92, Hs: 0.9, cL: 2.6, cH: 0.62, cO: -0.1, ruote: 0.38 }
  }
  const COLORI = [0xc8d1d6, 0x2f3b4a, 0xb04a45, 0x4b79a8, 0xe8e4da, 0x59606a, 0x6b8f6a, 0xd9ad4a, 0x8a5a7a, 0xd8d3c4, 0x3f4a55, 0xc2703a]
  const famiglie = {}
  const CAP = 150
  function famiglia(nome) {
    if (famiglie[nome]) return famiglie[nome]
    const p = TIPI[nome]
    const b = 0.07
    const scocca = new T.Shape()
    const r = 0.2
    const L = p.L - 2 * b, Hs = p.Hs - 2 * b
    scocca.moveTo(-L / 2 + r, 0); scocca.lineTo(L / 2 - r, 0); scocca.quadraticCurveTo(L / 2, 0, L / 2, r)
    scocca.lineTo(L / 2, Hs - r); scocca.quadraticCurveTo(L / 2, Hs, L / 2 - r, Hs)
    scocca.lineTo(-L / 2 + r, Hs); scocca.quadraticCurveTo(-L / 2, Hs, -L / 2, Hs - r)
    scocca.lineTo(-L / 2, r); scocca.quadraticCurveTo(-L / 2, 0, -L / 2 + r, 0)
    const corpo = new T.ExtrudeGeometry(scocca, { depth: p.W - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 3 })
    corpo.translate(0, p.ruote * 0.7 + b, -(p.W - 2 * b) / 2)
    const y0 = p.ruote * 0.7 + p.Hs
    // abitacolo: trapezio in vetro scuro + tettuccio verniciato
    const cab = new T.Shape()
    const a = p.cL / 2
    cab.moveTo(-a, 0); cab.lineTo(a * 1.02, 0); cab.lineTo(a * 0.55, p.cH); cab.lineTo(-a * 0.78, p.cH); cab.closePath()
    const vetro = new T.ExtrudeGeometry(cab, { depth: p.W * 0.86, bevelEnabled: false })
    vetro.translate(p.cO, y0, -p.W * 0.43)
    const tettuccio = new T.BoxGeometry(a * 1.33, 0.06, p.W * 0.84)
    tettuccio.translate(p.cO - a * 0.115, y0 + p.cH + 0.02, 0)
    const ruota = new T.CylinderGeometry(p.ruote, p.ruote, 0.24, 10)
    ruota.rotateX(Math.PI / 2)
    const fanale = new T.BoxGeometry(0.06, 0.1, p.W * 0.78)
    const f = {
      p, y0, n: 0,
      corpo: new T.InstancedMesh(corpo, new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.45 }), CAP),
      tetto: new T.InstancedMesh(tettuccio, new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.45 }), CAP),
      vetro: new T.InstancedMesh(vetro, new T.MeshStandardMaterial({ color: 0x2b3640, roughness: 0.15, metalness: 0.2 }), CAP),
      ruote: new T.InstancedMesh(ruota, new T.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.9 }), CAP * 4),
      davanti: new T.InstancedMesh(fanale, new T.MeshStandardMaterial({ color: 0xf1ecd8, roughness: 0.3 }), CAP),
      dietro: new T.InstancedMesh(fanale, new T.MeshStandardMaterial({ color: 0xa8302e, roughness: 0.4 }), CAP)
    }
    f.fan = fanale
    for (const k of ['corpo', 'tetto', 'vetro', 'ruote', 'davanti', 'dietro']) { f[k].frustumCulled = false; f[k].castShadow = k !== 'ruote'; f[k].receiveShadow = true; f[k].count = 0; add(f[k]) }
    return (famiglie[nome] = f)
  }
  const _m = new T.Matrix4(), _o = new T.Object3D(), _l = new T.Matrix4(), _c = new T.Color()
  function auto(nome, x, y, rot, colore, z = 0) {
    const f = famiglia(nome)
    if (f.n >= CAP) return
    const p = f.p
    _o.position.copy(V(x, y, z))
    _o.rotation.set(0, rot, 0)
    _o.updateMatrix()
    f.corpo.setMatrixAt(f.n, _o.matrix)
    f.tetto.setMatrixAt(f.n, _o.matrix)
    f.vetro.setMatrixAt(f.n, _o.matrix)
    _c.set(colore)
    f.corpo.setColorAt(f.n, _c)
    f.tetto.setColorAt(f.n, _c)
    // fanali sul davanti (+x) e sul dietro (-x)
    _l.makeTranslation(p.L / 2 + 0.02, f.y0 - p.Hs * 0.45, 0)
    f.davanti.setMatrixAt(f.n, _m.multiplyMatrices(_o.matrix, _l))
    _l.makeTranslation(-p.L / 2 - 0.02, f.y0 - p.Hs * 0.45, 0)
    f.dietro.setMatrixAt(f.n, _m.multiplyMatrices(_o.matrix, _l))
    let k = 0
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      _l.makeTranslation(sx * p.L * 0.31, p.ruote, sz * (p.W / 2 - 0.1))
      f.ruote.setMatrixAt(f.n * 4 + k++, _m.multiplyMatrices(_o.matrix, _l))
    }
    f.n++
    for (const q of ['corpo', 'tetto', 'vetro', 'davanti', 'dietro']) f[q].count = f.n
    f.ruote.count = f.n * 4
    for (const q of ['corpo', 'tetto', 'vetro', 'ruote', 'davanti', 'dietro']) f[q].instanceMatrix.needsUpdate = true
    if (f.corpo.instanceColor) { f.corpo.instanceColor.needsUpdate = true; f.tetto.instanceColor.needsUpdate = true }
  }
  const scegli = (v) => v[Math.floor(Math.random() * v.length)]
  const nuova = (x, y, rot, z = 0) => auto(scegli(['berlina', 'utilitaria', 'suv', 'utilitaria', 'berlina']), x, y, rot, scegli(COLORI), z)

  // ---------- camion fermi e bilico per trasporto auto ----------
  function camionFermo(x, y, ang) {
    const lungo = Math.abs(Math.sin(ang)) < 0.5
    const a = lungo ? 2.45 : 1.3, b = lungo ? 1.3 : 2.45
    occupa('camion fermo', x - a, y - b, x + a, y + b)
    const f = creaCamion()
    f.g.position.copy(V(x, y, 0))
    f.g.rotation.y = ang
    add(f.g)
  }
  function bilico(x, y) { // lungo x, guarda verso est
    const g = new T.Group()
    const telaio = mat(0x3d4247, 0.7, 0.3)
    const cab = mat(0x4f6f94, 0.5, 0.2)
    const ruoteM = mat(0x1d1f22, 0.9)
    const box = (w, h, d, m, px, py, pz) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(px, py + h / 2, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o }
    box(2.4, 2.5, 2.4, cab, 6.7, 0.55, 0)
    box(0.12, 1.0, 2.0, mat(0x2b3640, 0.2), 7.95, 1.6, 0)
    box(6.0, 0.4, 2.2, telaio, 3.6, 0.65, 0)
    for (let i = 0; i < 2; i++) { // due piani di carico
      const zz = 1.0 + i * 1.9
      box(10.6, 0.14, 2.4, telaio, -2.2, zz, 0)
      for (const s of [-1, 1]) box(10.6, 0.5, 0.06, telaio, -2.2, zz + 0.14, s * 1.17)
    }
    for (const s of [-1, 1]) for (const px of [-6.3, -5.2, -4.1]) box(0.1, 3.9, 0.1, telaio, px, 1.0, s * 1.2)
    box(10.6, 0.1, 0.1, telaio, -2.2, 4.9, 1.2); box(10.6, 0.1, 0.1, telaio, -2.2, 4.9, -1.2)
    for (const px of [7, 5.1, -4.2, -5.3, -6.4]) for (const s of [-1, 1]) {
      const w = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.3, 14), ruoteM)
      w.rotation.x = Math.PI / 2
      w.position.set(px, 0.5, s * 1.1)
      g.add(w)
    }
    g.position.copy(V(x, y, 0))
    g.rotation.y = 0
    add(g)
    // auto sul bilico (centro del rimorchio a x-2.2): sopra e sotto
    for (let i = 0; i < 3; i++) {
      auto('utilitaria', x - 4.1 + i * 3.7, y, 0, scegli(COLORI), 1.14)
      auto('berlina', x - 4.1 + i * 3.7, y, 0, scegli(COLORI), 3.04)
    }
  }

  // ---------- piccolo oggetto: lampione da piazzale ----------
  function lampione(x, y, h = 6) {
    const palo = mat(0x7d8a91, 0.5, 0.3)
    const c = new T.Mesh(new T.CylinderGeometry(0.07, 0.09, h, 10), palo)
    c.position.copy(V(x, y, h / 2))
    c.castShadow = true
    add(c, scatola(0.7, 0.12, 0.3, mat(0xefe7d2, 0.4), x, y, h))
  }

  // =====================================================================
  //  LAYOUT
  // =====================================================================
  // --- prati e cemento (macchie piatte sul terreno)
  prato(-62, 14, -42, 60); prato(-62, -10, -42, 14); prato(-62, -60, -42, -24)
  prato(52, 22, 100, 62); prato(-33, 40.5, 40, 70); prato(40, 52, 52, 70)
  spostato(-34, 0, () => prato(-33, 13.2, -10.2, 16.8))
  // (le due strisce di ghiaia dei vecchi terreni da comprare sono tolte: ora ci sono le ali dei freni a nord)
  cementoPiatto(-44, -24, -19.4, -42) // parcheggio dipendenti
  cementoPiatto(-19, -52, 18, -45) // retro della fabbrica auto
  spostato(-34, 0, () => cementoPiatto(-33, -9, -9.5, -11.4)) // fronte della fabbrica di componenti
  spostato(76, 0, () => cementoPiatto(19, -10.3, 34, -1.2)) // piazzale dei container (dietro il luogo 2: i capannoni dei freni stanno tra x 26 e 88)
  // --- vie interne
  spostato(-34, 0, () => asfaltoPiatto(-40.5, -11.6, -33, 40)) // via di servizio a ovest
  asfaltoPiatto(92, -11.6, 103, 52) // viale a nord-est (spostato oltre il luogo 2)
  asfaltoPiatto(103, -9.5, 142, 2) // piazzale di carico a est
  asfaltoPiatto(18, -35.5, 22, -24.5) // uscita auto nuove della fabbrica
  asfaltoPiatto(22, -24.5, 80, -58) // parcheggio auto nuove
  spostato(-34, 0, () => carraio(-40.5, -33, true)); carraio(28, 33, true); carraio(23.5, 27.5, false)
  asfaltoPiatto(27, -11.8, 34, -10.3)

  // --- fabbrica di componenti (ovest) -----------------------------------------
  spostato(-34, 0, () => {
    const e = { nome: 'fabbrica componenti', x0: -33, y0: -9, x1: -9.45, y1: 13, h: 7.5, col: 0x9fb0b8 }
    const r = edificio(e)
    shed(-33, -9, -21, 13, r.tetto, 5.5, 1.7)
    for (const [x, y] of [[-18, -5], [-14.5, -5], [-18, 0], [-14.5, 0], [-18, 7], [-14.5, 7]]) condizionatore(x, y, r.tetto)
    sfiato(-12, 2.5, r.tetto); sfiato(-12, 9, r.tetto); lucernario(-16, 10.5, r.tetto)
    for (const y of [-4, 2, 8]) portone(e, 'O', y)
    targa(e, 'S', -26, 5.4, '1')
    camionFermo(-35.75, -4, Math.PI); camionFermo(-35.75, 8, Math.PI)
    // porta d'ingresso con pensilina verso la via
    portone(e, 'S', -13, 1.6, 2.4, false)
    add(scatola(3.4, 0.14, 1.4, mat(0x4f5559, 0.7), -13, -9.7, 2.8))
  })
  // --- magazzino logistico (nord-ovest) ---------------------------------------
  spostato(-34, 0, () => {
    const e = { nome: 'magazzino logistico', x0: -33, y0: 17, x1: -10, y1: 36, h: 8.5, col: 0xd8d2c0 }
    const r = edificio(e)
    shed(-33, 17, -10, 36, r.tetto, 6, 1.8)
    for (const y of [20, 24, 28, 32]) portone(e, 'O', y)
    targa(e, 'O', 35, 5.4, '2')
    camionFermo(-35.75, 24, Math.PI)
    camionFermo(-35.75, 32, Math.PI)
    sfiato(-14, 20, r.tetto); condizionatore(-14, 28, r.tetto)
  })
  // --- fabbrica delle auto (sud) ---------------------------------------------
  {
    const e = { nome: 'fabbrica auto', x0: -16, y0: -45, x1: 18, y1: -22.8, h: 9, col: 0xb7c2c8 }
    const r = edificio(e)
    shed(-16, -45, -2, -22.8, r.tetto, 5.5, 1.8)
    for (const [x, y] of [[2, -27], [5.5, -27], [9, -27], [12.5, -27], [2, -34], [5.5, -34], [9, -34], [12.5, -34]]) condizionatore(x, y, r.tetto)
    lucernario(8, -40, r.tetto, 6, 2); lucernario(14, -40, r.tetto, 3, 2)
    ciminiera(-9, -30, r.tetto, 9)
    // ingresso a vetri verso la strada e porta grande per le auto finite
    add(scatolaM(8, 3.2, 0.4, [mat(0x9ec4d8, 0.3, 0.1), mat(0x9ec4d8, 0.3, 0.1), mat(0x4f5559, 0.7), mat(0x4f5559, 0.7), mat(0x8fb5c9, 0.25, 0.2), mat(0x8fb5c9, 0.25, 0.2)], 4, -22.6, 0.1))
    add(scatola(9, 0.14, 1.6, mat(0x4f5559, 0.7), 4, -22.2, 3.5))
    targa(e, 'S', -4, 6, '3')
    // portone per le auto finite, con una fila di auto nuove davanti
    const pf = scatola(0.16, 4.2, 6, matT(ripeti(rullo, 1, 2), 0.6), 18.08, -30, 0.1)
    add(pf)
    for (let i = 0; i < 3; i++) nuova(20.2, -27.6 - i * 2.6, Math.PI / 2)
  }
  // --- parcheggio dipendenti (sud-ovest) -------------------------------------
  {
    occupa('parcheggio dipendenti', -44, -42, -19.4, -24)
    recinto(-44, -42, -19.4, -24, [['N', 8.5, 12.5]])
    for (const y of [-27.5, -34.5]) {
      for (let i = 0; i < 9; i++) if (Math.random() < 0.8) nuova(-41.5 + i * 2.6, y, Math.PI / 2 + (Math.random() < 0.5 ? 0 : Math.PI))
    }
    for (let i = 0; i < 9; i++) if (Math.random() < 0.7) nuova(-41.5 + i * 2.6, -39.3, Math.PI / 2)
    for (let k = 0; k <= 9; k++) add(scatola(0.08, 0.01, 5, mat(0xece8dc, 0.6), -42.8 + k * 2.6, -27.8, 0.02, false), scatola(0.08, 0.01, 5, mat(0xece8dc, 0.6), -42.8 + k * 2.6, -34.8, 0.02, false))
    siepeFila(-43, -20.6, -23.2)
  }
  // --- parcheggio delle auto nuove (sud-est) ---------------------------------
  {
    occupa('parcheggio auto nuove', 22, -58, 80, -24.5)
    const bianco = mat(0xece8dc, 0.6)
    recinto(22, -58, 80, -24.5, [['N', 1.5, 5.5]])
    const gruppi = [24, 43.2, 62.4]
    const file = [[-32.2, 0.97], [-37.6, 0.93], [-49, 0.75], [-54.4, 0.5]]
    for (const [yc, riempi] of file) {
      for (const x0 of gruppi) {
        for (let i = 0; i < 6; i++) {
          if (Math.random() < riempi) nuova(x0 + 1.35 + i * 2.7, yc, yc === -32.2 || yc === -49 ? Math.PI / 2 : -Math.PI / 2)
        }
        for (let i = 0; i <= 6; i++) add(scatola(0.08, 0.01, 5.2, bianco, x0 + i * 2.7, yc, 0.02, false))
      }
    }
    // cartello e guardiola all'ingresso
    add(scatola(2.6, 2.4, 2.0, mat(0xcfc7b4, 0.8), 28.2, -26.3, 0))
    add(scatola(3.2, 0.2, 2.6, mat(0x5b6166, 0.7), 28.2, -26.3, 2.4))
    add(scatola(1.2, 1.0, 0.06, mat(0x7fa3b7, 0.3, 0.1), 28.2, -25.28, 0.9, false))
    add(scatola(3.6, 0.1, 0.1, mat(0xece8dc, 0.6), 25.4, -25.4, 1.1), scatola(0.9, 0.1, 0.1, mat(0xb8403a, 0.6), 24.1, -25.4, 1.1))
    add(scatola(0.15, 1.1, 0.15, mat(0x34343a, 0.7), 23.2, -25.4, 0))
    // il bilico che carica auto nuove lungo la corsia davanti
    bilico(46, -27)
    // lampioni
    for (const x of [30, 52, 74]) for (const y of [-40.3, -27.4]) lampione(x, y)
    siepeFila(28.5, 79.5, -23.3)
  }
  // --- piazzale dei container (est) -------------------------------------------
  spostato(76, 0, () => {
    occupa('piazzale container', 19, -10.3, 34, -1.2)
    recinto(19, -10.3, 34, -1.2, [['S', 9, 14]])
    const cols = [0x5f7fa6, 0xc4694e, 0x6aa079, 0xd9b04c, 0x8a7ab0, 0x9aa0a6]
    const nero = mat(0x2f3338, 0.7)
    for (const yc of [-8.8, -5.9]) {
      for (const xc of [22.6, 29]) {
        const alt = 1 + Math.floor(Math.random() * 3)
        for (let p = 0; p < alt; p++) {
          const m = mat(scegli(cols), 0.6, 0.2)
          const c = new T.Group()
          c.add(scatola(6, 2.5, 2.4, m, 0, 0, 0))
          for (let k = -2; k <= 2; k++) c.add(scatola(0.1, 2.4, 2.5, m, k * 1.1, 0, 0.04))
          c.add(scatola(0.05, 2.1, 2.1, nero, 3.0, 0, 0.2))
          c.position.copy(V(xc, yc, p * 2.5))
          add(c)
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      add(scatola(1.2, 0.14, 1.0, mat(0xb08a58, 0.9), 21.2 + i * 1.5, -2, 0))
      for (let q = 0; q < 4 + i * 2; q++) add(scatola(0.55, 0.45, 0.45, mat(q % 2 ? 0xc9a56a : 0xb88f55, 0.9), 20.9 + i * 1.5 + (q % 2) * 0.6, -2.25 + (Math.floor(q / 2) % 2) * 0.5, 0.14 + Math.floor(q / 4) * 0.45))
    }
  })
  // --- deposito di liquidi: silos e cisterne ----------------------------------
  spostato(76, 0, () => {
    occupa('deposito cisterne', 19, 1.5, 35, 15)
    recinto(19, 1.5, 35, 15, [['S', 8, 11]])
    const chiaro = mat(0xdedad2, 0.5, 0.35)
    const cono = mat(0xa9a59c, 0.5, 0.3)
    const acc = mat(0x7d8a91, 0.5, 0.3)
    for (const [x, y] of [[22.4, 5], [22.4, 11.2]]) {
      const s = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 7, 20), chiaro)
      s.position.copy(V(x, y, 3.5))
      const c = new T.Mesh(new T.ConeGeometry(1.7, 1.2, 20), cono)
      c.position.copy(V(x, y, 7.6))
      s.castShadow = c.castShadow = true
      add(s, c, scatola(0.12, 7, 0.5, acc, x + 1.8, y, 0))
    }
    for (const y of [4, 8, 12]) {
      const t = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 6, 18), chiaro)
      t.rotation.z = Math.PI / 2
      t.position.copy(V(29, y, 1.7))
      t.castShadow = true
      add(t, scatola(0.4, 1.2, 1.6, acc, 27, y, 0), scatola(0.4, 1.2, 1.6, acc, 31, y, 0))
    }
    add(scatola(4.4, 0.3, 0.3, acc, 25.7, 7.8, 6.0), scatola(0.3, 0.3, 12, acc, 24.6, 8, 0.6))
    add(scatola(3, 2.4, 2.4, mat(0xcfc7b4, 0.8), 33.2, 12.5, 0), scatola(3.1, 0.15, 2.5, mat(0x8a8782, 0.8), 33.2, 12.5, 2.4))
  })
  // --- verniciatura (est) --------------------------------------------------------
  spostato(60, 0, () => {
    const e = { nome: 'verniciatura', x0: 56, y0: 2, x1: 82, y1: 22, h: 8.5, col: 0x9aa7a2 }
    const r = edificio(e)
    shed(56, 2, 82, 22, r.tetto, 6, 1.8)
    ciminiera(78, 19, r.tetto, 7)
    for (const x of [60, 66, 72]) portone(e, 'S', x)
    targa(e, 'S', 78, 5.4, '4')
    camionFermo(60, -0.75, -Math.PI / 2); camionFermo(72, -0.75, -Math.PI / 2)
    for (const [x, y] of [[62, 8], [66, 8], [70, 8], [62, 14], [66, 14]]) condizionatore(x, y, r.tetto)
  })
  // --- magazzino ricambi (nord) -----------------------------------------------
  spostato(0, 18, () => { // spostato a nord: sotto ci sono le ali dei freni (fino a y 32), con 11 m di spazio
    const e = { nome: 'magazzino ricambi', x0: 2, y0: 25.5, x1: 40, y1: 50, h: 9.5, col: 0xc9b7a0 }
    const r = edificio(e)
    shed(2, 25.5, 22, 50, r.tetto, 6.5, 1.8)
    for (const [x, y] of [[26, 31], [30, 31], [34, 31], [26, 38], [30, 38], [34, 38]]) condizionatore(x, y, r.tetto)
    sfiato(36, 44, r.tetto); lucernario(30, 46, r.tetto, 6, 2)
    ciminiera(37, 28, r.tetto, 6)
    for (const y of [31, 37, 43]) portone(e, 'E', y)
    targa(e, 'E', 48, 6, '5')
    camionFermo(42.75, 31, 0); camionFermo(42.75, 43, 0)
  })
  // --- verde: viali e prati con alberi ------------------------------------------
  spostato(-34, 0, () => fila(-43.5, -8, -43.5, 38, 7, 1.1)) // lungo la via di servizio, lato ovest
  fila(-42, -43.4, -21, -43.4, 3.6, 1) // dietro il parcheggio dipendenti
  spostato(-34, 0, () => fila(-33, 14.9, -11, 14.9, 5.5, 1.1)) // fascia verde tra le due fabbriche
  fila(52.5, 12, 52.5, 46, 6, 1.1) // viale a nord-est
  for (const [x, y, s] of [[58, 30, 1.3], [64, 36, 1.2], [70, 28, 1.4], [76, 40, 1.2], [60, 46, 1.1], [82, 32, 1.3], [88, 24, 1.1], [86, 48, 1.3], [-45, 62, 1.2], [-20, 56, 1.4], [0, 58, 1.2], [20, 54, 1.3], [-52, -48, 1.3], [-50, -30, 1.2], [-56, -38, 1.4]]) alberello(x, y, s)
  spostato(-34, 0, () => siepeFila(-33, -10, -10.2)) // lungo la fabbrica di componenti

  // ---------- la vita: fumo, carrello elevatore ----------
  const elev = { g: carrello(100, -6, 0), t: 0 }
  elev.g.userData.vivo = true
  add(elev.g)
  function muovi(dt) {
    for (const f of fumi) {
      f.t = (f.t + dt * 0.12) % 1
      const q = f.t
      f.m.position.copy(V(f.x + q * 4.5, f.y + q * 1.5, f.z + 0.6 + q * 7))
      f.m.scale.setScalar(Math.max(0.01, (0.5 + q * 1.6) * (1 - q * q)))
    }
    elev.t += dt * 0.15
    const q = (Math.sin(elev.t * Math.PI * 2) + 1) / 2
    elev.g.position.copy(V(31 + q * 5, -3.3, 0))
    elev.g.rotation.y = Math.cos(elev.t * Math.PI * 2) > 0 ? Math.PI : 0
  }
  controllo()
  return { muovi, gruppo }
}
