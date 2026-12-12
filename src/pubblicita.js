// Modulo unico delle pubblicità (regola 09).
// Il servizio vero (es. AdMob con Capacitor) si collega SOLO qui, dentro SERVIZI.
// Il resto del gioco usa solo: preparaPubblicita(), premioDisponibile(), mostraPremio(tipo).
import { t } from './lingue.js'

const SERVIZI = {
  // Pubblicità finta di prova: 5 secondi con conto alla rovescia, poi il premio.
  finto: {
    async prepara() {},
    disponibile: () => true,
    mostra() {
      return new Promise((risolvi) => {
        const velo = document.createElement('div')
        velo.className = 'pubb-finta'
        let conto = 5
        velo.innerHTML = `<div><div>${t('pubb.prova')}</div><div class="conto">${conto}</div></div>`
        ;(document.getElementById('gioco') || document.body).appendChild(velo)
        const giro = setInterval(() => {
          conto -= 1
          velo.querySelector('.conto').textContent = conto
          if (conto <= 0) {
            clearInterval(giro)
            velo.remove()
            risolvi(true)
          }
        }, 1000)
      })
    }
  }
  // admob: { prepara: consenso GDPR + ATT + carica video, disponibile, mostra } — da collegare per gli store
}

let servizio = SERVIZI.finto
let inCorso = false

export async function preparaPubblicita(nome = 'finto') {
  servizio = SERVIZI[nome] || SERVIZI.finto
  try { await servizio.prepara() } catch { servizio = SERVIZI.finto }
}

export function premioDisponibile() {
  return !inCorso && servizio.disponibile()
}

// Restituisce true solo se la pubblicità è stata vista fino alla fine.
export async function mostraPremio(tipo) {
  if (!premioDisponibile()) return false
  inCorso = true
  try {
    return (await servizio.mostra(tipo)) === true
  } catch {
    return false
  } finally {
    inCorso = false
  }
}
