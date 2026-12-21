// Aiuti comuni ai passi del montaggio: movimenti, mano che mostra il gesto, anello sul punto giusto, posa di un pezzo tondo.
import * as T from 'three'
import { COLORI, N } from './dati.js'
import { suona } from './suoni.js'

export const RAD = Math.PI / 180
export const limita = T.MathUtils.clamp
export const giroCorto = (a) => Math.atan2(Math.sin(a), Math.cos(a)) // angolo tra -180 e 180 gradi
let vibraOn = localStorage.getItem('esempi-vibra') !== 'no'
export const vibraAccesa = () => vibraOn
export function cambiaVibra() {
  vibraOn = !vibraOn
  localStorage.setItem('esempi-vibra', vibraOn ? 'si' : 'no')
  return vibraOn
}
export const vibra = (ms) => { if (vibraOn) navigator.vibrate?.(ms) }

// curve di movimento
export const piano = (q) => q * q * (3 - 2 * q)
export const cade = (q) => { // gravità con un piccolo rimbalzo
  if (q < 0.7) return (q / 0.7) ** 2
  const t = (q - 0.7) / 0.3
  return 1 - 0.07 * 4 * t * (1 - t)
}
export const molla = (q) => 1 - Math.exp(-6 * q) * Math.cos(11 * q)

export function creaMovimenti() {
  const attivi = new Set()
  return {
    vai: (durata, f, curva = piano) => new Promise((fatto) => attivi.add({ t: 0, durata, f, curva, fatto })),
    passo(dt) {
      for (const a of attivi) {
        a.t += dt
        const q = Math.min(1, a.t / a.durata)
        a.f(q >= 1 ? 1 : a.curva(q))
        if (q >= 1) { attivi.delete(a); a.fatto() }
      }
    },
    ferma: () => attivi.clear()
  }
}

// porta un oggetto da dove si trova a un altro posto, con un arco
export function sposta(G, o, pos, quat, durata = 0.45, arco = 0.06, curva = piano) {
  const p0 = o.position.clone()
  const q0 = o.quaternion.clone()
  const p1 = new T.Vector3().copy(pos)
  return G.mov.vai(durata, (q) => {
    o.position.lerpVectors(p0, p1, q)
    o.position.y += Math.sin(Math.min(1, q) * Math.PI) * arco
    if (quat) o.quaternion.slerpQuaternions(q0, quat, Math.min(1, q))
  }, curva)
}

// ---------- mano: segue un percorso di punti della scena ----------
// Prima di ogni gesto nuovo la mano si vede subito; dopo il primo tentativo
// torna solo se il giocatore resta fermo (N.aiutoAncora).
export function creaMano(el, S) {
  let fermo = 0
  let vista = false // il gesto attuale è già stato provato
  let giu = false // un dito è sullo schermo
  let t = 0
  let prima = null // inizio del percorso nel fotogramma prima (sullo schermo)
  let lunghezza = 0
  const nuovo = () => { fermo = 0; vista = false; t = 0; prima = null; el.classList.remove('si') }
  return {
    tocco: () => { fermo = 0; giu = true; el.classList.remove('si') },
    lascia: (provato) => { fermo = 0; giu = false; if (provato) vista = true },
    nuovo,
    subito: () => { fermo = 99 },
    passo(dt, percorso) {
      fermo += dt
      // gesto nuovo: compare un percorso, cambia forma o salta in un altro punto
      const sch = (p) => p.schermo || S.aSchermo(p) // un punto della scena o dello schermo
      const ora = percorso ? sch(percorso[0]) : null
      if (ora && (!prima || percorso.length !== lunghezza || Math.hypot(ora.x - prima.x, ora.y - prima.y) > 60)) {
        vista = false
        t = 0
      }
      prima = ora
      lunghezza = percorso ? percorso.length : 0
      if (!percorso || giu || fermo < (vista ? N.aiutoAncora : N.aiutoDopo)) return el.classList.remove('si')
      t = (t + dt / 2) % 1
      el.classList.add('si')
      const q = piano(limita((t - 0.15) / 0.65, 0, 1)) * (percorso.length - 1)
      const i = Math.min(percorso.length - 2, Math.floor(q))
      const a = sch(percorso[i])
      const b = sch(percorso[i + 1])
      const preme = t > 0.1 && t < 0.88 ? 0.86 : 1
      el.style.transform = `translate(${a.x + (b.x - a.x) * (q - i)}px, ${a.y + (b.y - a.y) * (q - i)}px) scale(${preme})`
    }
  }
}

export function creaSegno(scena) {
  const m = new T.Mesh(new T.RingGeometry(0.8, 1, 40), new T.MeshBasicMaterial({ color: COLORI.segno, side: T.DoubleSide, toneMapped: false }))
  m.visible = false
  scena.add(m)
  let raggio = 0.02
  let t = 0
  return {
    metti(pos, normale, r) {
      m.visible = true
      m.position.copy(pos)
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normale)
      raggio = r
    },
    via: () => { m.visible = false },
    passo(dt) { t += dt; m.scale.setScalar(raggio * (1 + 0.12 * Math.sin(t * 5))) }
  }
}

// ---------- pezzo tondo da portare al centro, girare e lasciar cadere (cerchio, gomma, coperchio) ----------
// o: oggetto (gira attorno a y). c: { centro, raggio, base, alta, pronta, errore(), tolleranza, daSolo, fatto(errore) }
export function creaPosa(G, o, c) {
  const { S } = G
  let st = 'fermo'
  const meta = o.position.clone()
  let giro = o.rotation.y
  const inizio = o.position.clone()
  let dito = { x: 0, y: 0 } // distanza sullo schermo tra il dito e il centro del pezzo
  const p = new T.Vector3()
  let ang = 0
  const prima = o.position.clone()
  const angolo = (d) => { S.sulPiano(d.x, d.y, 'y', c.pronta, p); return Math.atan2(-(p.z - c.centro.z), p.x - c.centro.x) }
  const giu_ = () => { st = 'finito'; o.rotation.set(0, giro, 0); c.fatto(c.errore(giro)) }
  return {
    stato: () => st,
    giu(d) {
      if (st === 'finito') return false
      S.sulPiano(d.x, d.y, 'y', st === 'pronto' ? c.pronta : o.position.y, p)
      const dove = st === 'pronto' ? c.centro : o.position
      if (Math.hypot(p.x - dove.x, p.z - dove.z) > c.raggio * 1.25) return false
      if (st === 'pronto') { ang = angolo(d); return true }
      st = 'mano'
      const s = S.aSchermo(o.position)
      dito = { x: s.x - d.x, y: s.y - d.y }
      suona.prendi()
      return true
    },
    muovi(d) {
      if (st === 'mano') {
        S.sulPiano(d.x + dito.x, d.y + dito.y, 'y', c.alta, p)
        meta.set(limita(p.x, -0.75, 0.75), c.alta, limita(p.z, -0.5, 0.5))
        if (Math.hypot(meta.x - c.centro.x, meta.z - c.centro.z) < N.aggancio) {
          st = 'pronto'
          meta.set(c.centro.x, c.pronta, c.centro.z)
          ang = angolo(d)
          suona.tac()
          vibra(12)
        }
      } else if (st === 'pronto') {
        const a = angolo(d)
        // vicino al centro l'angolo del dito non vuol dire niente
        if (Math.hypot(p.x - c.centro.x, p.z - c.centro.z) > 0.05) this.torci(giroCorto(a - ang))
        ang = a
      }
    },
    torci(da) {
      if (st !== 'mano' && st !== 'pronto') return
      giro += da
      if (st === 'pronto' && c.daSolo && Math.abs(c.errore(giro)) < c.daSolo && o.position.y - c.pronta < 0.01) giu_()
    },
    su() {
      if (st === 'mano') { st = 'fermo'; meta.copy(inizio); setTimeout(suona.posa, 160) }
      if (st === 'pronto' && Math.abs(c.errore(giro)) < c.tolleranza) giu_()
    },
    anima(dt) {
      if (st === 'finito') return
      const q = 1 - Math.exp(-dt * 16)
      prima.copy(o.position)
      o.position.lerp(meta, q)
      // in mano si inclina un poco nel verso in cui va
      const ix = st === 'mano' ? limita((o.position.z - prima.z) / dt, -1, 1) * 0.16 : 0
      const iz = st === 'mano' ? limita(-(o.position.x - prima.x) / dt, -1, 1) * 0.16 : 0
      o.rotation.x += (ix - o.rotation.x) * q * 0.6
      o.rotation.z += (iz - o.rotation.z) * q * 0.6
      o.rotation.y += (giro - o.rotation.y) * Math.min(1, q * 1.6)
    },
    // percorso della mano: prima al centro, poi un arco nel verso giusto
    mano() {
      if (st === 'fermo') return [o.position.clone(), new T.Vector3(c.centro.x, c.alta, c.centro.z)]
      if (st !== 'pronto') return null
      const e = c.errore(giro)
      if (Math.abs(e) < c.tolleranza * 0.5) return null
      const da = -70 * RAD
      const arco = limita(-e * RAD, -1.4, 1.4)
      return Array.from({ length: 9 }, (_, i) => {
        const a = da + (arco * i) / 8
        return new T.Vector3(c.centro.x + Math.cos(a) * c.raggio, c.pronta, c.centro.z - Math.sin(a) * c.raggio)
      })
    }
  }
}
