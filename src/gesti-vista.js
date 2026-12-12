// Gesti della visuale nel lavoro a mano: un dito sullo sfondo gira la vista attorno al punto di lavoro; con due dita
// (che non stanno lavorando) si avvicina, si allontana e si sposta. La vista torna sola all'inquadratura giusta al passo dopo.
export function creaGestiVista(S) {
  let prima = null
  return {
    // dita: Map id -> {x, y}, già aggiornata con il movimento
    muovi(dita, dx = 0, dy = 0) {
      if (dita.size === 1) { S.gira(dx, dy); prima = null; return }
      if (dita.size !== 2) { prima = null; return }
      const [a, b] = [...dita.values()]
      const ora = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }
      if (prima) {
        S.zoom(ora.d / prima.d)
        S.scorri(ora.cx - prima.cx, ora.cy - prima.cy)
      }
      prima = ora
    },
    fine() { prima = null }
  }
}
