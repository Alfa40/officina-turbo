// I passi sul banco: cerchio, valvola, gomma, leve, aria, coperchio. Ogni passo riceve G (vedi ruota.js) e chiama
// G.finito(voto da 0 a 1, testo del voto) quando il lavoro è fatto.
import * as T from 'three'
import { N } from './dati.js'
import { suona, aria } from './suoni.js'
import { POSTI } from './posti.js'
import { RAD, limita, giroCorto, vibra, cade, molla, sposta, creaPosa } from './aiuti.js'
import { tra, capita, carattere } from './varia.js'

const SU = new T.Vector3(0, 1, 0)
// gradi che mancano al posto buono più vicino: un foro dei bulloni sulla spina e la valvola verso chi gioca
const mancano = (a) => N.cerchio.valvola.map((v) => giroCorto(a - v * RAD) / RAD).reduce((x, y) => (Math.abs(y) < Math.abs(x) ? y : x))
// visuale che guarda la valvola un po' dal suo lato
export function vistaValvola(G, largo, alto, su, verso = [0, 0, 0]) {
  const a = G.angolo
  const p = new T.Vector3(Math.cos(a) * 0.12, G.m.ruota[1] - 0.02, -Math.sin(a) * 0.12 + G.m.ruota[2] + 0.11)
  return { guarda: [p.x + verso[0], p.y + verso[1], p.z + verso[2]], largo, alto, su, lato: limita(Math.atan2(Math.cos(a), -Math.sin(a)) / RAD, -30, 30) * 0.8 }
}
const vicino = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const tondo = (v, n = 0) => v.toFixed(n).replace('.', ',')

// rimette un attrezzo al suo posto sul tappeto
export function riponi(G, nome) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(...POSTI[nome].r))
  return sposta(G, G.p[nome], G.posto(nome), q, 0.5, 0.1).then(suona.posa)
}

// ---------- 1. il cerchio sul supporto: un foro dei bulloni deve entrare nella spina ----------
export function passoCerchio(G) {
  const { ruota, m } = G
  const centro = new T.Vector3().fromArray(m.ruota)
  ruota.position.set(-0.41, m.banco + 0.085, 0.02)
  ruota.rotation.set(0, N.cerchio.parte * RAD, 0)
  const posa = creaPosa(G, ruota, {
    centro, raggio: 0.21, base: m.banco + 0.085, alta: centro.y + 0.16, pronta: centro.y + 0.045, tolleranza: N.cerchio.tolleranza, daSolo: 2.5,
    errore: mancano,
    async fatto() {
      const y = ruota.position.y
      const a0 = ruota.rotation.y
      const a1 = a0 - mancano(a0) * RAD
      setTimeout(() => { suona.metallo(); vibra(25) }, 170)
      await G.mov.vai(0.32, (q) => { ruota.position.set(centro.x, y + (centro.y - y) * q, centro.z); ruota.rotation.y = a0 + (a1 - a0) * Math.min(1, q * 2) }, cade)
      G.angolo = a1
      G.finito()
    }
  })
  const spina = new T.Vector3(centro.x + 0.054, centro.y + 0.069, centro.z)
  return { ...posa, vista: { guarda: [-0.15, 0.95, -0.02], largo: 0.96, alto: 1.05, su: 60, lato: 0 }, anima(dt) { posa.anima(dt); posa.stato() === 'pronto' || posa.stato() === 'finito' ? G.segno.via() : G.segno.metti(spina, SU, 0.024) } }
}

// ---------- 2. la valvola: si infila nel foro e si tira con il tira-valvole finché scatta ----------
export function passoValvola(G) {
  const { S, p, m } = G
  const { valvola: v, tiravalvole: t } = p
  const ruota = G.ruota
  ruota.updateMatrixWorld(true)
  const dir = new T.Vector3().fromArray(m.valvola.dir).transformDirection(ruota.matrixWorld)
  const foro = ruota.localToWorld(new T.Vector3(m.valvola.r, m.valvola.y, 0))
  const quat = new T.Quaternion().setFromUnitVectors(SU, dir)
  const dentro = foro.clone().addScaledVector(dir, -0.013)
  G.scena.attach(v)
  v.position.set(0.035, m.banco + 0.018, 0.43)
  v.rotation.set(Math.PI / 2, 0, 0.5)
  let st = 'prendi' // prendi, mano, infila, attrezzo, portaAttrezzo, tira, fatto
  const meta = new T.Vector3()
  const x = new T.Vector3()
  let da = null
  let tirata = 0
  const puntaV = () => v.position.clone().addScaledVector(dir, 0.036)
  const sopraDito = 46 // il pezzo sta sopra il dito, così si vede
  const portare = (d) => S.sulPiano(d.x, d.y - sopraDito, 'y', foro.y + 0.05, meta)
  return {
    vista: vistaValvola(G, 0.72, 0.86, 58, [0, 0, 0.05]),
    giu(d) {
      if (st === 'prendi' && vicino(d, S.aSchermo(v.position)) < 60) { st = 'mano'; portare(d); suona.prendi(); return true }
      x.copy(t.position).add(new T.Vector3(0, 0, 0.09))
      if (st === 'attrezzo' && vicino(d, S.aSchermo(x)) < 75) { st = 'portaAttrezzo'; portare(d); suona.prendi(); return true }
      if (st === 'tira' && vicino(d, S.aSchermo(t.position.clone().addScaledVector(dir, 0.09))) < 120) { da = { x: d.x, y: d.y }; return true }
      return false
    },
    async muovi(d) {
      if (st === 'mano') {
        portare(d)
        if (Math.min(vicino({ x: d.x, y: d.y - sopraDito }, S.aSchermo(foro)), vicino(d, S.aSchermo(foro))) < 44) {
          st = 'infila'
          suona.tac()
          await sposta(G, v, dentro, quat, 0.35, 0.02)
          st = 'attrezzo'
        }
      } else if (st === 'portaAttrezzo') {
        portare(d)
        const s = S.aSchermo(puntaV())
        if (Math.min(vicino({ x: d.x, y: d.y - sopraDito }, s), vicino(d, s)) < 48) {
          st = 'infila'
          da = { x: d.x, y: d.y }
          await sposta(G, t, puntaV().addScaledVector(dir, -0.008), quat, 0.22, 0.01)
          suona.tac()
          vibra(12)
          st = 'tira'
        }
      } else if (st === 'tira' && da) {
        const a = S.aSchermo(foro)
        const b = S.aSchermo(x.copy(foro).addScaledVector(dir, 0.1))
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
        tirata = Math.max(0, ((d.x - da.x) * (b.x - a.x) + (d.y - da.y) * (b.y - a.y)) / l)
        const cede = 0.0085 * (1 - Math.exp(-tirata / 55)) + (Math.random() - 0.5) * 0.0004 * Math.min(1, tirata / 60)
        v.position.copy(dentro).addScaledVector(dir, cede)
        t.position.copy(v.position).addScaledVector(dir, 0.028)
        if (tirata > N.valvola.tira) {
          st = 'fatto'
          suona.schiocco()
          vibra(30)
          const p0 = v.position.clone()
          const t0 = t.position.clone()
          await G.mov.vai(0.3, (q) => { v.position.lerpVectors(p0, foro, q); t.position.copy(t0).addScaledVector(dir, 0.05 * q) }, molla)
          ruota.attach(v)
          await riponi(G, 'tiravalvole')
          G.finito()
        }
      }
    },
    su() {
      if (st === 'mano') { st = 'prendi'; sposta(G, v, new T.Vector3(0.035, m.banco + 0.018, 0.43), null, 0.3, 0.02) }
      if (st === 'portaAttrezzo') { st = 'attrezzo'; riponi(G, 'tiravalvole') }
      if (st === 'tira') da = null
    },
    anima(dt) {
      const q = 1 - Math.exp(-dt * 20)
      if (st === 'mano') { v.position.lerp(meta, q); v.quaternion.slerp(quat, q) }
      if (st === 'portaAttrezzo') { t.position.lerp(meta, q); t.quaternion.slerp(quat, q) }
      if (st === 'tira' && !da && tirata > 0) { // lasciata a metà: torna indietro
        tirata = 0
        v.position.copy(dentro)
        t.position.copy(dentro).addScaledVector(dir, 0.028)
      }
      if (st === 'prendi' || st === 'mano') G.segno.metti(x.copy(foro).addScaledVector(dir, 0.004), dir, 0.016)
      else if (st === 'attrezzo' || st === 'portaAttrezzo') G.segno.metti(puntaV(), dir, 0.013)
      else G.segno.via()
    },
    mano() {
      if (st === 'prendi') return [v.position.clone(), foro]
      if (st === 'attrezzo') return [t.position.clone().add(new T.Vector3(0, 0, 0.09)), puntaV()]
      if (st === 'tira') return [t.position.clone().addScaledVector(dir, 0.06), t.position.clone().addScaledVector(dir, 0.3)]
      return null
    }
  }
}

// ---------- 3. la gomma: il punto giallo va vicino alla valvola ----------
export function passoGomma(G) {
  const { ruota, m, p } = G
  const g = p.gomma
  G.scena.attach(g)
  const base = m.banco + 0.1
  g.position.set(0.53, base, 0.02)
  g.rotation.set(0, G.angolo + N.gomma.parte * RAD, 0)
  g.visible = true
  G.forma('libera')
  const centro = new T.Vector3().fromArray(m.ruota)
  const posa = creaPosa(G, g, {
    centro, raggio: 0.31, base, alta: centro.y + 0.26, pronta: centro.y + 0.158, tolleranza: N.gomma.tolleranza,
    errore: (a) => giroCorto(a - G.angolo) / RAD,
    async fatto(e) {
      G.scarto = e * RAD
      const y0 = g.position.y
      const y1 = centro.y + 0.036
      setTimeout(() => { suona.gomma(); vibra(25) }, 200)
      await G.mov.vai(0.42, (q) => {
        g.position.y = y0 + (y1 - y0) * q
        G.valori.uDentro.value = G.valori.uTallone.value = 1 - Math.min(1, q) // il bordo sotto entra, quello sopra resta fuori
        g.rotation.x = 0.07 * Math.sin(q * Math.PI)
        g.rotation.z = 0.05 * Math.sin(q * Math.PI * 1.5) * (1 - q)
      }, cade)
      g.rotation.set(0, G.angolo + G.scarto, 0)
      G.forma('fuori')
      ruota.attach(g)
      const s = Math.abs(e)
      G.finito(s <= N.gomma.perfetto ? 1 : 1 - ((s - N.gomma.perfetto) / N.gomma.tolleranza) * 0.8, `${tondo(s)}°`)
    }
  })
  const dove = new T.Vector3()
  return {
    ...posa,
    vista: { guarda: [0.24, 0.95, -0.02], largo: 1.16, alto: 1.08, su: 61, lato: 0 },
    anima(dt) {
      posa.anima(dt)
      if (posa.stato() === 'finito') return G.segno.via()
      // l'anello sta dove deve finire il punto giallo
      const pronto = posa.stato() === 'pronto'
      const r = pronto ? 0.2245 : 0.172
      dove.set(centro.x + Math.cos(G.angolo) * r, centro.y + (pronto ? 0.262 : 0.068), centro.z - Math.sin(G.angolo) * r)
      G.segno.metti(dove, SU, pronto ? 0.021 : 0.018)
    }
  }
}

// ---------- 4. le leve: si gira attorno e il bordo entra nel cerchio ----------
export function passoLeve(G) {
  const { S, p, m } = G
  const centro = new T.Vector3().fromArray(m.ruota)
  const leva = p.leva
  const TUTTO = N.leve.giro * RAD
  const L = N.leve
  const { gomma: g } = p
  // ogni gomma e' diversa: dura (si va piano, ma scappa meno) o morbida (va in fretta, ma scappa subito)
  const car = carattere()
  const velMax = L.veloce * (car === 'duro' ? L.duro : car === 'morbido' ? L.morbido : 1)
  const scappaSoglia = L.scappa * (car === 'duro' ? L.scappaDuro : car === 'morbido' ? L.scappaMorbido : 1)
  // imprevisti: la leva scivola indietro a un certo punto, o la gomma si impunta e bisogna fermarsi un attimo
  let indietroA = capita() ? tra(0.3, 0.75) * TUTTO : -1
  let impuntaA = capita() ? tra(0.25, 0.85) * TUTTO : -1
  let blocca = 0
  let st = 'prendi' // prendi, mano, gira, fatto
  let inizio = 0
  let verso = 0
  let fatto = 0
  let dito = 0 // strada fatta dal dito, nel verso del giro
  let ang = 0
  let velocita = 0
  let scappate = 0
  let ferma = null
  let tac = 0
  const meta = new T.Vector3()
  const x = new T.Vector3()
  const angolo = (d) => { S.sulPiano(d.x, d.y, 'y', centro.y + 0.09, x); return { a: Math.atan2(-(x.z - centro.z), x.x - centro.x), r: Math.hypot(x.x - centro.x, x.z - centro.z) } }
  const posa = (o, a, alza) => {
    o.position.set(centro.x + Math.cos(a) * 0.204, centro.y + 0.089, centro.z - Math.sin(a) * 0.204)
    o.rotation.set(-alza, Math.atan2(Math.cos(a), -Math.sin(a)), 0, 'YXZ')
  }
  const fronte = () => inizio + (verso || 1) * fatto
  const manico = () => S.aSchermo(leva.localToWorld(x.set(0, 0.01, 0.2)))
  async function chiudi() {
    st = 'fatto'
    if (ferma) { G.scena.remove(ferma); ferma = null }
    suona.schiocco()
    suona.gomma()
    vibra(40)
    const y0 = g.position.y
    riponi(G, 'leva')
    await G.mov.vai(0.5, (q) => { G.valori.uDentro.value = Math.min(1, q); g.position.y = y0 * (1 - q) }, molla)
    G.forma('sgonfia')
    g.position.y = 0
    const voto = limita(1 - scappate * 0.3, 0.1, 1)
    G.finito(voto, `${tondo(voto * 100)}%`)
  }
  return {
    vista: { guarda: [0, 0.95, 0.03], largo: 0.82, alto: 1.22, su: 61, lato: 0 },
    giu(d) {
      if (st !== 'prendi' && st !== 'gira') return false
      leva.updateMatrixWorld()
      if (st === 'prendi') {
        if (Math.min(vicino(d, manico()), vicino(d, S.aSchermo(leva.localToWorld(x.set(0, 0.01, 0.09))))) > 70) return false
        st = 'mano'
        S.sulPiano(d.x, d.y, 'y', centro.y + 0.14, meta)
        suona.prendi()
        return true
      }
      const k = angolo(d)
      if (k.r < 0.06 || k.r > 0.62) return false
      ang = k.a
      dito = fatto
      return true
    },
    muovi(d) {
      const k = angolo(d)
      if (st === 'mano') {
        S.sulPiano(d.x, d.y, 'y', centro.y + 0.14, meta)
        if (k.r < 0.36) {
          if (!verso) inizio = k.a
          st = 'gira'
          ang = k.a
          dito = fatto
          velocita = 0
          suona.tac()
          vibra(12)
        }
      } else if (st === 'gira') {
        const da = giroCorto(k.a - ang)
        ang = k.a
        if (k.r < 0.05) return
        if (!verso) { dito += da; if (Math.abs(dito) > 0.12) { verso = Math.sign(dito); dito = Math.abs(dito) } } else dito = Math.max(fatto - 0.4, dito + da * verso)
      }
    },
    su() {
      if (st === 'mano') { st = 'prendi'; riponi(G, 'leva') }
      if (st === 'gira') dito = fatto
    },
    anima(dt) {
      const q = 1 - Math.exp(-dt * 18)
      if (st === 'mano') {
        leva.position.lerp(meta, q)
        leva.rotation.order = 'YXZ'
        leva.rotation.x += (-0.5 - leva.rotation.x) * q
      }
      if (st === 'gira') {
        const manca = verso ? dito - fatto : 0
        velocita += (manca / 0.12 - velocita) * Math.min(1, dt * 8)
        if (velocita > scappaSoglia || (blocca > 0 && manca > 0.55)) { // troppo veloce (o si spinge mentre la gomma e' impuntata): la leva scappa
          scappate++
          velocita = 0
          blocca = 0
          st = 'prendi'
          suona.scappa()
          vibra([20, 40, 20])
          riponi(G, 'leva')
          return
        }
        if (indietroA > 0 && fatto >= indietroA) { // la leva scivola: si perde un pezzo di strada
          indietroA = -1
          fatto = Math.max(0, fatto - L.indietro)
          dito = fatto
          velocita = 0
          suona.scappa()
          vibra([30, 30])
        }
        if (impuntaA > 0 && fatto >= impuntaA) { impuntaA = -1; blocca = L.impunta; suona.scappa(); vibra(30) }
        if (blocca > 0) blocca -= dt
        const avanti = blocca > 0 ? 0 : limita(manca, 0, velMax * dt)
        fatto += avanti
        tac += avanti
        if (tac > 0.3) { tac = 0; suona.gomma(); vibra(6) }
        const sforzo = limita(manca * 2, 0, 1)
        posa(leva, fronte(), 0.62 - 0.34 * sforzo)
        if (!ferma && fatto > 0.55) { // la seconda leva tiene fermo il punto di partenza
          ferma = leva.clone()
          posa(ferma, inizio, 0.2)
          G.scena.add(ferma)
          G.daTogliere.push(ferma)
        }
        const v = G.valori
        v.uInizio.value = inizio - G.angolo - G.scarto
        v.uVerso.value = verso || 1
        v.uFatto.value = fatto
        g.position.y = 0.036 * (1 - fatto / TUTTO) + 0.0015 * sforzo * Math.sin(fatto * 30) + (blocca > 0 ? 0.002 * Math.sin(performance.now() / 14) : 0)
        if (fatto >= TUTTO) chiudi()
      }
    },
    mano() {
      if (st === 'prendi') return [leva.localToWorld(new T.Vector3(0, 0.01, 0.2)), new T.Vector3(centro.x + (verso ? Math.cos(fronte()) : -0.1) * 0.25, centro.y + 0.09, centro.z - (verso ? Math.sin(fronte()) : -1) * 0.25)]
      if (st !== 'gira') return null
      return Array.from({ length: 13 }, (_, i) => { const a = fronte() + (verso || 1) * i * 0.2; return new T.Vector3(centro.x + Math.cos(a) * 0.33, centro.y + 0.09, centro.z - Math.sin(a) * 0.33) })
    }
  }
}

// ---------- 5. l'aria: pistola sulla valvola, si tiene premuto e si guarda il manometro ----------
export function passoAria(G) {
  const { S, p, m, ruota } = G
  const pist = p.pistola
  ruota.updateMatrixWorld(true)
  const dir = new T.Vector3().fromArray(m.valvola.dir).transformDirection(ruota.matrixWorld)
  const punta = ruota.localToWorld(new T.Vector3(m.valvola.r, m.valvola.y, 0)).addScaledVector(dir, 0.036)
  const fuori = new T.Vector3(Math.cos(G.angolo), 0, -Math.sin(G.angolo))
  fuori.addScaledVector(dir, -fuori.dot(dir)).normalize()
  const quat = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(fuori, dir), fuori, dir))
  const quadrante = punta.clone().addScaledVector(dir, 0.135).addScaledVector(fuori, 0.075)
  const A = N.aria
  let st = 'prendi' // prendi, mano, aggancia, gonfia, fatto
  let bar = 0
  let preme = false
  let pausa = 0
  let scatti = 0
  let colpo = 0
  let vbar = 0 // quanto sale la lancetta ora (bar al secondo): parte piano quando premi, si ferma subito quando togli il dito
  let premuto = 0 // secondi di aria dati in questa pressione
  let sfiata = 0 // bar che la valvola deve ancora perdere dopo aver tolto la boccuccia
  const giusta = tra(A.giustaMin, A.giustaMax) // la pressione giusta cambia da ruota a ruota
  const perdita = capita() // imprevisto: una piccola perdita, la lancetta scende piano da ferma
  G.man.zona?.(giusta) // la zona verde del manometro sta dove serve a questa ruota
  const meta = new T.Vector3()
  const presa = () => S.aSchermo(pist.localToWorld(new T.Vector3(0, 0.03, 0.17)))
  async function chiudi() {
    st = 'fatto'
    aria(0)
    suona.tac()
    const d = Math.abs(bar - giusta)
    await riponi(G, 'pistola')
    G.man.valore = 0
    G.finito(d <= A.verde ? 1 : limita(1 - (d - A.verde) * 1.7, 0.1, 0.95), tondo(bar, 1))
  }
  return {
    vista: vistaValvola(G, 0.74, 0.86, 54, [0, 0, 0.08]),
    giu(d) {
      pist.updateMatrixWorld()
      if (st === 'prendi' && vicino(d, presa()) < 95) { st = 'mano'; S.sulPiano(d.x, d.y - 60, 'y', punta.y + 0.06, meta); suona.prendi(); return true }
      if (st === 'gonfia' && vicino(d, S.aSchermo(quadrante)) < 190) { preme = true; return true }
      return false
    },
    muovi(d) {
      if (st !== 'mano') return
      S.sulPiano(d.x, d.y - 60, 'y', punta.y + 0.06, meta)
      const s = S.aSchermo(punta)
      if (Math.min(vicino({ x: d.x, y: d.y - 60 }, s), vicino(d, s)) < 55) {
        st = 'aggancia'
        sposta(G, pist, punta.clone().addScaledVector(dir, -0.004), quat, 0.35, 0.02).then(() => {
          st = 'gonfia'
          suona.tac()
          vibra(15)
          // il quadrante guarda dalla parte della valvola: la camera lo guarda da lì, un po' dall'alto, così si vede bene la lancetta
          pist.updateMatrixWorld(true)
          const mira = pist.localToWorld(new T.Vector3(0, 0.0735, 0.135))
          const fronte_ = new T.Vector3(0, 1, 0).transformDirection(pist.matrixWorld)
          const lato = Math.hypot(fronte_.x, fronte_.z) > 0.2 ? limita(Math.atan2(fronte_.x, fronte_.z) / RAD, -75, 75) : 0
          S.inquadra({ guarda: [mira.x, mira.y - 0.02, mira.z], largo: 0.36, alto: 0.46, su: 42, lato })
        })
      }
    },
    su() {
      if (st === 'mano') { st = 'prendi'; riponi(G, 'pistola') }
      if (st === 'gonfia' && preme && bar > 0.2) sfiata = A.sfiato * Math.min(1, premuto / 0.6) // un tocco brevissimo non ha gonfiato abbastanza per sfiatare
      premuto = 0
      preme = false
      pausa = 0
    },
    anima(dt) {
      const q = 1 - Math.exp(-dt * 18)
      if (st === 'mano') { pist.position.lerp(meta, q); pist.quaternion.slerp(quat, q * 0.5) }
      st === 'prendi' || st === 'mano' ? G.segno.metti(punta, dir, 0.014) : G.segno.via()
      if (st !== 'gonfia') return
      if (preme || sfiata <= 0) aria(preme ? 0.16 : 0, 1 + bar * 0.12)
      // l'aria entra solo finché premi e si ferma subito quando togli il dito; staccando la boccuccia la valvola sfiata un poco (A.sfiato)
      if (preme) { vbar += (A.alSecondo * (scatti < 2 ? 1.15 : 1) - vbar) * Math.min(1, dt * A.risposta); premuto += dt } else vbar = 0
      bar = Math.min(A.massima, bar + vbar * dt)
      if (sfiata > 0) {
        const quanto = Math.min(sfiata, (A.sfiato / A.sfiatoTempo) * dt, bar)
        bar -= quanto
        sfiata -= quanto
        aria(0.05, 1.5) // il soffio breve dell'aria che esce
      }
      if (perdita && !preme && sfiata <= 0 && bar > 0) bar = Math.max(0, bar - A.perdita * dt)
      if (scatti < 2 && bar > A.scatti[scatti]) { // i bordi della gomma scattano contro il cerchio
        scatti++
        colpo = 1
        suona.scatto()
        vibra(45)
      }
      colpo = Math.max(0, colpo - dt * 5)
      const v = G.valori
      v.uTallone.value += (scatti / 2 - v.uTallone.value) * Math.min(1, dt * 26)
      v.uGonfia.value = Math.min(1, bar / 1.5) + Math.max(0, bar - 2.4) * 0.35
      pist.position.copy(punta).addScaledVector(dir, -0.004 + colpo * 0.004 * Math.sin(colpo * 20))
      G.man.valore = bar
      G.man.trema = preme ? 0.05 : sfiata > 0 ? 0.03 : 0
      if (!preme && sfiata <= 0 && bar >= A.minima) { pausa += dt * 1000; if (pausa > A.attesa) chiudi() }
    },
    mano() {
      if (st === 'prendi') return [pist.localToWorld(new T.Vector3(0, 0.03, 0.17)), punta]
      if (st === 'gonfia' && bar < A.minima) { const k = punta.clone().addScaledVector(dir, 0.22); return [k, k] }
      return null
    }
  }
}

// ---------- 8. il coperchio: lo scasso sulla valvola, poi si preme tutto intorno ----------
export function passoCoperchio(G) {
  const { S, p, m, ruota } = G
  const c = p.copricerchio
  const centro = new T.Vector3().fromArray(m.ruota)
  const base = m.banco + 0.022
  G.scena.attach(c)
  c.position.set(0.58, base, 0.04)
  c.rotation.set(0, G.angolo + N.coperchio.parte * RAD, 0)
  c.visible = true
  const FINE = centro.y + 0.0785
  const premuti = new Set()
  let inclina = { x: 0, z: 0 }
  let fase = 'posa'
  let errore = 0
  const x = new T.Vector3()
  const perno = new T.Group() // per inclinarlo senza perdere il giro
  const posa = creaPosa(G, c, {
    centro, raggio: 0.2, base, alta: centro.y + 0.2, pronta: centro.y + 0.118, tolleranza: N.coperchio.tolleranza,
    errore: (a) => giroCorto(a - G.angolo) / RAD,
    async fatto(e) {
      errore = Math.abs(e)
      const y0 = c.position.y
      const a0 = c.rotation.y
      await G.mov.vai(0.25, (q) => { c.position.y = y0 + (FINE + 0.011 - y0) * q; c.rotation.y = a0 - e * RAD * q }, cade)
      suona.tac()
      G.scena.add(perno)
      perno.position.copy(c.position)
      perno.updateMatrixWorld(true)
      perno.attach(c)
      G.daTogliere.push(perno)
      fase = 'premi'
    }
  })
  const quarto = (i) => new T.Vector3(centro.x + Math.cos((i * Math.PI) / 2) * 0.16, FINE + 0.02, centro.z - Math.sin((i * Math.PI) / 2) * 0.16)
  async function chiudi() {
    fase = 'fatto'
    suona.metallo()
    vibra(30)
    ruota.attach(c)
    c.position.set(0, FINE - centro.y, 0)
    c.rotation.set(0, 0, 0)
    await G.mov.vai(0.35, () => {})
    G.finito(errore <= 4 ? 1 : 0.9)
  }
  return {
    vista: { guarda: [0.2, 0.95, -0.02], largo: 1.1, alto: 1.05, su: 60, lato: 0 },
    giu(d) {
      if (fase === 'posa') return posa.giu(d)
      if (fase !== 'premi') return false
      S.sulPiano(d.x, d.y, 'y', FINE, x)
      const dx = x.x - centro.x
      const dz = x.z - centro.z
      const r = Math.hypot(dx, dz)
      if (r > 0.27) return false
      if (r < 0.05) return true // al centro non scatta: bisogna premere sul bordo
      const i = (Math.round(Math.atan2(-dz, dx) / (Math.PI / 2)) + 4) % 4
      if (!premuti.has(i)) { premuti.add(i); suona.schiocco(); vibra(20) }
      inclina = { x: (dz / r) * 0.035, z: (-dx / r) * 0.035 }
      if (premuti.size === N.coperchio.scatti) setTimeout(chiudi, 130)
      return true
    },
    muovi: (d) => posa.muovi(d),
    torci: (a) => posa.torci(a),
    su() { if (fase === 'posa') posa.su() },
    anima(dt) {
      if (fase === 'posa') {
        posa.anima(dt)
        if (posa.stato() === 'pronto') G.segno.metti(x.set(centro.x + Math.cos(G.angolo) * 0.182, centro.y + 0.132, centro.z - Math.sin(G.angolo) * 0.182), SU, 0.022)
        else G.segno.metti(x.set(centro.x + Math.cos(G.angolo) * 0.16, centro.y + 0.07, centro.z - Math.sin(G.angolo) * 0.16), SU, 0.018)
      } else if (fase === 'premi') {
        G.segno.via()
        const q = 1 - Math.exp(-dt * 24)
        perno.rotation.x += (inclina.x - perno.rotation.x) * q
        perno.rotation.z += (inclina.z - perno.rotation.z) * q
        perno.position.y += (FINE + 0.011 * (1 - premuti.size / 4) - perno.position.y) * q
      }
    },
    mano() {
      if (fase === 'posa') return posa.mano()
      const i = [3, 0, 1, 2].find((k) => !premuti.has(k))
      return fase === 'premi' && i !== undefined ? [quarto(i), quarto(i)] : null
    }
  }
}
