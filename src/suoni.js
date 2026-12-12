// Suoni degli attrezzi generati nel codice. Partono solo dopo il primo tocco.
let c = null
let uscita = null
let rumoreBianco = null
let acceso = localStorage.getItem('esempi-suoni') !== 'no'

export const suoniAccesi = () => acceso
export function cambiaSuoni() {
  acceso = !acceso
  localStorage.setItem('esempi-suoni', acceso ? 'si' : 'no')
  if (uscita) uscita.gain.value = acceso ? 0.5 : 0
  return acceso
}

export function sveglia() {
  if (!c) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    c = new AC()
    uscita = c.createGain()
    uscita.gain.value = acceso ? 0.5 : 0
    uscita.connect(c.destination)
    rumoreBianco = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = rumoreBianco.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (c.state === 'suspended') c.resume()
}
document.addEventListener('visibilitychange', () => { if (c) document.hidden ? c.suspend() : c.resume() })

// colpo: alcune note che si spengono (il metallo suona) + un soffio di rumore (l'urto)
function colpo({ note = [], durata = 0.2, forte = 0.2, rumore = 0, filtro = 1800 }) {
  if (!c || !acceso) return
  const t = c.currentTime
  note.forEach((f, i) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.frequency.value = f * (0.985 + Math.random() * 0.03)
    g.gain.setValueAtTime(forte / (i + 1.3), t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + durata / (1 + i * 0.35))
    o.connect(g).connect(uscita)
    o.start(t)
    o.stop(t + durata)
  })
  if (rumore) {
    const s = c.createBufferSource()
    const f = c.createBiquadFilter()
    const g = c.createGain()
    s.buffer = rumoreBianco
    f.type = 'bandpass'
    f.frequency.value = filtro
    f.Q.value = 0.8
    g.gain.setValueAtTime(rumore, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.14, durata))
    s.connect(f).connect(g).connect(uscita)
    s.start(t, Math.random() * 0.5, 0.2)
  }
}

export const suona = {
  prendi: () => colpo({ note: [920, 1530], durata: 0.07, forte: 0.05, rumore: 0.08, filtro: 2600 }),
  posa: () => colpo({ note: [180], durata: 0.12, forte: 0.18, rumore: 0.22, filtro: 600 }),
  metallo: () => colpo({ note: [412, 1087, 1893, 2760], durata: 0.75, forte: 0.17, rumore: 0.3, filtro: 2200 }),
  gomma: () => colpo({ note: [86, 128], durata: 0.22, forte: 0.5, rumore: 0.25, filtro: 300 }),
  tac: () => colpo({ note: [1500, 2400], durata: 0.035, forte: 0.06, rumore: 0.12, filtro: 3200 }),
  schiocco: () => colpo({ note: [210, 640], durata: 0.11, forte: 0.35, rumore: 0.35, filtro: 1100 }),
  scatto: () => colpo({ note: [74, 148, 530, 1240], durata: 0.5, forte: 0.6, rumore: 0.6, filtro: 900 }),
  scappa: () => colpo({ note: [640, 655, 1710], durata: 0.3, forte: 0.15, rumore: 0.25, filtro: 3000 }),
  bip: () => colpo({ note: [1320], durata: 0.1, forte: 0.09 }),
  bene: () => [660, 880, 1180].forEach((f, i) => setTimeout(() => colpo({ note: [f], durata: 0.28, forte: 0.1 }), i * 85))
}

// suono che dura (aria, motore): si regola il volume e l'altezza mentre si lavora
function continuo(crea) {
  let n = null
  return (volume, altezza = 1) => {
    if (!c) return
    if (!n) { if (!volume) return; n = crea() }
    n.g.gain.setTargetAtTime(volume, c.currentTime, 0.04)
    n.alt?.(altezza)
  }
}
export const aria = continuo(() => {
  const s = c.createBufferSource()
  const f = c.createBiquadFilter()
  const g = c.createGain()
  s.buffer = rumoreBianco
  s.loop = true
  f.type = 'bandpass'
  f.frequency.value = 4200
  f.Q.value = 0.6
  g.gain.value = 0
  s.connect(f).connect(g).connect(uscita)
  s.start()
  return { g, alt: (a) => f.frequency.setTargetAtTime(4200 * a, c.currentTime, 0.1) }
})
export const motore = continuo(() => {
  const o = c.createOscillator()
  const f = c.createBiquadFilter()
  const g = c.createGain()
  o.type = 'sawtooth'
  f.type = 'lowpass'
  f.frequency.value = 420
  g.gain.value = 0
  o.connect(f).connect(g).connect(uscita)
  o.start()
  return { g, alt: (a) => o.frequency.setTargetAtTime(38 + 70 * a, c.currentTime, 0.08) }
})
