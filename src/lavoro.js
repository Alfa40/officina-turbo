// Lavoro a mano dentro un macchinario del reparto ruote (tutti tranne smontagomme ed equilibratrice, che usano ruota.js).
// Il macchinario sta nel capannone; il dito fa i gesti di ogni passo: trascinare un pezzo, tenere premuto fino alla zona
// verde, seguire una strada (saldatura, tornio), verniciare passando il dito, toccare i punti da controllare.
// Alla fine le stelle; "Fatto" torna al capannone col pezzo. Numeri in dati.json (mano), testi in lingue/it.json (lavori).
import * as T from 'three'
import { TESTI, N, COLORI } from './dati.js'
import { sveglia, suona } from './suoni.js'
import { creaMano, creaMovimenti, limita, piano } from './aiuti.js'
import { creaGestiVista } from './gesti-vista.js'
import { varianteTieni, varianteSegui, varianteAggancio } from './varia.js'
import { PARTI } from './scena.js'

const $ = (q) => document.querySelector(q)
export const N_PASSI = { pressa: 2, saldatrice: 1, verniciatura: 1, imballo: 2, forno: 2, tornio: 1, gommatrice: 2, rifilatrice: 1, fonderia: 2, rettifica: 1, pastiglie: 2, cottura: 2, montaggio: 4, collaudo: 2, tornioDisco: 2, verniciaDisco: 1, miscelatore: 2, smussatrice: 1, fresaPinza: 2, montaggioPinza: 2, collaudoFreni: 2, imballoFreni: 2 } // passi di ogni macchinario (per la barra)
// Il lavoro a mano nei macchinari come pezzo della scena unica (mano.js).
// ctx: { S (scena con gruppo proprio), amb ({ Z }), opz: { stazioni:[{nome,id}], min }, base, ultimo, votiPrima, segnale, nascondiAiuto, avanti(voti), consegna(n) }
export async function creaLavoro(ctx) {
const C = N.capannone
const H = N.mano
let ramPressa = null // stelo e pressore della pressa: scendono quando si tiene premuto
const TX = TESTI.lavori
const MIN = ctx.opz.min || 0 // stelle chieste dall'ordine in corso: sotto non si può consegnare
const STAZIONI = ctx.opz.stazioni
const NOME = STAZIONI[0].nome
const V = (x, y, z = 0) => new T.Vector3(x, z, -y) // dal disegno di Blender alla scena
const SPAZIO = H.spazio // metri tra un macchinario e il successivo
const spostaX = (i) => (i - (STAZIONI.length - 1) / 2) * SPAZIO
let SCALA = C.macchine[NOME].scala
let OFF = 0 // spostamento del macchinario attuale
let NOME_ORA = NOME
let st = 0 // macchinario attuale della catena
let base = 0 // passi già fatti nei macchinari prima
const rams = []
const corpi = [] // i macchinari in scena, uno per stazione
const P = (x, y, z) => V(H.posto[0] + OFF + x * SCALA, H.posto[1] + y * SCALA, z * SCALA) // punto del macchinario
let sole = null
let versoSole = null
const mov = creaMovimenti()
const S = ctx.S
const Z = ctx.amb.Z
let mano
let passo = null
let k = 0
let voti = []
let PASSI = []
let tempo = 0
let nascondiAiuto = ctx.nascondiAiuto

// ---------- cose in scena ----------
function pezzo(nome, pos, tinta) {
  const o = Z.pezzi[nome].clone()
  if (tinta != null) o.traverse((x) => { if (x.isMesh && /cerchio/.test(x.material.name)) { x.material = x.material.clone(); x.material.color.setHex(tinta) } })
  o.position.copy(pos)
  S.scena.add(o)
  return o
}
const guide = []
function guida(punti, chiusa) { // strada da seguire, sottile e gialla, appena sopra il pezzo
  const g = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(punti, chiusa), punti.length * 2, 0.006, 6, chiusa),
    new T.MeshBasicMaterial({ color: COLORI.segno, toneMapped: false }))
  S.scena.add(g)
  guide.push(g)
  return g
}
function pulisci() { for (const g of guide.splice(0)) S.scena.remove(g); togliTorcia() }
const sulPiano = (p, h) => S.sulPiano(p.x, p.y, 'y', h)
const misura = $('#misura')

// ---------- gesti ----------
// segui: il dito passa lungo la strada (anche più giri); conta quanto resta vicino
function segui(o) {
  const pts = o.punti
  const lung = [0]
  for (let i = 1; i < pts.length; i++) lung.push(lung[i - 1] + pts[i].distanceTo(pts[i - 1]))
  if (o.chiusa) lung.push(lung[lung.length - 1] + pts[0].distanceTo(pts[pts.length - 1]))
  const giro = lung[lung.length - 1]
  const totale = giro * (o.giri || 1)
  const punto = (s) => {
    let q = o.chiusa ? ((s % giro) + giro) % giro : limita(s, 0, giro)
    let i = 1
    while (i < lung.length - 1 && lung[i] < q) i++
    const a = pts[(i - 1) % pts.length]
    const b = pts[i % pts.length]
    return a.clone().lerp(b, (q - lung[i - 1]) / Math.max(1e-6, lung[i] - lung[i - 1]))
  }
  guida(pts, o.chiusa)
  const vs = varianteSegui() // ogni pezzo e' un po' diverso: strada piu' o meno tollerante
  let s = 0
  let errore = 0
  let volte = 0
  let ultimo = 0
  return {
    vista: o.vista,
    mano: () => [punto(s), punto(s + giro * 0.12), punto(s + giro * 0.24)],
    giu(p) { const q = sulPiano(p, o.h); return !!q && q.distanceTo(punto(s)) < H.segui.prendi },
    muovi(p) {
      const q = sulPiano(p, o.h)
      if (!q) return
      // il punto della strada più vicino al dito, poco più avanti di dove si è arrivati
      let meglio = s
      let d = q.distanceTo(punto(s))
      for (let t = s; t <= s + H.segui.avanti; t += 0.005) { const e = q.distanceTo(punto(t)); if (e < d) { d = e; meglio = t } }
      if (d > H.segui.fuori * vs.fuori) return
      if (meglio > s) { errore += d; volte++; s = meglio; S.segui(punto(s), 0.3) } // la camera segue la torcia
      if (s - ultimo > 0.012) { ultimo = s; o.scia?.(punto(s), s / totale); tempo > 0.05 && suona.tic?.() }
      if (s >= totale) fine(limita(1 - (errore / Math.max(1, volte)) / (H.segui.tolleranza * vs.tolleranza) * 0.5, 0, 1))
    },
    su() {},
    anima() {}
  }
}
// tieni: tieni premuto e lascia quando la barra è nella zona verde
function tieni(o) {
  let v = 0
  let giu = false
  const va = varianteTieni(H.tieni) // zona verde in un punto diverso, barra piu' lenta o veloce, a volte si impunta
  let fermo = 0 // secondi che mancano alla fine del rallentamento
  let rallentato = !va.rallenta
  misura.classList.add('si')
  misura.style.setProperty('--da', `${va.verde[0] * 100}%`)
  misura.style.setProperty('--a', `${va.verde[1] * 100}%`)
  const segna = () => misura.style.setProperty('--v', `${Math.min(1, v) * 100}%`)
  segna()
  return {
    vista: o.vista,
    mano: () => [o.dove, o.dove],
    giu() { giu = true; return true },
    muovi() {},
    su() {
      giu = false
      if (v < 0.04) return
      misura.classList.remove('si', 'impunta')
      const [a, b] = va.verde
      const fuori = v < a ? a - v : v > b ? v - b : 0
      fine(limita(1 - fuori * 3, 0, 1))
    },
    anima(dt) {
      if (giu) {
        if (!rallentato && v >= va.rallenta.a) { rallentato = true; fermo = va.rallenta.sec; suona.scappa?.(); misura.classList.add('impunta') }
        if (fermo > 0) { fermo -= dt; if (fermo <= 0) misura.classList.remove('impunta') }
        v = Math.min(1.1, v + dt * va.sale * (fermo > 0 ? va.rallenta.forza : 1))
      }
      segna()
      o.effetto?.(Math.min(1, v), dt)
    }
  }
}
// trascina: porta il pezzo nel punto giusto (si aggancia se è vicino)
function trascina(o) {
  const og = o.oggetto
  const da = og.position.clone()
  const aggancio = H.trascina.aggancio * varianteAggancio()
  let preso = false
  return {
    vista: o.vista,
    mano: () => [og.position.clone(), o.a.clone().setY(og.position.y)], // il pezzo scorre alla sua altezza: la manina indica dove portare il dito
    giu(p) { const q = sulPiano(p, og.position.y); preso = !!q && q.distanceTo(og.position) < H.trascina.prendi; if (preso) suona.prendi?.(); return preso },
    muovi(p) { if (!preso) return; const q = sulPiano(p, og.position.y); if (q) { og.position.set(q.x, og.position.y, q.z); S.segui(og.position, 0.35) } }, // la camera segue il pezzo
    su() {
      if (!preso) return
      preso = false
      const d = Math.hypot(og.position.x - o.a.x, og.position.z - o.a.z)
      if (d > aggancio) { mov.vai(0.3, (q) => og.position.lerp(da, q)); return }
      const via = og.position.clone()
      passo = null
      mov.vai(0.3, (q) => og.position.lerpVectors(via, o.a, piano(q))).then(() => { suona.posa?.(); fine(limita(1 - d / aggancio * 0.4, 0, 1)) })
    },
    anima() {}
  }
}
// copri: si vernicia passando il dito sul cerchio, uno strato dopo l'altro; troppa vernice nello stesso punto cola
function copri(o) {
  const n = H.copri.celle
  const celle = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = ((i + 0.5) / n) * 2 - 1
    const z = ((j + 0.5) / n) * 2 - 1
    if (x * x + z * z <= 1) celle.push({ x: o.centro.x + x * o.r, z: o.centro.z + z * o.r, v: 0 })
  }
  let strato = 0
  let troppo = 0
  let prima = null
  const colori = o.colori.map((c) => new T.Color(c))
  const parte = new T.Color()
  const quale = o.materiale || /cerchio/ // il materiale che si vernicia
  const tinta = (q) => o.oggetto.traverse((x) => { if (x.isMesh && quale.test(x.material.name)) x.material.color.copy(parte).lerp(colori[strato], q) })
  o.oggetto.traverse((x) => { if (x.isMesh && quale.test(x.material.name)) { x.material = x.material.clone(); parte.copy(x.material.color) } })
  const pieno = () => celle.filter((c) => c.v >= 1).length / celle.length
  return {
    vista: o.vista,
    mano: () => [-o.r, o.r].map((x) => new T.Vector3(o.centro.x + x, o.h, o.centro.z)), // all'altezza del piano dove si passa il dito
    giu(p) { const q = sulPiano(p, o.h); return !!q && Math.hypot(q.x - o.centro.x, q.z - o.centro.z) < o.r * 1.4 },
    muovi(p) {
      const q = sulPiano(p, o.h)
      if (!q) return
      // la vernice dipende da quanta strada fa il dito, non da quante volte il telefono lo segnala
      const quanta = H.copri.passata * (prima ? Math.min(1, prima.distanceTo(q) / H.copri.pennello) : 0.5)
      prima = q
      for (const c of celle) {
        if (Math.hypot(c.x - q.x, c.z - q.z) > H.copri.pennello) continue
        if (c.v <= 2 && c.v + quanta > 2) troppo++ // troppe passate nello stesso punto: la vernice cola
        c.v = Math.min(3, c.v + quanta)
      }
      const f = pieno()
      tinta(f)
      $('.passi b').textContent = `${TX[NOME_ORA][k]} ${strato + 1}/${colori.length}`
      if (f >= H.copri.basta) {
        parte.copy(colori[strato])
        strato++
        for (const c of celle) c.v = 0
        suona.bip?.()
        if (strato >= colori.length) fine(limita(1 - troppo / (celle.length * colori.length) * H.copri.cola, 0, 1))
      }
    },
    su() { prima = null },
    anima() {}
  }
}
// tocca: tocca i punti da controllare, uno alla volta
function tocca(o) {
  const segni = o.punti.map((p) => {
    const m = new T.Mesh(new T.RingGeometry(0.03, 0.045, 32), new T.MeshBasicMaterial({ color: COLORI.segno, side: T.DoubleSide, toneMapped: false }))
    m.position.copy(p)
    m.rotation.x = -Math.PI / 2
    S.scena.add(m)
    guide.push(m)
    return m
  })
  let sbagli = 0
  return {
    vista: o.vista,
    mano: () => { const m = segni.find((x) => x.visible); return m ? [m.position.clone(), m.position.clone()] : null },
    giu(p) {
      const m = segni.find((x) => x.visible && Math.hypot(S.aSchermo(x.position).x - p.x, S.aSchermo(x.position).y - p.y) < H.tocca.vicino)
      if (!m) { sbagli++; return true }
      m.visible = false
      suona.bip?.()
      if (segni.every((x) => !x.visible)) fine(limita(1 - sbagli * 0.15, 0, 1))
      return true
    },
    muovi() {},
    su() {},
    anima(dt) { for (const m of segni) m.scale.setScalar(1 + 0.15 * Math.sin(tempo * 5)) ; void dt }
  }
}
const cerchio = (c, r, n = 48) => Array.from({ length: n }, (_, i) => c.clone().add(new T.Vector3(Math.cos((i / n) * Math.PI * 2) * r, 0, -Math.sin((i / n) * Math.PI * 2) * r)))

// ---------- i passi di ogni macchinario (punti nel disegno di Blender del macchinario) ----------
const vicino = (p, largo = 1.3) => ({ guarda: p.toArray(), largo, alto: largo * 1.15, su: 42, lato: 0 })
function passiDi(nome) {
  const R = 0.19 // altezza di un cerchio disteso
  if (nome === 'pressa') {
    const stampo = P(0, -0.05, 0.65)
    const lamiera = pezzo('lamiera-pila', P(-1.25, -0.1, 0.05).setY(stampo.y))
    const premi = stampo.clone().add(new T.Vector3(0, 0.05, 0)) // si tiene premuto sulla lamiera: la pressa scende
    let disco = null
    return [
      () => trascina({ oggetto: lamiera, a: stampo.clone(), vista: vicino(P(-0.4, -0.05, 0.65), 2.8) }),
      () => tieni({ dove: premi, vista: vicino(P(0, -0.05, 0.9), 1.9), effetto(v) {
        if (ramPressa) ramPressa.position.y = -H.pressa.corsa * v
        if (!disco) lamiera.scale.y = Math.max(0.3, 1 - Math.max(0, v - 0.25) * 1.4) // la lamiera si schiaccia sotto il pressore
        if (v > 0.5 && !disco) { S.scena.remove(lamiera); disco = pezzo('cerchio-pila', stampo, 0x6f6a64); suona.metallo?.(); scintille(stampo.clone().add(new T.Vector3(0, 0.12, 0))) }
      } })
    ]
  }
  if (nome === 'saldatrice') {
    const c = P(-0.15, -0.05, 0.92)
    pezzo('cerchio-pila', c, 0x6f6a64)
    const h = c.y + R
    return [() => segui({ punti: cerchio(c.clone().setY(h), 0.2), chiusa: true, h, vista: vicino(c, 1.0), scia: (p) => { cordone(p); scintille(p); muoviTorcia(p) } })]
  }
  if (nome === 'verniciatura') {
    const c = P(0, 0.1, 0.98)
    const o = pezzo('cerchio-pila', c)
    return [() => copri({ oggetto: o, centro: c, r: 0.21, h: c.y + R, colori: H.copri.colori, vista: vicino(c, 1.0) })]
  }
  if (nome === 'imballo') {
    const c = P(-0.075, 0.05, 0.81)
    const ruota = pezzo('ruota-pila', c)
    const h = c.y + 0.2
    return [
      () => tocca({ punti: [0, 2.1, 4.2].map((a) => c.clone().add(new T.Vector3(Math.cos(a) * 0.25, 0.2, Math.sin(a) * 0.25))), vista: vicino(c, 1.1) }),
      () => {
        S.scena.remove(ruota)
        pezzo('scatola-pila', c)
        return segui({ punti: [c.clone().add(new T.Vector3(-0.33, 0.21, 0)), c.clone().add(new T.Vector3(0.33, 0.21, 0))], h, vista: vicino(c, 1.1), scia: (p) => nastro(p) })
      }
    ]
  }
  if (nome === 'forno') {
    const crogiolo = P(0.4, -0.1, 1.05)
    const lingotto = pezzo('lingotto-pila', P(-0.95, -0.3, 0.3).setY(crogiolo.y))
    const stampo = P(0.7, -0.05, 0.66)
    let metallo = null
    return [
      () => trascina({ oggetto: lingotto, a: crogiolo.clone(), vista: vicino(P(-0.3, -0.2, 0.8), 2.6) }),
      () => { S.scena.remove(lingotto); return tieni({ dove: stampo, vista: vicino(stampo, 1.2), effetto(v) {
        if (!metallo) { metallo = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.06, 32), new T.MeshStandardMaterial({ color: 0xd8dadc, metalness: 0.9, roughness: 0.3 })); metallo.position.copy(stampo); S.scena.add(metallo) }
        metallo.scale.y = Math.max(0.01, v)
        metallo.position.y = stampo.y + 0.03 * v
      } }) }
    ]
  }
  if (nome === 'tornio') {
    const c = P(-0.3, -0.05, 0.85) // il cerchio sta sul piatto girevole del tornio
    pezzo('cerchio-pila', c, 0x8d8a84)
    const h = c.y + R
    return [() => segui({ punti: cerchio(c.clone().setY(h), 0.15), chiusa: true, giri: 2, h, vista: vicino(c, 1.0), scia: (p, q) => truciolo(p, q) })]
  }
  // ---------- reparto freni ----------
  if (nome === 'fonderia') { // la ghisa nel forno, poi si cola nello stampo del disco
    const bocca = P(-0.35, 0.05, 1.56)
    const ghisa = pezzo('ghisa-pila', P(-0.8, -0.58, 0).setY(bocca.y))
    const stampo = P(0.7, -0.05, 0.46)
    const r = 0.2 * SCALA
    let metallo = null
    return [
      () => trascina({ oggetto: ghisa, a: bocca.clone(), vista: vicino(P(-0.55, -0.3, 1.0), 2.6) }),
      () => { S.scena.remove(ghisa); return tieni({ dove: stampo, vista: { ...vicino(stampo, 1.5), su: 62 }, effetto(v) {
        if (!metallo) { metallo = new T.Mesh(new T.CylinderGeometry(r, r, 0.05, 32), new T.MeshStandardMaterial({ color: 0xb9552a, metalness: 0.6, roughness: 0.45 })); metallo.position.copy(stampo); S.scena.add(metallo) }
        metallo.scale.y = Math.max(0.01, v)
        metallo.position.y = stampo.y + 0.025 * v
        metallo.material.color.lerp(new T.Color(0x8d9298), 0.02) // si raffredda
      } }) }
    ]
  }
  if (nome === 'rettifica') { // la mola gira sul disco: si segue il cerchio, a più giri
    const c = P(-0.3, -0.1, 0.85)
    pezzo('disco-grezzo', c)
    const h = c.y + 0.06
    return [() => segui({ punti: cerchio(c.clone().setY(h), 0.14), chiusa: true, giri: 2, h, vista: vicino(c, 1.0), scia: (p, q) => { truciolo(p, q); if (Math.random() < 0.4) scintille(p) } })]
  }
  if (nome === 'pastiglie') { // il ferodo sullo stampo, poi la pressa lo schiaccia e escono le pastiglie
    const stampo = P(0, -0.05, 0.64)
    const blocco = pezzo('ferodo-pila', P(-1.0, -0.45, 0).setY(stampo.y))
    const pressore = new T.Mesh(new T.BoxGeometry(0.6 * SCALA, 0.06, 0.26 * SCALA), new T.MeshStandardMaterial({ color: 0xc9cdd1, metalness: 0.8, roughness: 0.3 }))
    const alto = stampo.y + 0.3
    let fatte = false
    return [
      () => trascina({ oggetto: blocco, a: stampo.clone(), vista: vicino(P(-0.5, -0.2, 0.7), 2.4) }),
      () => { pressore.position.set(stampo.x, alto, stampo.z); S.scena.add(pressore); guide.push(pressore); return tieni({ dove: stampo.clone().setY(alto), vista: vicino(P(0, -0.05, 0.9), 1.7), effetto(v) {
        pressore.position.y = alto - (alto - stampo.y - 0.07) * Math.min(1, v)
        if (!fatte) blocco.scale.y = Math.max(0.25, 1 - Math.max(0, v - 0.25) * 1.2)
        if (v > 0.55 && !fatte) {
          fatte = true
          S.scena.remove(blocco)
          for (let i = 0; i < 3; i++) pezzo('pastiglia-cruda', stampo.clone().add(new T.Vector3((i - 1) * 0.2, 0.0, 0)))
          suona.metallo?.()
          scintille(stampo.clone().add(new T.Vector3(0, 0.1, 0)))
        }
      } }) }
    ]
  }
  if (nome === 'cottura') { // la pastiglia nel forno, poi si cuoce tenendo premuto
    const vassoio = P(0.95, -0.1, 0.52)
    const sportello = P(-0.05, -0.52, 0.75)
    const cruda = pezzo('pastiglia-cruda', vassoio)
    let cotta = null
    return [
      () => trascina({ oggetto: cruda, a: sportello.clone(), vista: vicino(P(0.4, -0.4, 0.8), 2.2) }),
      () => { S.scena.remove(cruda); return tieni({ dove: sportello, vista: vicino(sportello, 1.3), effetto(v) { if (v > 0.6 && !cotta) { cotta = pezzo('pastiglia-cotta', vassoio); suona.metallo?.() } } }) }
    ]
  }
  if (nome === 'montaggio') { // disco sul piatto, i bulloni, la pinza sul disco, poi si stringe tenendo premuto
    const piatto = P(-0.4, -0.15, 0.85)
    const disco = pezzo('disco-rettificato', P(0.35, -0.5, 0).setY(piatto.y))
    const pinza = pezzo('pinza-freno', P(0.75, -0.5, 0).setY(piatto.y))
    let finito = null
    return [
      () => trascina({ oggetto: disco, a: piatto.clone(), vista: vicino(P(0.0, -0.35, 0.9), 2.8) }),
      () => { const alto = piatto.y + 0.05; return tocca({ punti: [0, 2.1, 4.2].map((a) => new T.Vector3(piatto.x + Math.cos(a) * 0.09, alto, piatto.z + Math.sin(a) * 0.09)), vista: vicino(piatto, 0.9) }) },
      () => trascina({ oggetto: pinza, a: piatto.clone().add(new T.Vector3(0.15, 0, 0)), vista: vicino(P(0.15, -0.35, 0.9), 2.6) }),
      () => tieni({ dove: piatto.clone().add(new T.Vector3(0.1, 0.05, 0)), vista: vicino(piatto, 1.2), effetto(v) {
        if (v > 0.5 && !finito) { S.scena.remove(disco); S.scena.remove(pinza); finito = pezzo('freno-finito', piatto); suona.metallo?.() }
      } })
    ]
  }
  if (nome === 'collaudo') { // la ruota sul banco, poi si fa girare tenendo premuto il tasto
    const c = P(0.08, -0.095, 0.96)
    const fissa = corpi[st].getObjectByName('collaudo-ruota')
    if (fissa) fissa.visible = false
    const ruota = pezzo('ruota-pila', P(-0.6, -0.115, 0).setY(c.y))
    return [
      () => trascina({ oggetto: ruota, a: c.clone(), vista: vicino(P(-0.25, -0.1, 0.95), 2.2) }),
      () => { S.scena.remove(ruota); if (fissa) fissa.visible = true; return tieni({ dove: P(0.494, -0.434, 0.915), vista: vicino(P(0.15, -0.2, 0.98), 1.8), effetto(v, dt) { if (fissa) fissa.rotation.y += v * dt * 14 } }) }
    ]
  }
  if (nome === 'tornioDisco') { // il disco fuso sul mandrino, poi l'utensile: si segue la linea avanti e indietro
    const c = P(0.11, 0.12, 1.08)
    const disco = pezzo('disco-fuso', P(-0.71, -0.04, 0).setY(c.y))
    const h = c.y + 0.02
    return [
      () => trascina({ oggetto: disco, a: c.clone(), vista: vicino(P(-0.3, 0, 1.0), 2.4) }),
      () => {
        disco.rotation.z = Math.PI / 2
        return segui({ punti: [[0, -0.22], [0.1, -0.06], [-0.02, 0.06], [0.1, 0.2]].map(([x, y]) => P(0.15 + x, y, 0).setY(h)), h, vista: { ...vicino(c, 1.1), su: 56 }, scia: (p, q) => { disco.rotation.x = q * 40; truciolo(p, q) } })
      }
    ]
  }
  if (nome === 'verniciaDisco') { // si passa il dito sul disco, due mani di vernice
    const c = P(-0.125, 0.095, 1.14)
    const o = pezzo('disco-rettificato', c)
    return [() => copri({ oggetto: o, materiale: /./, centro: c, r: 0.21, h: c.y + 0.05, colori: ['#6d727a', '#383b41'], vista: { ...vicino(c, 1.0), su: 38 } })]
  }
  if (nome === 'miscelatore') { // le polveri nella vasca, poi si mescola girando
    const c = P(0.15, 0.09, 0.81)
    const sacco = pezzo('polvere-pila', P(-0.67, -0.09, 0).setY(c.y))
    const h = P(0, 0, 1.15).y
    return [
      () => trascina({ oggetto: sacco, a: c.clone(), vista: vicino(P(-0.3, 0, 0.9), 2.4) }),
      () => { S.scena.remove(sacco); return segui({ punti: cerchio(c.clone().setY(h), 0.24), chiusa: true, giri: 3, h, vista: { ...vicino(c, 1.2), su: 62 }, scia: (p) => { if (Math.random() < 0.5) truciolo(p) } }) }
    ]
  }
  if (nome === 'smussatrice') { // la pastiglia scorre sotto le mole
    const c = P(0.17, -0.103, 0.85)
    const past = pezzo('pastiglia-cotta', c.clone().add(new T.Vector3(-0.3 * SCALA, 0, 0)))
    const h = c.y + 0.08
    return [() => segui({ punti: [c.clone().add(new T.Vector3(-0.3 * SCALA, 0, 0)).setY(h), c.clone().add(new T.Vector3(0.3 * SCALA, 0, 0)).setY(h)], h, vista: { ...vicino(c, 1.3), su: 56 }, scia: (p) => { past.position.x = p.x; scintille(p) } })]
  }
  if (nome === 'fresaPinza') { // il blocco di alluminio nella fresa, poi si segue il contorno
    const c = P(0.205, 0.054, 0.96)
    const blocco = pezzo('alluminio-pila', P(-0.675, -0.046, 0).setY(c.y))
    const h = c.y + 0.1
    let grezzo = null
    return [
      () => trascina({ oggetto: blocco, a: c.clone(), vista: vicino(P(-0.25, -0.2, 0.95), 2.3) }),
      () => segui({ punti: [[-0.14, -0.11], [0.14, -0.11], [0.14, 0.11], [-0.14, 0.11]].map(([x, z]) => new T.Vector3(c.x + x, h, c.z + z)), chiusa: true, h, vista: { ...vicino(c, 1.0), su: 48 }, scia: (p, q) => { truciolo(p, q); if (q > 0.6 && !grezzo) { S.scena.remove(blocco); grezzo = pezzo('corpo-pinza', c) } } })
    ]
  }
  if (nome === 'montaggioPinza') { // il corpo sul banco sotto la pressa, poi le viti
    const c = P(0.525, -0.075, 0.97)
    const corpo = pezzo('corpo-pinza', P(-0.725, -0.135, 0).setY(c.y))
    return [
      () => trascina({ oggetto: corpo, a: c.clone(), vista: vicino(P(-0.1, -0.2, 0.95), 2.4) }),
      () => { const alto = c.y + 0.12; return tocca({ punti: [[0, -0.08], [-0.05, 0.05], [0.05, 0.05]].map(([x, z]) => new T.Vector3(c.x + x, alto, c.z + z)), vista: vicino(c, 0.9) }) }
    ]
  }
  if (nome === 'collaudoFreni') { // si frena tenendo premuto (il disco rallenta), poi si controllano tre punti
    const perno = P(0.55, -0.036, 0.68)
    const disco = corpi[st].getObjectByName('collaudoFreni-disco')
    return [
      () => tieni({ dove: P(0.788, -0.577, 0.925), vista: vicino(P(0.6, -0.25, 0.8), 1.7), effetto(v, dt) { if (disco) disco.rotation.x += (1.1 - v) * dt * 14 } }),
      () => tocca({ punti: [[0, 0.2], [-0.19, 0.06], [-0.12, 0.17]].map(([y, z]) => P(0.6, -0.036 + y, 0.68 + z)), vista: vicino(perno, 1.0) })
    ]
  }
  if (nome === 'imballoFreni') { // il freno nella scatola, poi il nastro
    const c = P(-0.075, 0.021, 0.77)
    const freno = pezzo('freno-finito', P(-0.725, -0.059, 0).setY(c.y))
    const h = c.y + 0.16
    return [
      () => trascina({ oggetto: freno, a: c.clone(), vista: vicino(P(-0.35, 0, 0.85), 2.0) }),
      () => { S.scena.remove(freno); pezzo('freno-scatola', c); return segui({ punti: [c.clone().add(new T.Vector3(-0.24, 0, 0)).setY(h), c.clone().add(new T.Vector3(0.24, 0, 0)).setY(h)], h, vista: { ...vicino(c, 1.1), su: 56 }, scia: (p) => nastro(p) }) }
    ]
  }
  if (nome === 'rifilatrice') { // la lama gira intorno alla gomma stampata e toglie le bave: si segue il bordo, a più giri
    const c = P(-0.2, 0, 0.7)
    pezzo('gomma-grezza-pila', c)
    const h = c.y + 0.12
    return [() => segui({ punti: cerchio(c.clone().setY(h), 0.33), chiusa: true, giri: 2, h, vista: vicino(c, 1.1), scia: (p, q) => truciolo(p, q) })]
  }
  // fabbrica gomme: mescola nella tramoggia, poi lo stampo
  const tramoggia = P(-0.5, 0.15, 1.6)
  const mescola = pezzo('mescola-pila', P(-1.3, -0.5, 0.6).setY(tramoggia.y))
  const stampo = P(0.45, 0, 0.75)
  let gomma = null
  return [
    () => trascina({ oggetto: mescola, a: tramoggia.clone(), vista: vicino(P(-0.8, -0.1, 1.2), 2.0) }),
    () => { S.scena.remove(mescola); return tieni({ dove: stampo, vista: vicino(stampo, 1.4), effetto(v) { if (v > 0.6 && !gomma) { gomma = pezzo('gomma-grezza-pila', stampo.clone().add(new T.Vector3(0.9, 0, 0))); suona.gomma?.() } } }) }
  ]
}
// segni del lavoro fatto: cordone della saldatura, nastro adesivo, trucioli del tornio
// saldatura: il cordone nasce arancione e si raffredda fino al grigio, la torcia segue il dito, scintille con la gravità e una luce calda che si accende solo mentre si salda
const caldi = []
const FREDDO = new T.Color(0x5c5a57)
const CALDO = new T.Color(0xff9a2a)
function cordone(p) {
  const m = new T.Mesh(new T.SphereGeometry(0.01, 8, 6), new T.MeshStandardMaterial({ color: CALDO.clone(), metalness: 0.5, roughness: 0.55 }))
  m.scale.set(1.25, 0.65, 1.25)
  m.position.copy(p)
  S.scena.add(m)
  caldi.push({ m, t: 0 })
  suona.tac?.()
}
let torcia = null
let luceSald = null
function muoviTorcia(p) {
  if (!torcia) {
    torcia = new T.Group()
    const corpo = new T.Mesh(new T.CylinderGeometry(0.014, 0.018, 0.16, 12), new T.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.6, roughness: 0.45 }))
    corpo.position.y = 0.1
    const ugello = new T.Mesh(new T.CylinderGeometry(0.006, 0.012, 0.04, 12), new T.MeshStandardMaterial({ color: 0xb4733a, metalness: 0.8, roughness: 0.35 }))
    ugello.position.y = 0.012
    torcia.add(corpo, ugello)
    luceSald = new T.PointLight(0xffb060, 0, 0.9, 2)
    luceSald.position.set(0, 0.03, 0)
    torcia.add(luceSald)
    S.scena.add(torcia)
  }
  torcia.position.copy(p).add(new T.Vector3(0.015, 0.0, 0.02))
  torcia.rotation.set(0.5, 0, -0.35) // inclinata, la punta sul cordone
  luceSald.intensity = 1.6 + Math.random() * 0.8
}
function togliTorcia() { if (torcia) { S.scena.remove(torcia); torcia = null; luceSald = null } }
function scintille(p) {
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(new T.SphereGeometry(0.0035, 5, 4), new T.MeshBasicMaterial({ color: 0xffd070, toneMapped: false }))
    m.position.copy(p)
    S.scena.add(m)
    const v = new T.Vector3((Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.9)
    mov.vai(0.4, () => { m.position.addScaledVector(v, 0.016); v.y -= 0.05 }).then(() => S.scena.remove(m))
  }
}
function raffredda(dt) {
  for (let i = caldi.length - 1; i >= 0; i--) {
    const c = caldi[i]
    c.t += dt
    c.m.material.color.copy(CALDO).lerp(FREDDO, Math.min(1, c.t / 1.6))
    if (c.t >= 1.6) caldi.splice(i, 1)
  }
  if (luceSald) luceSald.intensity = Math.max(0, luceSald.intensity - dt * 6)
}
const nastro = (p) => { const m = new T.Mesh(new T.BoxGeometry(0.03, 0.004, 0.07), new T.MeshStandardMaterial({ color: 0xe2a21f, roughness: 0.6 })); m.position.copy(p); S.scena.add(m) }
function truciolo(p) {
  const m = new T.Mesh(new T.TorusGeometry(0.012, 0.002, 4, 10, 4), new T.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.9, roughness: 0.3 }))
  m.position.copy(p)
  S.scena.add(m)
  const v = new T.Vector3((Math.random() - 0.5) * 0.6, 0.6, (Math.random() - 0.5) * 0.6)
  mov.vai(0.5, (q) => { m.position.addScaledVector(v, 0.016); v.y -= 0.05; m.rotation.x += 0.3 }).then(() => S.scena.remove(m))
}

// ---------- ordine dei passi, stelle, ritorno ----------
function vai(n) {
  k = n
  pulisci()
  passo = PASSI[n]()
  S.inquadra(passo.vista)
  mano.nuovo()
  if (ctx.inizioPasso(NOME_ORA, n)) mano.subito() // mini tutorial della prima volta
  segnaPassi()
}
function fine(voto) {
  voti[base + k] = voto
  nascondiAiuto()
  passo = null
  togliTorcia()
  if (voto > 0.6) suona.bene?.()
  if (k + 1 < PASSI.length) setTimeout(() => vai(k + 1), 450)
  else if (st + 1 < STAZIONI.length) setTimeout(passaAlDopo, 450) // il pezzo passa al macchinario dopo
  else if (ctx.ultimo) setTimeout(stelle, 500)
  else setTimeout(() => ctx.avanti(voti.filter((v) => v != null)), 500) // la catena continua in un altro ambiente
}
// il pezzo finito vola dal macchinario che ha finito a quello dopo, con la camera che guarda tutto il percorso
const PEZZO_VOLO = { imballo: 'scatola-pila', gommatrice: 'gomma-grezza-pila', rifilatrice: 'gomma-pila', fonderia: 'disco-fuso', tornioDisco: 'disco-grezzo', rettifica: 'disco-rettificato', verniciaDisco: 'disco-verniciato', miscelatore: 'ferodo-pila', smussatrice: 'pastiglia-finita', fresaPinza: 'corpo-pinza', montaggioPinza: 'pinza-freno', collaudo: 'ruota-pila', collaudoFreni: 'freno-finito', imballoFreni: 'freno-scatola', pastiglie: 'pastiglia-cruda', cottura: 'pastiglia-cotta', montaggio: 'freno-finito' }
async function passaAlDopo() {
  const nome = PEZZO_VOLO[NOME_ORA] || 'cerchio-pila'
  const da = P(0, 0, 0.95)
  base += PASSI.length
  iniziaStazione(st + 1)
  const a = P(0, 0, 0.95)
  const o = pezzo(nome, da, nome === 'cerchio-pila' ? 0x6f6a64 : null)
  const mezzo = da.clone().lerp(a, 0.5)
  S.inquadra({ guarda: mezzo.toArray(), largo: SPAZIO + 2.4, alto: 3, su: 36, lato: 0 })
  suona.prendi?.()
  await mov.vai(0.9, (q) => {
    const e = q * q * (3 - 2 * q)
    o.position.lerpVectors(da, a, e)
    o.position.y += Math.sin(q * Math.PI) * 0.7
    o.rotation.y = q * 3
  })
  S.scena.remove(o)
  suona.posa?.()
  vai(0)
}
// si passa al macchinario i della catena: scala, posizione, luce e passi suoi
function iniziaStazione(i) {
  st = i
  NOME_ORA = STAZIONI[i].nome
  SCALA = C.macchine[NOME_ORA].scala
  OFF = spostaX(i)
  ramPressa = rams[i] || null
  PASSI = passiDi(NOME_ORA)
  const c = V(H.posto[0] + OFF, H.posto[1])
  sole.position.copy(versoSole).add(c)
  sole.target.position.copy(c)
}
const STELLA = 'M12 2.2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.2l-6 3.3 1.300-6.700-5-4.600 6.800-.800z'
const ICONA_FATTO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5 9.5-10"/></svg>'
const ICONA_VIDEO = '<svg viewBox="0 0 24 24"><rect x="2" y="4.5" width="20" height="15" rx="4.5" fill="currentColor"/><path d="M10 8.8v6.4l5.4-3.2z" fill="#e58a1f"/></svg>'
const contaStelle = () => { const tutti = [...ctx.votiPrima, ...voti.filter((v) => v != null)]; const m = tutti.reduce((a, b) => a + b, 0) / tutti.length; return m > 0.97 ? 5 : 1 + Math.min(3, Math.floor(m * 4.1)) }
function stelle(n = contaStelle()) {
  segnaPassi(true)
  const f = $('#fine')
  f.innerHTML = `<div class="stelle">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'si' : ''}" style="animation-delay:${0.25 + i * 0.13}s"><path d="${STELLA}"/></svg>`).join('')}</div>
    <div class="tasti">${n < 5 ? `<button class="tasto" data-fai="rifai">${TESTI.rifai}</button><button class="tasto" data-fai="video">${ICONA_VIDEO}${TESTI.video}</button>` : ''}
    ${n < MIN ? '' : `<button class="tasto forte" data-fai="fatto">${ICONA_FATTO}${n === 5 ? TESTI.capannone.bene : ''}</button>`}</div>`
  f.classList.add('si')
  for (let i = 1; i <= n; i++) setTimeout(() => suona.bip?.(), 250 + i * 130)
  f.onclick = async (e) => {
    const cosa = e.target.closest('[data-fai]')?.dataset.fai
    if (!cosa) return
    f.onclick = null
    if (cosa === 'fatto') {
      ctx.consegna(n, {})
      return
    }
    if (cosa === 'video') { // video di prova: la qualità torna a posto
      $('#video').classList.add('si')
      $('#video i').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 2500, fill: 'forwards' })
      await new Promise((r) => setTimeout(r, 2600))
      $('#video').classList.remove('si')
      return stelle(5)
    }
    location.reload() // rifai da capo
  }
}
function segnaPassi(finito) {
  $('.passi b').textContent = finito ? '' : TX[NOME_ORA][k]
  document.querySelectorAll('.passi i').forEach((el, i) => { el.className = finito || i < ctx.base + base + k ? 'fatto' : i === ctx.base + base + k ? 'ora' : '' })
  $('#aiuto').style.visibility = finito ? 'hidden' : ''
}

// ---------- tocchi: un dito lavora (o gira la vista se tocca lo sfondo) ----------
function dita() {
  const el = $('#tela')
  const tela = { addEventListener: (t, f) => el.addEventListener(t, f, { signal: ctx.segnale }), setPointerCapture: (id) => el.setPointerCapture(id) }
  const su = new Map()
  let lavora = null
  const vistaDita = creaGestiVista(S)
  tela.addEventListener('pointerdown', (e) => {
    sveglia()
    tela.setPointerCapture(e.pointerId)
    su.set(e.pointerId, { x: e.clientX, y: e.clientY })
    mano.tocco()
    if (su.size === 1 && passo?.giu({ x: e.clientX, y: e.clientY })) lavora = e.pointerId
  })
  tela.addEventListener('pointermove', (e) => {
    const prima = su.get(e.pointerId)
    if (!prima) return
    const ora = { x: e.clientX, y: e.clientY }
    su.set(e.pointerId, ora)
    if (lavora === null) vistaDita.muovi(su, ora.x - prima.x, ora.y - prima.y)
    if (lavora === e.pointerId) passo?.muovi(ora)
  })
  const via = (e) => {
    if (!su.delete(e.pointerId)) return
    vistaDita.fine()
    const provato = lavora === e.pointerId
    if (provato) { lavora = null; passo?.su({ x: e.clientX, y: e.clientY }) }
    if (provato || !su.size) mano.lascia(provato)
  }
  tela.addEventListener('pointerup', via)
  tela.addEventListener('pointercancel', via)
}

sole = new T.DirectionalLight(0xfff1dc, Z.misure.sole.forza)
versoSole = new T.Vector3().fromArray(Z.misure.sole.verso).multiplyScalar(30)
sole.position.copy(versoSole).add(V(H.posto[0] + spostaX(0), H.posto[1]))
sole.target.position.copy(V(H.posto[0] + spostaX(0), H.posto[1]))
sole.castShadow = true
sole.shadow.mapSize.set(1024, 1024)
const ca = sole.shadow.camera
ca.left = ca.bottom = -4
ca.right = ca.top = 4
ca.near = 5
ca.far = 60
sole.shadow.bias = -0.0004
S.scena.add(sole, sole.target)
// il macchinario al suo posto di lavoro
STAZIONI.forEach((s, i) => {
  const corpo = Z.pezzi[s.nome].clone()
  rams[i] = null
  corpi[i] = corpo
  for (const g of PARTI[s.nome] || []) if (Z.pezzi[g]) corpo.add(Z.pezzi[g].clone())
  if (s.nome === 'pressa') { rams[i] = Z.pezzi['pressa-ram']?.clone() || null; if (rams[i]) corpo.add(rams[i]) }
  corpo.scale.setScalar(C.macchine[s.nome].scala)
  corpo.position.copy(V(H.posto[0] + spostaX(i), H.posto[1]))
  S.scena.add(corpo)
})
mano = creaMano($('#mano'), S)
iniziaStazione(0)
dita()
$('#aiuto').onclick = () => mano.subito()
vai(0)
S.inquadra(passo.vista, true)
if (ctx.prova) Object.assign(window, { passoOra: () => passo, kOra: () => k, fine, vai })
return {
  ogni(dt) {
    tempo += dt
    mov.passo(dt)
    passo?.anima(dt)
    mano.passo(dt, passo?.mano())
    raffredda(dt)
  }
}
}
