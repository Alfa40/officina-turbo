// I 4 aspetti dei macchinari (regole-reparti.md, punto 4): sempre più attrezzati ai livelli 1, 5, 10, 15 (dati.json → capannone.aspetti).
// Sono modelli di Blender (modelli/aspetti.glb, da dati/studio3d/vorrei-un-gioco/aspetti.py): un nodo "<macchinario>-<2|3|4>" per stadio,
// ogni stadio si somma ai precedenti. Al livello massimo le luci (StatoLuce, StatoBlu) diventano verdi. Si ricostruisce solo quando cambia l'aspetto.
import * as T from 'three'

const VERDE = new T.Color(0x4caf6a)

// numero dell'aspetto (1..4) secondo il livello e le soglie di dati.json
export const aspettoDi = (livello, soglie) => soglie.reduce((a, s, i) => (livello >= s ? i + 1 : a), 1)

// materiali verdi condivisi per le luci del livello massimo (uno per materiale di Blender)
const verdi = new Map()
function luceVerde(mat) {
  if (!verdi.has(mat)) { const m = mat.clone(); m.color.copy(VERDE); verdi.set(mat, m) }
  return verdi.get(mat)
}

// aggiunge o rifà l'aspetto di un macchinario: chiamarla quando il livello cambia. modelli = Z.aspetti
export function aspetto(m, C, modelli) {
  if (m.edificio || m.arredo || !modelli) return
  const asp = aspettoDi(m.livello, C.aspetti)
  const massimo = m.livello >= C.livelloMassimoMacchina
  const chiave = `${asp}${massimo}`
  if (m.aspettoChiave === chiave) return
  m.aspettoChiave = chiave
  if (m.aspettoG) m.perno.remove(m.aspettoG)
  m.aspettoG = null
  if (asp < 2) return
  const g = new T.Group()
  for (let k = 2; k <= asp; k++) {
    const nodo = modelli[`${m.nome}-${k}`]
    if (!nodo) continue
    const c = nodo.clone(true) // la geometria e i materiali restano quelli del modello (condivisi)
    if (massimo) c.traverse((x) => { if (x.isMesh && Array.isArray(x.material)) x.material = x.material.map((q) => (q.name.startsWith('Stato') ? luceVerde(q) : q)); else if (x.isMesh && x.material.name.startsWith('Stato')) x.material = luceVerde(x.material) })
    g.add(c)
  }
  m.aspettoG = g
  m.perno.add(g)}
