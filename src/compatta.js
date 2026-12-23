// Ottimizzazione (21/12/2026): stesso aspetto, molti meno disegni.
// compatta: le parti ferme di un modello con lo stesso materiale diventano una sola. Restano a parte quelle che si muovono.
// creaIstanze: tutti i quadretti dei rulli uguali si disegnano in un colpo solo.
import * as T from 'three'

// in numeri veri (i modelli compressi usano numeri interi, che non si possono spostare senza rovinarli)
function inChiaro(a) {
  const d = new Float32Array(a.count * a.itemSize)
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) d[i * a.itemSize + k] = a.getComponent(i, k)
  return new T.BufferAttribute(d, a.itemSize)
}

function unisci(maglie, inverso) {
  const nomi = Object.keys(maglie[0].geometry.attributes)
  const parti = maglie.map((x) => {
    const g = new T.BufferGeometry()
    for (const k of nomi) g.setAttribute(k, inChiaro(x.geometry.attributes[k]))
    const n = g.attributes.position.count
    g.setIndex(x.geometry.index ? Array.from(x.geometry.index.array) : Array.from({ length: n }, (_, i) => i))
    const dove = new T.Matrix4().multiplyMatrices(inverso, x.matrixWorld)
    g.applyMatrix4(dove)
    if (dove.determinant() < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]] } // parte specchiata
    return g
  })
  const tutto = new T.BufferGeometry()
  for (const k of nomi) {
    const lati = parti[0].attributes[k].itemSize
    const d = new Float32Array(parti.reduce((a, g) => a + g.attributes[k].array.length, 0))
    let da = 0
    for (const g of parti) { d.set(g.attributes[k].array, da); da += g.attributes[k].array.length }
    tutto.setAttribute(k, new T.BufferAttribute(d, lati))
  }
  const indici = []
  let prima = 0
  for (const g of parti) { for (const i of g.index.array) indici.push(i + prima); prima += g.attributes.position.count }
  tutto.setIndex(indici)
  tutto.computeBoundingSphere()
  return tutto
}

// le tinte unite (senza immagini né luce propria) si sommano anche se il colore è diverso: il colore passa nei punti.
// Restano a parte le luci di stato e i cerchi, che il gioco ricolora.
const condivisi = new Map()
const tintaUnita = (m) => m.type === 'MeshStandardMaterial' && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.aoMap && !m.emissiveMap && !m.alphaMap && !m.lightMap && !m.transparent && !m.alphaTest && !m.vertexColors && m.emissive.getHex() === 0 && !/Stato|cerchio/i.test(m.name)
const comune = (m) => `${m.roughness.toFixed(1)}|${m.metalness.toFixed(1)}|${m.side}|${m.flatShading}|${m.envMapIntensity}`
function materialeComune(m) {
  const k = comune(m)
  if (!condivisi.has(k)) {
    const u = m.clone()
    Object.assign(u, { name: '', vertexColors: true, roughness: Number(m.roughness.toFixed(1)), metalness: Number(m.metalness.toFixed(1)) })
    u.color.setRGB(1, 1, 1)
    condivisi.set(k, u)
  }
  return condivisi.get(k)
}
function colorata(x) {
  const g = x.geometry.clone()
  const c = x.material.color
  const n = g.attributes.position.count
  const d = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) d.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new T.BufferAttribute(d, 3))
  return g
}

// perni: nomi dei nodi che il gioco muove (giunture degli operai, ruota e disco in prova)
export function compatta(radice, perni = []) {
  radice.updateMatrixWorld(true)
  const nodi = [radice]
  radice.traverse((x) => { if (x !== radice && perni.includes(x.name)) nodi.push(x) })
  const lavori = nodi.map((perno) => {
    const gruppi = new Map()
    const cerca = (o) => {
      for (const x of o.children) {
        if (nodi.includes(x)) continue
        if (x.isMesh && !x.isSkinnedMesh && !x.isInstancedMesh && x.visible && !Array.isArray(x.material) && !x.children.length && !Object.keys(x.geometry.morphAttributes).length) {
          const unita = tintaUnita(x.material)
          const nomi = Object.keys(x.geometry.attributes).filter((a) => !(unita && ['color', 'uv', 'uv1', 'tangent'].includes(a))).sort()
          const k = [unita ? comune(x.material) : x.material.uuid, x.castShadow, x.receiveShadow, nomi].join()
          if (!gruppi.has(k)) gruppi.set(k, [])
          gruppi.get(k).push(x)
        } else cerca(x)
      }
    }
    cerca(perno)
    return [perno, [...gruppi.values()].filter((g) => g.length > 1)]
  })
  for (const [perno, gruppi] of lavori) {
    const inverso = perno.matrixWorld.clone().invert()
    for (const g of gruppi) {
      let materiale = g[0].material
      let pezzi = g
      if (tintaUnita(materiale) && g.some((x) => x.material !== materiale)) {
        pezzi = g.map((x) => ({ geometry: colorata(x), matrixWorld: x.matrixWorld }))
        for (const p of pezzi) for (const a of ['uv', 'uv1', 'tangent']) p.geometry.deleteAttribute(a)
        materiale = materialeComune(materiale)
      }
      const una = new T.Mesh(unisci(pezzi, inverso), materiale)
      una.castShadow = g[0].castShadow
      una.receiveShadow = g[0].receiveShadow
      for (const x of g) x.removeFromParent()
      perno.add(una)
    }
  }
  // le parti minuscole (viti, bottoni, dita) non fanno ombra: da questa distanza non si vede e costava un disegno ciascuna
  radice.traverse((x) => {
    if (!x.isMesh) return
    x.geometry.computeBoundingSphere()
    if (x.geometry.boundingSphere.radius * x.getWorldScale(new T.Vector3()).x < OMBRA_DA) x.castShadow = false
  })
}
const OMBRA_DA = 0.09 // raggio in metri (prima della scala del macchinario)

// gli oggetti della scena con userData.tipo fra "tipi" restano (nascosti) e si disegnano insieme; si rifà solo quando cambiano
export function creaIstanze(scena, tipi) {
  const gruppo = new T.Group()
  scena.add(gruppo)
  let firma = ''
  return () => {
    const miei = scena.children.filter((o) => tipi.includes(o.userData.tipo))
    let ora = ''
    for (const o of miei) { ora += `${o.id},${o.position.x.toFixed(2)},${o.position.z.toFixed(2)},${o.rotation.y.toFixed(2)};`; o.visible = false } // i tavolini si spostano
    if (ora === firma) return
    firma = ora
    for (const x of gruppo.children) x.dispose()
    gruppo.clear()
    for (const t of tipi) {
      const quelli = miei.filter((o) => o.userData.tipo === t)
      if (!quelli.length) continue
      for (const o of quelli) o.updateMatrixWorld(true)
      const parti = []
      quelli[0].traverse((x) => { if (x.isMesh) parti.push(x) })
      const altri = quelli.map((o) => { const l = []; o.traverse((x) => { if (x.isMesh) l.push(x) }); return l })
      parti.forEach((p, i) => {
        const una = new T.InstancedMesh(p.geometry, p.material, quelli.length)
        altri.forEach((l, k) => una.setMatrixAt(k, l[i].matrixWorld))
        una.castShadow = p.castShadow
        una.receiveShadow = p.receiveShadow
        una.computeBoundingSphere()
        gruppo.add(una)
      })
    }
  }
}

// Gli operai sono tutti uguali: ogni parte (testa, braccio...) si disegna in un colpo solo per tutti (23/12/2026).
// radici: i gruppi degli operai; si usa solo il corpo (il primo figlio): il pezzo portato in mano resta com'è.
export function creaSquadre(scena) {
  const gruppo = new T.Group()
  scena.add(gruppo)
  const note = new WeakMap() // corpo → le sue parti
  const squadre = new Map() // parte uguale → { una: InstancedMesh, n }
  function partiDi(corpo) {
    let l = note.get(corpo)
    if (l) return l
    l = []
    const cerca = (o, visto) => {
      visto = visto && o.visible
      if (o.isMesh && visto) l.push(o)
      for (const x of o.children) cerca(x, visto)
    }
    cerca(corpo, true)
    for (const x of l) x.visible = false // le disegnano le istanze
    note.set(corpo, l)
    return l
  }
  const acceso = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true }
  return (radici) => {
    for (const s of squadre.values()) s.n = 0
    for (const r of radici) {
      const parti = partiDi(r.children[0])
      if (!acceso(r)) continue
      r.updateMatrixWorld(true)
      for (const p of parti) {
        const k = [p.geometry.id, p.material.id, p.castShadow, p.receiveShadow].join()
        let s = squadre.get(k)
        if (!s || s.n === s.una.instanceMatrix.count) { // nuova, o piena: se ne fa una più grande
          const una = new T.InstancedMesh(p.geometry, p.material, s ? s.n * 2 : 8)
          una.castShadow = p.castShadow
          una.receiveShadow = p.receiveShadow
          una.frustumCulled = false
          if (s) {
            una.instanceMatrix.array.set(s.una.instanceMatrix.array)
            gruppo.remove(s.una)
            s.una.dispose()
            s.una = una
          } else squadre.set(k, (s = { una, n: 0 }))
          gruppo.add(una)
        }
        s.una.setMatrixAt(s.n++, p.matrixWorld)
      }
    }
    for (const s of squadre.values()) { s.una.count = s.n; s.una.visible = s.n > 0; s.una.instanceMatrix.needsUpdate = true }
  }
}
