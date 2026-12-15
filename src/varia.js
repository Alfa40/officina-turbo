// Variabilita' dei lavori a mano degli ordini speciali (tutti i reparti): ogni pezzo e' un po' diverso e ogni tanto
// capita un imprevisto. Numeri in dati.json -> mano.varia (e nei dati di ogni passo), non qui.
import { N } from './dati.js'

const V = N.mano.varia
export const tra = (a, b) => a + Math.random() * (b - a)
export const scegli = (lista) => lista[Math.floor(Math.random() * lista.length)]

// true una volta ogni tanto: "prob" e' il numero di dati.json (di base mano.varia.imprevisto)
export const capita = (prob = V.imprevisto) => Math.random() < prob

// Carattere del pezzo: 'duro', 'morbido' o 'normale' (per le gomme: duro = piano e con forza, morbido = scappa piu' facilmente)
export function carattere() {
  const x = Math.random()
  return x < V.caratteri.duro ? 'duro' : x < V.caratteri.duro + V.caratteri.morbido ? 'morbido' : 'normale'
}

// Varianti di un passo "tieni premuto": zona verde in un punto a caso (piu' stretta o larga), barra piu' lenta o veloce,
// e a volte un rallentamento a meta' (la macchina si impunta: bisogna aspettare)
export function varianteTieni(base) {
  const T = V.tieni
  const larga = (base.verde[1] - base.verde[0]) * tra(0.7, 1) // piu' stretta di prima
  const da = tra(T.verdeMin, Math.min(T.verdeMax - larga, T.verdeMax))
  return {
    verde: [da, da + larga],
    sale: base.sale * tra(T.sale[0], T.sale[1]),
    rallenta: capita() ? { a: tra(0.3, 0.55), sec: T.rallentaSec, forza: T.rallenta } : null
  }
}

// Varianti di un passo "segui la strada": si perde piu' facilmente o con piu' tolleranza
export const varianteSegui = () => ({ fuori: tra(V.segui.fuori[0], V.segui.fuori[1]), tolleranza: tra(V.segui.tolleranza[0], V.segui.tolleranza[1]) })

// Quanto deve essere preciso l'aggancio di un pezzo trascinato (1 = come prima, meno = piu' difficile)
export const varianteAggancio = () => tra(V.trascina.aggancio[0], V.trascina.aggancio[1])
