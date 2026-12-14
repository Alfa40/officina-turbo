// Colori dei modelli 3D scelti dall'officina (dati.json → colori3d).
// "materiale" cambia quel materiale in tutto il gioco; "pezzo/materiale" solo su quel pezzo (es. "pressa/giallo-macchina").
import { N } from './dati.js'

export function applicaColori(radice) {
  const C3 = N.colori3d
  if (!C3 || !radice) return
  for (const pezzo of radice.children) {
    const nome = pezzo.name
    const copie = new Map() // un materiale cambiato solo su questo pezzo si copia una volta
    pezzo.traverse((x) => {
      if (!x.isMesh || !x.material) return
      const lista = Array.isArray(x.material) ? x.material : [x.material]
      const nuovi = lista.map((m) => {
        const solo = C3[`${nome}/${m.name}`]
        const tutti = C3[m.name]
        if (!solo && !tutti) return m
        if (solo) {
          if (!copie.has(m)) { const c = m.clone(); c.color?.set(solo); copie.set(m, c) }
          return copie.get(m)
        }
        m.color?.set(tutti)
        return m
      })
      x.material = Array.isArray(x.material) ? nuovi : nuovi[0]
    })
  }
}
