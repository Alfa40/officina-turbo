// Testo da una chiave di lingue/it.json (usato dai moduli comuni: pubblicità e acquisti).
import { testoPiatto } from './dati.js'
export const t = (k) => testoPiatto[k] ?? k
