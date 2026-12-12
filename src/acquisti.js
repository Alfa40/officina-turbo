// Modulo unico degli acquisti con soldi veri (regola 09 "Acquisti").
// Il servizio vero degli store (es. RevenueCat o il plugin acquisti di Capacitor) si collega SOLO qui, dentro SERVIZI.
// Il resto del gioco usa solo: preparaAcquisti(), compra(idPacchetto).
import { t } from './lingue.js'

const SERVIZI = {
  // Acquisto di prova: una schermata di 2 secondi, nessun pagamento vero.
  finto: {
    async prepara() {},
    compra() {
      return new Promise((risolvi) => {
        const velo = document.createElement('div')
        velo.className = 'pubb-finta'
        velo.innerHTML = `<div><div>${t('acq.prova')}</div><div class="conto">…</div></div>`
        ;(document.getElementById('gioco') || document.body).appendChild(velo)
        setTimeout(() => { velo.remove(); risolvi(true) }, 2000)
      })
    }
  }
  // store: { prepara: carica prodotti e prezzi, compra: pagamento dello store, ripristina acquisti } — da collegare
}

let servizio = SERVIZI.finto
let inCorso = false

export async function preparaAcquisti(nome = 'finto') {
  servizio = SERVIZI[nome] || SERVIZI.finto
  try { await servizio.prepara() } catch { servizio = SERVIZI.finto }
}

// Restituisce true solo se il pagamento è andato a buon fine.
export async function compra(idPacchetto) {
  if (inCorso) return false
  inCorso = true
  try {
    return (await servizio.compra(idPacchetto)) === true
  } catch {
    return false
  } finally {
    inCorso = false
  }
}
