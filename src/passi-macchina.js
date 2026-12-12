// I passi sull'equilibratrice: ghiera e pesi. La ruota è in piedi, con il lato esterno verso chi guarda.
import * as T from 'three'
import { N } from './dati.js'
import { suona, motore } from './suoni.js'
import { RAD, limita, giroCorto, vibra, sposta, molla } from './aiuti.js'

const IN_PIEDI = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)
const AVANTI = new T.Vector3(0, 0, 1)
const vicino = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const girata = (a) => new T.Quaternion().setFromAxisAngle(AVANTI, a).multiply(IN_PIEDI)
const Z_FERMA = 0.0365 // dove la ghiera tocca il cerchio
const Z_PUNTA = 0.13

export function giraRuota(G, a) {
  G.giro = a
  G.ruota.quaternion.copy(girata(a))
  G.p.albero.rotation.z = a
  if (G.ghieraStretta) G.p.ghiera.quaternion.copy(girata(a + G.ghieraStretta))
}

// ---------- 6. la ghiera: si infila sull'albero e si avvita girando il dito ----------
export function passoGhiera(G) {
  const { S, p, m } = G
  const c = new T.Vector3().fromArray(m.equilibratrice)
  const g = p.ghiera
  const CORSA = N.ghiera.giri * Math.PI * 2
  let st = 'prendi' // prendi, mano, aggancia, avvita, fatto
  let fatto = 0
  let ang = 0
  let tac = 0
  const meta = new T.Vector3()
  const x = new T.Vector3()
  const angolo = (d) => { S.sulPiano(d.x, d.y, 'z', c.z + 0.08, x); return Math.atan2(x.y - c.y, x.x - c.x) }
  const punta = new T.Vector3(c.x, c.y, c.z + Z_PUNTA)
  function posa() {
    g.position.set(c.x, c.y, c.z + Z_PUNTA + (Z_FERMA - Z_PUNTA) * Math.min(1, fatto / CORSA))
    g.quaternion.copy(girata(-fatto))
  }
  return {
    vista: { guarda: [c.x + 0.03, c.y - 0.02, c.z + 0.05], largo: 0.98, alto: 1.15, su: 15, lato: -6 },
    giu(d) {
      if (st === 'prendi' && vicino(d, S.aSchermo(g.position)) < 75) { st = 'mano'; S.sulPiano(d.x, d.y, 'z', c.z + 0.2, meta); suona.prendi(); return true }
      if (st === 'avvita') { S.sulPiano(d.x, d.y, 'z', c.z + 0.08, x); if (Math.hypot(x.x - c.x, x.y - c.y) < 0.34) { ang = angolo(d); return true } }
      return false
    },
    muovi(d) {
      if (st === 'mano') {
        S.sulPiano(d.x, d.y, 'z', c.z + 0.2, meta)
        if (vicino(d, S.aSchermo(punta)) < 50) {
          st = 'aggancia'
          sposta(G, g, punta, girata(0), 0.25, 0).then(() => { st = 'avvita'; suona.tac(); vibra(12); ang = angolo(d) })
        }
      } else if (st === 'aggancia') ang = angolo(d)
      else if (st === 'avvita') {
        const a = angolo(d)
        const da = -giroCorto(a - ang) // in senso orario si stringe
        ang = a
        const dopo = limita(fatto + da, 0, CORSA)
        tac += Math.abs(dopo - fatto)
        fatto = dopo
        if (tac > 0.5) { tac = 0; suona.tac() }
        posa()
        if (fatto >= CORSA) {
          st = 'fatto'
          suona.metallo()
          vibra(35)
          const z = g.position.z
          G.mov.vai(0.3, (q) => { g.position.z = z - 0.0006 * q }, molla).then(() => { G.ghieraStretta = -fatto - G.giro || 1e-6; G.finito() })
        }
      }
    },
    su() { if (st === 'mano') { st = 'prendi'; sposta(G, g, G.gancio, girata(0.3), 0.35, 0.02) } },
    anima(dt) {
      if (st === 'mano') g.position.lerp(meta, 1 - Math.exp(-dt * 20))
      st === 'prendi' || st === 'mano' ? G.segno.metti(x.set(c.x, c.y, c.z + 0.152), AVANTI, 0.032) : G.segno.via()
    },
    mano() {
      if (st === 'prendi') return [g.position.clone(), punta]
      if (st !== 'avvita') return null
      return Array.from({ length: 17 }, (_, i) => new T.Vector3(c.x + Math.sin(i * 0.39) * 0.085, c.y + Math.cos(i * 0.39) * 0.085, g.position.z + 0.03))
    }
  }
}

// ---------- 7. i pesi: si lancia la ruota, la macchina dice quanti grammi e dove ----------
export function passoPesi(G) {
  const { S, p, m } = G
  const c = new T.Vector3().fromArray(m.equilibratrice)
  const T_ = N.pesi
  const grammi = T_.tagli[Math.floor(Math.random() * T_.tagli.length)]
  const serve = Math.random() * Math.PI * 2 // angolo della ruota dove va il peso
  let st = 'lancia' // lancia, misura, gira, peso, verifica, fatto
  let vel = 0
  let ang = 0
  let inMano = null // 'ruota' oppure il peso preso
  let tempo = 0
  let messo = null
  let resto = 0
  let eraVerde = false
  const meta = new T.Vector3()
  const x = new T.Vector3()
  const cima = new T.Vector3(c.x, c.y + 0.2085, c.z + 0.088)
  const angolo = (d) => { S.sulPiano(d.x, d.y, 'z', c.z + 0.09, x); return { a: Math.atan2(x.y - c.y, x.x - c.x), r: Math.hypot(x.x - c.x, x.y - c.y) } }
  const scarto = () => giroCorto(serve + G.giro - Math.PI / 2) / RAD // gradi: quanto manca perché il punto sia in alto
  const mostra = (o) => G.schermo.mostra(o)
  mostra({ testo: '– –' })
  async function metti(peso) {
    const a = Math.PI / 2 - G.giro
    messo = { a, g: peso.userData.grammi }
    G.ruota.attach(peso)
    const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(-Math.cos(a), Math.sin(a)))
    await sposta(G, peso, new T.Vector3(Math.cos(a) * 0.2105, 0.0845, -Math.sin(a) * 0.2105), q, 0.18, 0)
    suona.schiocco()
    vibra(25)
    G.pesoMesso = peso
    resto = Math.hypot(grammi * Math.cos(serve) - messo.g * Math.cos(a), grammi * Math.sin(serve) - messo.g * Math.sin(a))
    st = 'verifica'
    tempo = 0
  }
  return {
    vista: { guarda: [c.x, c.y + 0.24, c.z + 0.02], largo: 0.86, alto: 1.3, su: 15, lato: 0 },
    giu(d) {
      if (st === 'gira') {
        // pesi nel vassoio: il più vicino al dito
        let migliore = null
        let dist = 62
        for (const w of G.pesi) {
          const v = vicino(d, S.aSchermo(w.getWorldPosition(x)))
          if (v < dist) { dist = v; migliore = w }
        }
        if (migliore) {
          inMano = migliore.clone()
          inMano.userData.grammi = migliore.userData.grammi
          inMano.quaternion.copy(migliore.quaternion)
          migliore.getWorldPosition(inMano.position)
          inMano.scale.set(1, 1, 1)
          G.scena.add(inMano)
          G.daTogliere.push(inMano)
          S.sulPiano(d.x, d.y - 40, 'z', c.z + 0.16, meta)
          suona.prendi()
          return true
        }
      }
      if (st !== 'lancia' && st !== 'gira') return false
      const k = angolo(d)
      if (k.r > 0.36) return false
      inMano = 'ruota'
      ang = k.a
      vel = 0
      tempo = performance.now()
      return true
    },
    muovi(d) {
      if (inMano === 'ruota') {
        const k = angolo(d)
        const ora = performance.now()
        if (k.r < 0.04) return
        const da = giroCorto(k.a - ang)
        ang = k.a
        vel += (da / Math.max(0.008, (ora - tempo) / 1000) - vel) * 0.4
        tempo = ora
        giraRuota(G, G.giro + da)
      } else if (inMano) {
        S.sulPiano(d.x, d.y - 40, 'z', c.z + 0.16, meta)
        const s = S.aSchermo(cima)
        if (Math.min(vicino({ x: d.x, y: d.y - 40 }, s), vicino(d, s)) < 40) { const w = inMano; inMano = null; st = 'peso'; metti(w) }
      }
    },
    su() {
      if (inMano === 'ruota') {
        if (performance.now() - tempo > 90) vel = 0
        if (st === 'lancia' && Math.abs(vel) > T_.lancio) { st = 'misura'; tempo = 0; vel = Math.sign(vel) * Math.max(9, Math.abs(vel)) }
        if (st === 'gira') vel = limita(vel, -3, 3)
      } else if (inMano) G.scena.remove(inMano)
      inMano = null
    },
    anima(dt) {
      if (inMano && inMano !== 'ruota') { inMano.position.lerp(meta, 1 - Math.exp(-dt * 20)); inMano.quaternion.slerp(IN_PIEDI, dt * 12) }
      if (st === 'misura' || st === 'verifica') {
        tempo += dt
        const q = tempo / T_.gira
        const verso = Math.sign(vel) || 1
        const voluta = q < 0.72 ? 16 : 0 // prima il motore la porta veloce, poi la frena
        vel = verso * Math.max(0, Math.abs(vel) + limita(voluta - Math.abs(vel), -26 * dt, 14 * dt))
        motore(Math.abs(vel) > 0.5 ? 0.07 : 0, Math.abs(vel) / 16)
        mostra({ testo: '– –', attesa: Math.min(1, q) })
        if (q >= 1 && vel === 0) {
          motore(0)
          suona.bip()
          if (st === 'misura') st = 'gira'
          else {
            st = 'fatto'
            const ok = resto < 6
            mostra({ testo: ok ? '0' : String(Math.round(resto)), ok })
            if (ok) suona.bene()
            G.mov.vai(0.9, () => {}).then(() => G.finito(ok ? 1 : limita(1 - resto / 40, 0.1, 0.9), `${ok ? 0 : Math.round(resto)} g`))
          }
        }
      } else if (inMano !== 'ruota') vel *= Math.exp(-dt * (st === 'gira' ? 5 : 0.8))
      if (inMano !== 'ruota' && vel) giraRuota(G, G.giro + vel * dt)
      if (st === 'gira') {
        const s = scarto()
        mostra({ testo: String(grammi), scarto: s })
        const verde = Math.abs(s) <= T_.verde
        if (verde && !eraVerde) { suona.bip(); vibra(10) }
        eraVerde = verde
        verde ? G.segno.metti(cima, AVANTI, 0.024) : G.segno.via()
      } else G.segno.via()
    },
    mano() {
      const arco = (da, quanto, r) => Array.from({ length: 9 }, (_, i) => { const a = da + (quanto * i) / 8; return new T.Vector3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z + 0.1) })
      if (st === 'lancia') return arco(2.4, -1.9, 0.26)
      if (st !== 'gira') return null
      const s = scarto()
      if (Math.abs(s) > T_.verde) return arco(s > 0 ? 2.3 : 0.85, limita(-s * RAD, -1.5, 1.5), 0.26)
      const w = G.pesi.find((k) => k.userData.grammi === grammi)
      return [w.getWorldPosition(new T.Vector3()), cima]
    }
  }
}
