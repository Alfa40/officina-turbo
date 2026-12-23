// Scena comune degli esempi. Le cose ferme hanno luce e ombre già calcolate da Blender (immagini "luce-*"); la lampada sul
// banco è dal vivo, così i pezzi che si muovono fanno ombra. I riflessi vengono da una foto a 360 gradi del capannone.
import * as T from 'three'
import { GLTFLoader } from './lib/loaders/GLTFLoader.js'
import { MeshoptDecoder } from './lib/libs/meshopt_decoder.mjs'
import { N } from './dati.js'
import { applicaColori } from './colori3d.js'

const CARTELLA = new URL('../modelli/', import.meta.url).href
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder) // le forme dei modelli sono compresse (meshopt)
const immagini = new T.TextureLoader()
const gradi = Math.PI / 180

// parti dei macchinari che stanno in nodi a parte perché girano: si attaccano al corpo del macchinario
export const PARTI = { collaudo: ['collaudo-ruota'], collaudoFreni: ['collaudoFreni-disco'] }
export function creaScena(tela, op = {}) {
  const r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' })
  T.Texture.DEFAULT_ANISOTROPY = Math.min(8, r.capabilities.getMaxAnisotropy()) // le superfici viste di sbieco (pavimento, strisce, strada) restano nitide
  r.toneMapping = T.AgXToneMapping
  r.toneMappingExposure = N.esposizione
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  const scena = new T.Scene()
  scena.background = new T.Color(0x2a2826)
  const camera = new T.PerspectiveCamera(36, 1, op.vicino || 0.05, op.lontano || 12)
  const lampada = new T.SpotLight(0xffd9a0, 1, 4, 59 * gradi, 0.7, 2)
  lampada.castShadow = true
  lampada.shadow.mapSize.set(1024, 1024)
  lampada.shadow.camera.near = 0.3
  lampada.shadow.camera.far = 2.6
  lampada.shadow.bias = -0.0006
  lampada.shadow.normalBias = 0.004
  lampada.shadow.radius = 4
  scena.add(lampada, lampada.target)

  let rapporto = Math.min(devicePixelRatio || 1, 3) // contorni nitidi sui telefoni a 3x; se i fotogrammi calano scende da solo (sotto)
  const misura = () => {
    r.setPixelRatio(rapporto)
    r.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', misura)
  misura()

  // ---------- visuale: ogni inquadratura dice cosa guarda, quanto spazio si deve vedere e da dove ----------
  const vista = { guarda: new T.Vector3(0, 0.95, 0), largo: 1, alto: 1, su: 50, lato: 0 }
  const meta = { guarda: new T.Vector3(0, 0.95, 0), largo: 1, alto: 1, su: 50, lato: 0 }
  const giro = { lato: 0, su: 0, vLato: 0, vSu: 0, zoom: 1, pan: new T.Vector3() }
  const segue = { p: null, peso: 0 } // punto che la camera segue un poco (il pezzo che si trascina, la torcia)
  function inquadra(i, subito) {
    meta.guarda.fromArray(i.guarda)
    for (const k of ['largo', 'alto', 'su', 'lato']) meta[k] = i[k]
    giro.lato = giro.su = 0
    giro.zoom = 1
    giro.pan.set(0, 0, 0)
    segue.p = null
    if (subito) { vista.guarda.copy(meta.guarda); for (const k of ['largo', 'alto', 'su', 'lato']) vista[k] = meta[k] }
  }
  function muoviCamera(dt) {
    const q = 1 - Math.exp(-dt * 4.5)
    const mira = meta.guarda.clone().add(giro.pan)
    if (segue.p) mira.lerp(segue.p, segue.peso)
    vista.guarda.lerp(mira, q)
    vista.largo += (meta.largo - vista.largo) * q
    vista.alto += (meta.alto - vista.alto) * q
    vista.su += (T.MathUtils.clamp(meta.su + giro.su, 12, 80) - vista.su) * Math.min(1, q * 2)
    vista.lato += (meta.lato + giro.lato - vista.lato) * Math.min(1, q * 2)
    const v = Math.tan((camera.fov / 2) * gradi)
    const d = (Math.max(vista.largo / (2 * v * camera.aspect), vista.alto / (2 * v))) * giro.zoom
    const a = vista.lato * gradi
    const s = vista.su * gradi
    camera.position.set(vista.guarda.x + d * Math.sin(a) * Math.cos(s), vista.guarda.y + d * Math.sin(s), vista.guarda.z + d * Math.cos(a) * Math.cos(s))
    camera.lookAt(vista.guarda)
    camera.updateMatrixWorld()
  }
  // trascinando sullo sfondo si gira attorno, entro i muri
  function gira(dx, dy, limiti = { lato: 38, su: 24 }) {
    giro.lato = T.MathUtils.clamp(giro.lato - dx * 0.28, -limiti.lato, limiti.lato)
    giro.su = T.MathUtils.clamp(giro.su + dy * 0.2, -limiti.su, limiti.su)
  }

  // due dita: avvicinare/allontanare, spostare la vista, girare attorno (la vista torna sola al passo dopo)
  const zoom = (fattore) => { giro.zoom = T.MathUtils.clamp(giro.zoom / fattore, 0.55, 1.6) }
  function scorri(dx, dy) {
    const a = vista.lato * gradi
    const k = (Math.max(vista.largo, vista.alto) * giro.zoom) / innerHeight
    giro.pan.x -= (dx * Math.cos(a) + dy * Math.sin(a)) * k
    giro.pan.z -= (-dx * Math.sin(a) + dy * Math.cos(a)) * k
    const max = Math.max(vista.largo, vista.alto) * 0.7
    if (giro.pan.length() > max) giro.pan.setLength(max)
  }
  const ruotaVista = (gradiDelta) => { giro.lato = T.MathUtils.clamp(giro.lato + gradiDelta, -40, 40) }
  const segui = (p, peso = 0.4) => { segue.p = p; segue.peso = peso }

  // ---------- dal dito alla scena ----------
  const raggio = new T.Raycaster()
  const punto2 = new T.Vector2()
  const piano = new T.Plane()
  const normale = new T.Vector3()
  function sulPiano(x, y, asse, quota, esce = new T.Vector3()) {
    punto2.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
    raggio.setFromCamera(punto2, camera)
    piano.setComponents(asse === 'x' ? 1 : 0, asse === 'y' ? 1 : 0, asse === 'z' ? 1 : 0, -quota)
    return raggio.ray.intersectPlane(piano, esce)
  }
  const aSchermo = (p) => {
    normale.copy(p).project(camera)
    return { x: ((normale.x + 1) / 2) * innerWidth, y: ((1 - normale.y) / 2) * innerHeight }
  }

  // ---------- ciclo unico; si ferma quando la pagina è nascosta ----------
  let prima = 0
  let conto = 0
  let somma = 0
  let ogni = () => {}
  const stato = { fps: 0, rapporto: () => rapporto }
  function passo(ora) {
    if (document.hidden) { prima = 0; return }
    requestAnimationFrame(passo)
    const vero = prima ? (ora - prima) / 1000 : 0.016
    const dt = Math.min(0.05, vero)
    prima = ora
    somma += vero
    if (++conto === 60) {
      stato.fps = Math.round(60 / somma)
      conto = somma = 0
      // telefono in difficoltà: meno punti, stessa scena
      if (stato.fps < 42 && rapporto > 1) { rapporto = Math.max(1, rapporto - (stato.fps < 30 ? 0.5 : 0.25)); misura() }
    }
    ogni(dt)
    muoviCamera(dt)
    r.render(scena, camera)
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(passo) })
  const avvia = (f) => { ogni = f; requestAnimationFrame(passo) }

  function riflessi(buf) {
    const b = new Uint8Array(buf)
    const w = 512
    const h = 256
    const d = new Uint16Array(w * h * 4)
    const uno = T.DataUtils.toHalfFloat(1)
    for (let i = 0; i < w * h; i++) {
      const e = Math.pow(2, b[i * 4 + 3] - 128) / 255
      for (let k = 0; k < 3; k++) d[i * 4 + k] = T.DataUtils.toHalfFloat(b[i * 4 + k] * e)
      d[i * 4 + 3] = uno
    }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.HalfFloatType)
    t.mapping = T.EquirectangularReflectionMapping
    t.minFilter = t.magFilter = T.LinearFilter
    t.needsUpdate = true
    const p = new T.PMREMGenerator(r)
    const env = p.fromEquirectangular(t).texture
    t.dispose()
    p.dispose()
    return env
  }

  // materiale delle cose ferme: luce calcolata da Blender + riflessi, attenuati dove c'è poca luce
  function conLuce(m, mappa, massimo) {
    m.lightMap = mappa
    m.lightMapIntensity = massimo * Math.PI
    m.vertexColors = false
    m.onBeforeCompile = (s) => {
      const pezzo = T.ShaderChunk.lights_fragment_maps
        .replace('lightMapTexel.rgb * lightMapIntensity', 'lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity')
        .replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/, '')
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `${pezzo}
        #if defined( USE_LIGHTMAP ) && defined( RE_IndirectSpecular )
          radiance *= smoothstep( 0.0, 1.6, dot( lightMapIrradiance, vec3( 0.333 ) ) );
        #endif`)
    }
    m.customProgramCacheKey = () => 'luce-ferma'
  }

  const ogniMaglia = (o, f) => o.traverse((x) => { if (x.isMesh) f(x) })

  async function caricaStile(s, avanza = () => {}) {
    let fatti = 0
    const conta = (p) => p.then((v) => { avanza(++fatti / 8); return v })
    const [fermi, mobili, banco, stanza, intorno, buf, misure] = await Promise.all([
      conta(gltf.loadAsync(`${CARTELLA}fermi-${s}.glb`)), conta(gltf.loadAsync(`${CARTELLA}mobili-${s}.glb`)),
      conta(immagini.loadAsync(`${CARTELLA}luce-banco-${s}.webp`)), conta(immagini.loadAsync(`${CARTELLA}luce-stanza-${s}.webp`)),
      conta(immagini.loadAsync(`${CARTELLA}luce-intorno-${s}.webp`)),
      conta(prendi(`riflessi-${s}.bin`, 'arrayBuffer')), conta(prendi(`misure-${s}.json`, 'json'))
    ])
    applicaColori(fermi.scene)
    applicaColori(mobili.scene)
    const env = riflessi(buf)
    const mappe = { banco, stanza, intorno }
    const nitido = Math.min(8, r.capabilities.getMaxAnisotropy())
    const nodi = { banco: ['banco'], stanza: ['stanza'], intorno: ['intorno', 'lampada'] }
    for (const k of Object.keys(mappe)) {
      mappe[k].flipY = false
      mappe[k].channel = 1
      mappe[k].colorSpace = T.NoColorSpace
      const visti = new Map()
      for (const n of nodi[k]) ogniMaglia(fermi.scene.getObjectByName(n), (x) => {
        if (!visti.has(x.material)) {
          const m = x.material.clone()
          conLuce(m, mappe[k], misure.luce[k])
          if (m.map) m.map.anisotropy = nitido
          visti.set(x.material, m)
        }
        x.material = visti.get(x.material)
        x.receiveShadow = true
        x.castShadow = k === 'banco'
      })
    }
    const pezzi = {}
    for (const o of [...mobili.scene.children]) {
      // il modello ha già una sua misura e posizione: lo si muove da un contenitore
      pezzi[o.name] = new T.Group().add(o)
      ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = true })
    }
    return { nome: s, fermi: fermi.scene, pezzi, env, misure }
  }

  // capannone visto dall'alto: cose ferme con la luce di Blender, cose che si muovono a parte
  const prendi = (f, tipo) => fetch(CARTELLA + f).then((x) => { if (!x.ok) throw new Error(f); return x[tipo]() })
  async function caricaZona(avanza = () => {}, aggiungi = true) {
    let fatti = 0
    const conta = (p) => p.then((v) => { avanza(++fatti / 16); return v })
    // anche i modelli che si aggiungono dopo si scaricano subito, tutti insieme (se uno manca il gioco parte lo stesso)
    const dopo = Object.fromEntries(['zona-arredi2.glb', 'macchine-vere.glb', 'macchine-nuove.glb', 'aspetti-nuovi.glb'].map((f) => {
      const p = conta(gltf.loadAsync(`${CARTELLA}${f}`))
      p.catch(() => {})
      return [f, p]
    }))
    const nomi = ['arredi', 'capannone', 'terreno', 'espansioni', 'capannone2', 'terreno2'] // 2 = il luogo dei freni (disegnato piu' a est, si rimette al suo posto sotto)
    const [fermi, cose, arredi, aspetti, buf, misure, ...luci] = await Promise.all([
      conta(gltf.loadAsync(`${CARTELLA}zona-fermi.glb`)), conta(gltf.loadAsync(`${CARTELLA}zona-cose.glb`)), conta(gltf.loadAsync(`${CARTELLA}zona-arredi.glb`)),
      conta(gltf.loadAsync(`${CARTELLA}aspetti.glb`)),
      conta(prendi('riflessi-zona.bin', 'arrayBuffer')), conta(prendi('misure-zona.json', 'json')),
      ...nomi.map((k) => conta(immagini.loadAsync(`${CARTELLA}luce-${k}.webp`)))])
    applicaColori(fermi.scene)
    applicaColori(cose.scene)
    applicaColori(arredi.scene)
    const env = riflessi(buf)
    const nitido = Math.min(8, r.capabilities.getMaxAnisotropy())
    nomi.forEach((k, i) => {
      const mappa = luci[i]
      mappa.flipY = false
      mappa.channel = 1
      mappa.colorSpace = T.NoColorSpace
      const visti = new Map()
      // le espansioni (muri che si spostano, pavimenti, recinti) sono più pezzi con una luce sola
      const radici = k === 'espansioni' ? misure.espansioni.map((n) => fermi.scene.getObjectByName(n)) : [fermi.scene.getObjectByName(k)]
      for (const radice of radici) ogniMaglia(radice, (x) => {
        if (!visti.has(x.material)) {
          const m = x.material.clone()
          conLuce(m, mappa, misure.luce[k])
          if (m.map) m.map.anisotropy = nitido
          visti.set(x.material, m)
        }
        x.material = visti.get(x.material)
        x.receiveShadow = x.castShadow = true
      })
    })
    const pezzi = {}
    for (const o of [...cose.scene.children]) {
      ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = true })
      // i pezzi dell'operaio stanno sulle giunture: restano come sono; gli altri si muovono da un contenitore
      pezzi[o.name] = o.name.startsWith('op-') ? o : new T.Group().add(o)
    }
    // arredi spostabili (con le immagini dei materiali): stanno a parte come le cose che si muovono
    for (const o of [...arredi.scene.children]) {
      ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = true })
      pezzi[o.name] = new T.Group().add(o)
    }
    // arredi del luogo 2 (freni): stesse impronte, forme moderne; nome "luogo2-<arredo>"
    try {
      const nuovi = await dopo['zona-arredi2.glb']
      applicaColori(nuovi.scene)
      for (const o of [...nuovi.scene.children]) {
        ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = true })
        pezzi[o.name] = new T.Group().add(o)
      }
    } catch { /* senza il file gli arredi restano uguali nei due luoghi */ }
    // macchinari fedeli alla realtà (macchine_vere.py): prendono il posto di quelli semplici con lo stesso nome
    try {
      const vere = await dopo['macchine-vere.glb']
      applicaColori(vere.scene)
      for (const o of [...vere.scene.children]) {
        ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = true })
        pezzi[o.name] = new T.Group().add(o)
      }
    } catch { /* senza il file restano i modelli di zona-cose.glb */ }
    // macchinari del collaudo, dei freni e della pinza (macchine_nuove.py) e i loro aspetti
    for (const file of ['macchine-nuove.glb', 'aspetti-nuovi.glb']) {
      try {
        const nuovi = await dopo[file]
        applicaColori(nuovi.scene)
        for (const o of [...nuovi.scene.children]) {
          if (file.startsWith('aspetti')) { aspetti.scene.add(o); continue }
          ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = true })
          pezzi[o.name] = new T.Group().add(o)
        }
      } catch (e) { console.warn(file, e) }
    }
    // aspetti dei macchinari (livelli 5, 10, 15): un nodo "<macchinario>-<2|3|4>" per stadio, in un contenitore a parte
    const asp = {}
    for (const o of [...aspetti.scene.children]) {
      ogniMaglia(o, (x) => { x.castShadow = x.receiveShadow = false })
      asp[o.name] = o
    }
    if (aggiungi) { scena.environment = env; scena.add(fermi.scene) }
    const exp = Object.fromEntries(misure.espansioni.map((n) => [n, fermi.scene.getObjectByName(n)]))
    // il luogo 2 e' disegnato luogoDX metri a est per non toccare il luogo 1 (luce cotta separata): qui torna sulle stesse coordinate
    if (misure.luogoDX) {
      const del2 = ['capannone2', 'terreno2', ...misure.terreni.filter((t) => t.luogo === 2).flatMap((t) => ['pav-', 'muro-', 'recinto-'].map((p) => p + t.id))]
      for (const n of del2) { const o = fermi.scene.getObjectByName(n); if (o) { o.position.x -= misure.luogoDX; o.visible = false } } // li mostra il gioco quando si va nel luogo 2
    }
    return { fermi: fermi.scene, pezzi, misure, exp, env, aspetti: asp }
  }

  // dove: il gruppo in cui mettere le cose ferme (di solito la scena stessa)
  function usaStile(st, dove = scena) {
    scena.environment = st.env
    lampada.position.fromArray(st.misure.lampada)
    lampada.position.y -= 0.07
    lampada.target.position.set(st.misure.lampada[0], 0, st.misure.lampada[2])
    lampada.intensity = st.misure.forzaLampada
    dove.add(st.fermi)
  }

  return { T, r, scena, camera, vista, meta, giro, stato, lampada, conLuce, riflessi, prendi, caricaZona, inquadra, gira, zoom, scorri, ruotaVista, segui, sulPiano, aSchermo, avvia, caricaStile, usaStile, ogniMaglia }
}

// ombra morbida di contatto sotto un pezzo appoggiato
export function ombraContatto(raggio, forza = 0.55) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  const g = x.createRadialGradient(64, 64, 20, 64, 64, 64)
  g.addColorStop(0, `rgba(0,0,0,${forza})`)
  g.addColorStop(0.62, `rgba(0,0,0,${forza * 0.75})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  const m = new T.Mesh(new T.PlaneGeometry(raggio * 2, raggio * 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.renderOrder = 1
  return m
}
