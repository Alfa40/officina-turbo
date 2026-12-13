// La gomma si deforma davvero: il bordo entra nel cerchio dove passa la leva, e i fianchi si tendono con l'aria.
// La forma cambia nella scheda video, punto per punto, secondo questi valori (vedi gomma.valori).
const DICHIARA = `
uniform float uInizio, uVerso, uFatto, uDentro, uTallone, uGonfia;
vec3 formaGomma( vec3 p ) {
  float r = length( p.xz );
  float ang = atan( -p.z, p.x );
  float d = mod( uVerso * ( ang - uInizio ), 6.2831853 );
  float s = smoothstep( 0.0, 0.35, d ) * ( 1.0 - smoothstep( uFatto - 0.42, uFatto + 0.04, d ) );
  s = mix( s, 1.0, uDentro );
  float bordo = 1.0 - smoothstep( 0.198, 0.268, r );
  float sopra = bordo * smoothstep( -0.01, 0.03, p.y );
  float nr = r + ( 1.0 - s ) * 0.022 * sopra;
  float y = p.y + ( 1.0 - s ) * 0.030 * sopra;
  float lato = sign( p.y ) * smoothstep( 0.0, 0.03, abs( p.y ) );
  y -= lato * ( 1.0 - uTallone ) * 0.017 * bordo;
  float fianco = smoothstep( 0.205, 0.245, r ) * ( 1.0 - smoothstep( 0.270, 0.306, r ) );
  y -= lato * ( 1.0 - uGonfia ) * 0.0085 * fianco;
  return vec3( p.x * nr / r, y, p.z * nr / r );
}
`

export function preparaGomma(T, gomma, ogniMaglia) {
  const valori = {
    uInizio: { value: 0 }, // angolo dove è partita la leva
    uVerso: { value: 1 }, // da che parte gira
    uFatto: { value: 0 }, // quanto bordo è entrato (radianti)
    uDentro: { value: 1 }, // 1 = tutto il bordo è dentro
    uTallone: { value: 1 }, // 1 = bordi scattati contro il cerchio
    uGonfia: { value: 1 } // 1 = fianchi tesi
  }
  const aggiungi = (m) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, valori)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DICHIARA)
        .replace('#include <begin_vertex>', 'vec3 transformed = formaGomma( position );')
    }
    m.customProgramCacheKey = () => 'gomma'
    return m
  }
  const ombra = aggiungi(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))
  ogniMaglia(gomma, (x) => {
    x.material = aggiungi(x.material.clone())
    x.customDepthMaterial = ombra
  })
  return valori
}

// copia ferma di una ruota già finita: la gomma tiene la forma di adesso anche se la gomma vera poi cambia (stessi materiali e ombre)
let nCongelate = 0
export function congelaGomma(T, radice, valori) {
  const fissi = Object.fromEntries(Object.entries(valori).map(([k, v]) => [k, { value: v.value }]))
  const chiave = `gomma-ferma-${++nCongelate}`
  const aggiungi = (m) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, fissi)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DICHIARA)
        .replace('#include <begin_vertex>', 'vec3 transformed = formaGomma( position );')
    }
    m.customProgramCacheKey = () => chiave
    return m
  }
  const ombra = aggiungi(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))
  radice.traverse((x) => {
    if (!x.isMesh || x.material?.customProgramCacheKey?.() !== 'gomma') return
    x.material = aggiungi(x.material.clone())
    x.customDepthMaterial = ombra
  })
}
