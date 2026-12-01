/** Tipos compartidos entre el modelo y la interfaz. */

export type Matrix = number[][]
export type Vector = number[]

/** Límites operativos de la interfaz (no son restricciones matemáticas). */
export const MIN_COPIES = 1
export const MAX_COPIES = 30

export interface SimulationConfig {
  /** N: número de subunidades (copias) por célula. */
  totalCopies: number
  /** i₀: copias mutantes en la célula inicial. */
  initialMutants: number
  /** Semilla del generador aleatorio. */
  seed: string
  /** Milisegundos entre generaciones en reproducción automática. */
  intervalMs: number
}

export interface Cell {
  totalCopies: number
  mutantCopies: number
}

/**
 * Resultado de una división celular.
 * `copies[k]` describe las N copias de la hija k: true = mutante, false = normal.
 * La animación debe usar exactamente estos arreglos.
 */
export interface Generation {
  /** Número de la generación (1 = primera división). */
  index: number
  parent: Cell
  daughters: readonly [Cell, Cell]
  copies: readonly [readonly boolean[], readonly boolean[]]
  selectedDaughter: 0 | 1
}

export interface SimulationSnapshot {
  config: SimulationConfig
  generation: number
  currentCell: Cell
  history: readonly Generation[]
  /** Trayectoria X₀, X₁, …, Xₜ para la gráfica de evolución. */
  trajectory: readonly number[]
  absorbed: boolean
}

export type StateType = 'recurrente positivo' | 'transitorio'

export interface AbsorptionResult {
  /** Estados transitorios, en orden. */
  transient: number[]
  /** Estados absorbentes, en orden. */
  absorbing: number[]
  /** Matriz fundamental F = (I − Q)⁻¹. */
  fundamental: Matrix
  /** Tiempo medio de absorción t = F·1, alineado con `transient`. */
  meanTime: Vector
  /** B = F·R: filas = transitorios, columnas = absorbentes. */
  probabilities: Matrix
}

export interface MonteCarloResult {
  runs: number
  /** Fracción de trayectorias absorbidas en N. */
  fixationRate: number
  /** Generaciones promedio hasta la absorción. */
  meanTime: number
  /** Generaciones hasta la absorción de cada trayectoria (para histogramas). */
  times: number[]
  /** Estado final de cada trayectoria (0 o N). */
  finals: number[]
}
