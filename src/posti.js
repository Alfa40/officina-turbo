// Dove stanno attrezzi e pezzi quando nessuno li usa.
const mezzo = Math.PI / 2

// posizioni sul tappeto: x a destra, z verso chi guarda
export const POSTI = {
  tiravalvole: { p: [-0.1, 0.018, 0.335], r: [mezzo, 0, 0] },
  leva: { p: [-0.25, 0.014, 0.30], r: [0, -0.12, 0] },
  pistola: { p: [0.16, 0.009, 0.36], r: [0, mezzo, 0] }
}

export function posaAttrezzi(p, m) {
  for (const [k, v] of Object.entries(POSTI)) {
    p[k].position.set(v.p[0], m.banco + 0.006 + v.p[1], v.p[2])
    p[k].rotation.set(...v.r)
  }
}

// la valvola esce dal cerchio inclinata verso il centro
export function posaValvola(T, v, m, fuori = 0) {
  const d = new T.Vector3().fromArray(m.valvola.dir)
  v.position.set(m.valvola.r, m.valvola.y, 0).addScaledVector(d, fuori)
  v.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d)
}
