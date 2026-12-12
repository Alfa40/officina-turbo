// Numeri (dati.json) e testi (lingue/it.json) del gioco: i ritocchi si fanno lì, anche dall'officina (Numeri, Testi).
const base = new URL('../', import.meta.url)
const leggi = (f) => fetch(new URL(f, base), { cache: 'no-cache' }).then((r) => r.json())
const [dati, piatti] = await Promise.all([leggi('dati.json'), leggi('lingue/it.json')])

// "capannone.voci.livello" -> { capannone: { voci: { livello } } }; i numeri diventano elenchi
function apri(piatto) {
  const out = {}
  for (const [k, v] of Object.entries(piatto)) {
    const p = k.split('.')
    let o = out
    p.forEach((s, i) => {
      if (i === p.length - 1) o[s] = v
      else o = o[s] ??= /^\d+$/.test(p[i + 1]) ? [] : {}
    })
  }
  return out
}

export const N = dati
export const COLORI = dati.colori
export const TESTI = apri(piatti)
export const testoPiatto = piatti
