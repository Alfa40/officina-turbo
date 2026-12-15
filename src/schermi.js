// Quadranti disegnati: manometro della pistola, schermo dell'equilibratrice, numeri dei pesi.
import * as T from 'three'
import { COLORI, N } from './dati.js'

const FONT = 'Inter, sans-serif'

function tela(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return { c, x: c.getContext('2d'), t }
}

// manometro: quadrante fermo e lancetta che gira. Raggio .035 m, guarda verso +y, alto del disegno verso -z
export function creaManometro() {
  const { c, x, t } = tela(512, 512)
  const A = N.aria
  const angolo = (bar) => (-225 + (270 * bar) / 4) * (Math.PI / 180)
  // il quadrante si disegna di nuovo quando cambia la pressione giusta (diversa da ruota a ruota)
  function disegna(giusta) {
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.fillStyle = '#f3f1ea'
  x.fillRect(0, 0, 512, 512)
  x.translate(256, 256)
  const arco = (da, a, col, spesso = 26) => {
    x.beginPath()
    x.arc(0, 0, 196, angolo(da), angolo(a))
    x.strokeStyle = col
    x.lineWidth = spesso
    x.stroke()
  }
  arco(0, 4, '#d9d6cc')
  arco(2.5, 4, COLORI.rosso)
  arco(giusta - A.verde, giusta + A.verde, COLORI.verde, 40)
  x.fillStyle = x.strokeStyle = '#26282b'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = `700 46px ${FONT}`
  for (let i = 0; i <= 40; i++) {
    const a = angolo(i / 10)
    const lungo = i % 10 === 0 ? 40 : i % 5 === 0 ? 28 : 16
    x.lineWidth = i % 10 === 0 ? 8 : 4
    x.beginPath()
    x.moveTo(Math.cos(a) * 208, Math.sin(a) * 208)
    x.lineTo(Math.cos(a) * (208 - lungo), Math.sin(a) * (208 - lungo))
    x.stroke()
    if (i % 10 === 0) x.fillText(i / 10, Math.cos(a) * 132, Math.sin(a) * 132)
  }
  x.font = `600 34px ${FONT}`
  x.fillText('bar', 0, 104)
  x.setTransform(1, 0, 0, 1, 0, 0)
  t.needsUpdate = true
  }
  disegna(A.giusta)
  const g = new T.Group()
  const disco = new T.Mesh(new T.CircleGeometry(0.0352, 48), new T.MeshStandardMaterial({ map: t, roughness: 0.5 }))
  disco.rotation.x = -Math.PI / 2
  const forma = new T.Shape([[-0.0012, -0.007], [0.0012, -0.007], [0.0004, 0.0265], [-0.0004, 0.0265]].map((p) => new T.Vector2(...p)))
  const lancetta = new T.Mesh(new T.ShapeGeometry(forma), new T.MeshStandardMaterial({ color: 0xc2281d, roughness: 0.4, side: T.DoubleSide }))
  lancetta.rotation.x = -Math.PI / 2
  lancetta.position.y = 0.0022
  const perno = new T.Mesh(new T.CylinderGeometry(0.003, 0.0034, 0.0024, 20), new T.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.4 }))
  perno.position.y = 0.003
  g.add(disco, lancetta, perno)
  let mostrato = 0
  return {
    gruppo: g,
    zona: disegna,
    // la lancetta insegue il valore con un piccolo tremolio
    segna(bar, dt, trema = 0) {
      mostrato += (bar - mostrato) * Math.min(1, dt * 14)
      lancetta.rotation.z = -angolo(mostrato + (Math.random() - 0.5) * trema) - Math.PI / 2
    }
  }
}

// schermo dell'equilibratrice: grammi, frecce per girare la ruota, barra verde quando il punto è in alto
export function creaSchermo(largo = 0.48, alto = 0.28) {
  const { c, x, t } = tela(768, 448)
  const m = new T.Mesh(new T.PlaneGeometry(largo, alto), new T.MeshBasicMaterial({ map: t, toneMapped: false }))
  let ultimo = ''
  const freccia = (px, verso, accesa) => {
    x.fillStyle = accesa ? COLORI.giallo : '#2d3a42'
    x.beginPath()
    x.moveTo(px + verso * 46, 224)
    x.lineTo(px - verso * 34, 160)
    x.lineTo(px - verso * 34, 288)
    x.fill()
  }
  function mostra({ testo = '', scarto = null, ok = false, attesa = -1 }) {
    const chiave = `${testo}|${scarto === null ? '' : Math.round(scarto)}|${ok}|${Math.round(attesa * 24)}`
    if (chiave === ultimo) return
    ultimo = chiave
    x.fillStyle = '#16212a'
    x.fillRect(0, 0, c.width, c.height)
    const verde = scarto !== null && Math.abs(scarto) <= N.pesi.verde
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillStyle = ok || verde ? '#7fdc98' : '#f2f5f7'
    x.font = `800 ${testo.length > 4 ? 120 : 168}px ${FONT}`
    x.fillText(testo, 384, 205)
    if (scarto !== null) {
      freccia(86, -1, !verde && scarto < 0)
      freccia(682, 1, !verde && scarto > 0)
      for (let i = -5; i <= 5; i++) {
        const qui = Math.round(T.MathUtils.clamp(scarto / 14, -5, 5)) === i
        x.fillStyle = verde ? COLORI.verde : qui ? COLORI.giallo : '#2d3a42'
        x.beginPath()
        x.roundRect(384 + i * 50 - 19, 356, 38, 38, 10)
        x.fill()
      }
    }
    if (attesa >= 0) {
      x.fillStyle = '#2d3a42'
      x.beginPath()
      x.roundRect(134, 360, 500, 30, 15)
      x.fill()
      x.fillStyle = COLORI.giallo
      x.beginPath()
      x.roundRect(134, 360, Math.max(30, 500 * attesa), 30, 15)
      x.fill()
    }
    t.needsUpdate = true
  }
  mostra({})
  return { maglia: m, mostra }
}

// etichette dei grammi davanti a ogni scomparto del vassoio
export function creaEtichette(largo) {
  const { c, x, t } = tela(1024, 96)
  x.fillStyle = '#f2b61c'
  x.fillRect(0, 0, 1024, 96)
  x.fillStyle = '#232528'
  x.font = `800 72px ${FONT}`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  N.pesi.tagli.forEach((g, i) => x.fillText(g, 128 + i * 256, 51))
  t.needsUpdate = true
  return new T.Mesh(new T.PlaneGeometry(largo, (largo * 96) / 1024), new T.MeshStandardMaterial({ map: t, roughness: 0.5 }))
}
