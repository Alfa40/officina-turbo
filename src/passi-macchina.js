// I passi sull'equilibratrice: ghiera e pesi. La ruota è in piedi, con il lato esterno verso chi guarda.
import * as T from 'three'
import { N } from './dati.js'
import { suona, motore } from './suoni.js'
import { RAD, limita, giroCorto, vibra, sposta, molla } from './aiuti.js'
import { tra, scegli, capita } from './varia.js'

const IN_PIEDI = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)
const AVANTI = new T.Vector3(0, 0, 1)
const vicino = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const girata = (a) => new T.Quaternion().setFromAxisAngle(AVANTI, a).multiply(IN_PIEDI)
// la ruota sta al contrario: il lato interno (il retro) guarda chi gioca, cosi si vedono i pesi dentro il cerchio
const CONTRARIO = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
export const girataRuota = (a) => new T.Quaternion().setFromAxisAngle(AVANTI, a).multiply(CONTRARIO)
export const Z_FERMA = -0.0225 // dove la ghiera tocca il cerchio (dal lato interno)
const Z_PUNTA = 0.13

export function giraRuota(G, a) {
  G.giro = a
  G.ruota.quaternion.copy(girataRuota(a))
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

// ---------- 7. i pesi: si lancia la ruota, la macchina dice quanti grammi e dove (uno o due pesi, diversi ogni volta) ----------
// Ogni ruota ha il suo squilibrio: un punto o due punti diversi. Dopo i pesi si misura di nuovo: se resta un po' di
// squilibrio si puo' correggere con un altro peso (una volta sola). A volte un peso scivola mentre lo metti.
export function passoPesi(G) {
  const { S, p, m } = G
  const c = new T.Vector3().fromArray(m.equilibratrice)
  const T_ = N.pesi
  const tagli = T_.tagli
  const vicinoTaglio = (g) => tagli.reduce((a, b) => (Math.abs(b - g) < Math.abs(a - g) ? b : a))
  // squilibrio della ruota: uno o due pesi in punti diversi (almeno 70 gradi di distanza)
  const primo = Math.random() * Math.PI * 2
  const richieste = [{ grammi: scegli(tagli), serve: primo }]
  if (Math.random() < T_.duePesi) richieste.push({ grammi: scegli(tagli), serve: primo + tra(1.25, Math.PI * 2 - 1.25) })
  const vettore = (lista) => lista.reduce((v, q) => ({ x: v.x + q.grammi * Math.cos(q.serve), y: v.y + q.grammi * Math.sin(q.serve) }), { x: 0, y: 0 })
  const voluto = vettore(richieste) // lo squilibrio da togliere (non cambia: le richieste di correzione si aggiungono dopo)
  const messi = [] // pesi messi: { a, grammi } nel giro della ruota
  let r = 0 // richiesta attuale
  let correzioni = 0
  let st = 'lancia' // lancia, misura, gira, peso, verifica, fatto
  let vel = 0
  let ang = 0
  let inMano = null // 'ruota' oppure il peso preso
  let tempo = 0
  let resto = 0
  let eraVerde = false
  const meta = new T.Vector3()
  const x = new T.Vector3()
  const cima = new T.Vector3(c.x, c.y + 0.175, c.z + 0.035)
  const angolo = (d) => { S.sulPiano(d.x, d.y, 'z', c.z + 0.09, x); return { a: Math.atan2(x.y - c.y, x.x - c.x), r: Math.hypot(x.x - c.x, x.y - c.y) } }
  const scarto = () => giroCorto(richieste[r].serve + G.giro - Math.PI / 2) / RAD // gradi: quanto manca perché il punto sia in alto
  const mostra = (o) => G.schermo.mostra(o)
  // sullo schermo: i grammi che mancano ancora (es. 25+35 con due pesi)
  const testo = () => richieste.slice(r).map((q) => q.grammi).join('+')
  // il peso si attacca DENTRO il cerchio, sul retro (canale interno), non sul lato esterno dove va il coperchio
  const posPeso = (a) => new T.Vector3(Math.cos(a) * 0.17, -0.02, -Math.sin(a) * 0.17)
  const girato = (a) => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(-Math.cos(a), Math.sin(a)))
  mostra({ testo: '– –' })
  async function metti(peso) {
    let a = Math.PI / 2 - G.giro // angolo visto da chi gioca; nella ruota (al contrario) e specchiato: -a
    G.ruota.attach(peso)
    await sposta(G, peso, posPeso(-a), girato(-a), 0.18, 0)
    suona.schiocco()
    vibra(25)
    if (capita(T_.scivola.prob)) { // imprevisto: il peso scivola lungo il bordo e resta storto
      a += (Math.random() < 0.5 ? -1 : 1) * tra(T_.scivola.gradi[0], T_.scivola.gradi[1]) * RAD
      await sposta(G, peso, posPeso(-a), girato(-a), 0.3, 0)
      suona.scappa()
      vibra([20, 30])
    }
    G.pesiMessi.push(peso)
    messi.push({ a, grammi: peso.userData.grammi })
    if (r + 1 < richieste.length) { r++; st = 'gira'; eraVerde = false; return } // c'e' ancora un peso da mettere
    const mess = vettore(messi.map((q) => ({ grammi: q.grammi, serve: q.a })))
    resto = Math.hypot(voluto.x - mess.x, voluto.y - mess.y)
    st = 'verifica'
    tempo = 0
  }
  return {
    vista: { guarda: [c.x, c.y + 0.35, c.z + 0.02], largo: 0.86, alto: 1.48, su: 15, lato: 0 }, // lo schermo coi grammi sta sotto la barra e sotto il fumetto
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
          else if (correzioni < 1 && resto >= T_.correzione.min && resto <= T_.correzione.max) {
            // resta un po' di squilibrio: un altro peso per correggerlo (dove e quanto lo dice la macchina)
            correzioni++
            const mess = vettore(messi.map((q2) => ({ grammi: q2.grammi, serve: q2.a })))
            const manca = { x: voluto.x - mess.x, y: voluto.y - mess.y }
            richieste.push({ grammi: vicinoTaglio(Math.hypot(manca.x, manca.y)), serve: Math.atan2(manca.y, manca.x) })
            r = richieste.length - 1
            st = 'gira'
            eraVerde = false
          } else {
            st = 'fatto'
            const ok = resto < 6
            mostra({ testo: ok ? '0' : String(Math.round(resto)), ok })
            if (ok) suona.bene()
            G.mov.vai(0.9, () => {}).then(() => G.finito(ok ? 1 : limita(1 - resto / 40, 0.1, 0.9) - (correzioni ? 0.05 : 0), `${ok ? 0 : Math.round(resto)} g`))
          }
        }
      } else if (inMano !== 'ruota') vel *= Math.exp(-dt * (st === 'gira' ? 5 : 0.8))
      if (inMano !== 'ruota' && vel) giraRuota(G, G.giro + vel * dt)
      if (st === 'gira') {
        const s = scarto()
        mostra({ testo: testo(), scarto: s })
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
      const w = G.pesi.find((k) => k.userData.grammi === richieste[r].grammi)
      return [w.getWorldPosition(new T.Vector3()), cima]
    }
  }
}
