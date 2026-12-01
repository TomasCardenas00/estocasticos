/**
 * Colores y tiempos para lo que no usa clases de Tailwind (SVG, Chart.js, D3).
 * Deben coincidir con las variables de src/index.css.
 */
export const palette = {
  background: '#0c1320',
  panel: '#152030',
  card: '#182434',
  border: '#293649',
  text: '#e2e8f0',
  muted: '#94a3b8',
  /** Copias normales (de referencia). */
  reference: '#59cbb7',
  /** Copias mutantes (variante estudiada). */
  variant: '#ec817e',
} as const

/** Duraciones en segundos para Motion. */
export const timing = {
  duplicate: 0.6,
  distribute: 0.9,
  select: 0.4,
} as const

/** true si el usuario pidió reducir animaciones en su sistema. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
