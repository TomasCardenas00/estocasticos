/**
 * Simulación estocástica: RNG con semilla, división celular, motor y Monte Carlo.
 */
import seedrandom from 'seedrandom'
import { transitionMatrix } from './markov'
import {
  MAX_COPIES,
  MIN_COPIES,
  type Cell,
  type Generation,
  type Matrix,
  type MonteCarloResult,
  type SimulationConfig,
  type SimulationSnapshot,
  type Vector,
} from './types'

export type Rng = () => number

export function createRng(seed: string): Rng {
  return seedrandom(seed)
}

/** Fisher–Yates sobre una copia del arreglo. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items]
  for (let k = a.length - 1; k > 0; k--) {
    const r = Math.floor(rng() * (k + 1))
    ;[a[k], a[r]] = [a[r], a[k]]
  }
  return a
}

/**
 * División celular explícita: se duplican las N copias (2i mutantes, 2N−2i
 * normales), se barajan y se reparten N a cada hija. Equivale a muestrear de la
 * hipergeométrica, pero conserva qué copias recibe cada hija.
 */
export function divideCell(N: number, i: number, rng: Rng) {
  const duplicated = Array.from({ length: 2 * N }, (_, k) => k < 2 * i)
  const shuffled = shuffle(duplicated, rng)
  const copies = [shuffled.slice(0, N), shuffled.slice(N)] as const
  const counts = copies.map((c) => c.filter(Boolean).length) as [number, number]
  const selected: 0 | 1 = rng() < 0.5 ? 0 : 1
  return { copies, counts, selected }
}

/** Muestra un índice según las probabilidades de `row` (CDF inversa). */
export function sampleIndex(row: Vector, rng: Rng): number {
  const u = rng()
  let acc = 0
  for (let j = 0; j < row.length; j++) {
    acc += row[j]
    if (u < acc) return j
  }
  // Redondeo: devolver el último estado con probabilidad positiva.
  for (let j = row.length - 1; j >= 0; j--) if (row[j] > 0) return j
  return row.length - 1
}

/** Trayectoria hasta la absorción; devuelve estado final y generaciones. */
export function simulateLineage(P: Matrix, x0: number, rng: Rng, maxSteps = 100_000) {
  const N = P.length - 1
  let x = x0
  let steps = 0
  while (x > 0 && x < N && steps < maxSteps) {
    x = sampleIndex(P[x], rng)
    steps++
  }
  return { final: x, steps }
}

/** Monte Carlo: compara la fijación empírica con i/N y el tiempo medio con F·1. */
export function monteCarlo(N: number, x0: number, runs: number, seed: string): MonteCarloResult {
  const P = transitionMatrix(N)
  const rng = createRng(seed)
  const times: number[] = []
  const finals: number[] = []
  for (let r = 0; r < runs; r++) {
    const { final, steps } = simulateLineage(P, x0, rng)
    times.push(steps)
    finals.push(final)
  }
  return {
    runs,
    fixationRate: finals.filter((x) => x === N).length / runs,
    meanTime: times.reduce((s, t) => s + t, 0) / runs,
    times,
    finals,
  }
}

/** Devuelve una lista de errores (vacía si la configuración es válida). */
export function validateConfig(c: SimulationConfig): string[] {
  const errors: string[] = []
  if (!Number.isInteger(c.totalCopies) || c.totalCopies < MIN_COPIES || c.totalCopies > MAX_COPIES)
    errors.push(`N debe ser un entero entre ${MIN_COPIES} y ${MAX_COPIES}.`)
  if (
    !Number.isInteger(c.initialMutants) ||
    c.initialMutants < 0 ||
    c.initialMutants > c.totalCopies
  )
    errors.push('i₀ debe ser un entero entre 0 y N.')
  if (!(c.intervalMs > 0)) errors.push('El intervalo debe ser positivo.')
  return errors
}

/**
 * Motor de un linaje. La interfaz llama a step() y lee getSnapshot();
 * nunca calcula estados por su cuenta. Cambiar intervalMs no altera el RNG.
 */
export class SimulationEngine {
  private config!: SimulationConfig
  private rng!: Rng
  private P!: Matrix
  private snapshot!: SimulationSnapshot

  constructor(config: SimulationConfig) {
    this.initialize(config)
  }

  initialize(config: SimulationConfig): void {
    const errors = validateConfig(config)
    if (errors.length) throw new Error(errors.join(' '))
    this.config = { ...config }
    this.rng = createRng(config.seed)
    this.P = transitionMatrix(config.totalCopies)
    const N = config.totalCopies
    const i = config.initialMutants
    this.snapshot = {
      config: this.config,
      generation: 0,
      currentCell: { totalCopies: N, mutantCopies: i },
      history: [],
      trajectory: [i],
      absorbed: i === 0 || i === N,
    }
  }

  /** Reinicia con la misma configuración y semilla (mismo experimento). */
  reset(): void {
    this.initialize(this.config)
  }

  setInterval(intervalMs: number): void {
    this.config = { ...this.config, intervalMs }
    this.snapshot = { ...this.snapshot, config: this.config }
  }

  /** Avanza una generación. Si ya hubo absorción, no hace nada. */
  step(): SimulationSnapshot {
    const s = this.snapshot
    if (s.absorbed) return s
    const N = this.config.totalCopies
    const parent = s.currentCell
    const { copies, counts, selected } = divideCell(N, parent.mutantCopies, this.rng)
    const daughters = [
      { totalCopies: N, mutantCopies: counts[0] },
      { totalCopies: N, mutantCopies: counts[1] },
    ] as const satisfies readonly [Cell, Cell]
    const generation: Generation = {
      index: s.generation + 1,
      parent,
      daughters,
      copies,
      selectedDaughter: selected,
    }
    const next = daughters[selected]
    this.snapshot = {
      ...s,
      generation: generation.index,
      currentCell: next,
      history: [...s.history, generation],
      trajectory: [...s.trajectory, next.mutantCopies],
      absorbed: next.mutantCopies === 0 || next.mutantCopies === N,
    }
    return this.snapshot
  }

  getSnapshot(): SimulationSnapshot {
    return this.snapshot
  }

  getTransitionMatrix(): Matrix {
    return this.P
  }

  /** Probabilidades de absorción desde el estado actual. */
  getAbsorptionProbabilities(): { fixation: number; extinction: number } {
    const fixation = this.snapshot.currentCell.mutantCopies / this.config.totalCopies
    return { fixation, extinction: 1 - fixation }
  }
}
