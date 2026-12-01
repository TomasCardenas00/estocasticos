/**
 * Análisis de la cadena de Markov del modelo genético (Ejemplo 2.2.7).
 * Traducción del modelo original en Python. Funciones puras, sin React.
 */
import type { AbsorptionResult, Matrix, StateType, Vector } from './types'

// ---------------------------------------------------------------------------
// 1. Matriz de transición
// ---------------------------------------------------------------------------

const combCache = new Map<string, bigint>()

/** C(n, k) exacto con BigInt (como `math.comb` de Python). */
export function comb(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n
  k = Math.min(k, n - k)
  const key = `${n},${k}`
  const cached = combCache.get(key)
  if (cached !== undefined) return cached
  let r = 1n
  for (let t = 1; t <= k; t++) r = (r * BigInt(n - k + t)) / BigInt(t)
  combCache.set(key, r)
  return r
}

/** Soporte exacto: P_ij > 0 si y solo si max(0, 2i−N) ≤ j ≤ min(N, 2i). */
export function inSupport(N: number, i: number, j: number): boolean {
  return j >= Math.max(0, 2 * i - N) && j <= Math.min(N, 2 * i)
}

/** P_ij = C(2i, j)·C(2N−2i, N−j) / C(2N, N). */
export function transitionProbability(N: number, i: number, j: number): number {
  if (!inSupport(N, i, j)) return 0
  const num = comb(2 * i, j) * comb(2 * N - 2 * i, N - j)
  return Number(num) / Number(comb(2 * N, N))
}

/** Fila i de P: distribución del número de mutantes en una hija. */
export function transitionRow(N: number, i: number): Vector {
  return Array.from({ length: N + 1 }, (_, j) => transitionProbability(N, i, j))
}

/** Matriz (N+1)×(N+1). Fuera del soporte los valores son exactamente 0. */
export function transitionMatrix(N: number): Matrix {
  return Array.from({ length: N + 1 }, (_, i) => transitionRow(N, i))
}

// ---------------------------------------------------------------------------
// 2–4. Clases, clasificación y periodos
// ---------------------------------------------------------------------------
// Se usa P_ij > 0 (sin tolerancia). Como las entradas fuera del soporte son 0
// exacto, esto coincide con el soporte teórico. El original usaba TOL = 1e-15,
// que para N ≥ 27 descarta transiciones positivas muy pequeñas.

function reachability(P: Matrix): boolean[][] {
  const n = P.length
  const R = P.map((row, i) => row.map((p, j) => p > 0 || i === j))
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) if (R[i][k]) for (let j = 0; j < n; j++) if (R[k][j]) R[i][j] = true
  return R
}

/** Clases de comunicación (cierre transitivo de Warshall). */
export function communicationClasses(P: Matrix): number[][] {
  const n = P.length
  const R = reachability(P)
  const classes: number[][] = []
  const seen = new Set<number>()
  for (let i = 0; i < n; i++) {
    if (seen.has(i)) continue
    const c: number[] = []
    for (let j = 0; j < n; j++) if (R[i][j] && R[j][i]) c.push(j)
    classes.push(c)
    c.forEach((j) => seen.add(j))
  }
  return classes
}

/** Una clase es cerrada si no hay transiciones hacia fuera de ella. */
export function isClosed(P: Matrix, c: number[]): boolean {
  const inside = new Set(c)
  return c.every((i) => P[i].every((p, j) => inside.has(j) || p === 0))
}

/** Clase cerrada → recurrente positivo (cadena finita); si no, transitorio. */
export function classifyStates(P: Matrix): StateType[] {
  const types: StateType[] = new Array(P.length)
  for (const c of communicationClasses(P)) {
    const t: StateType = isClosed(P, c) ? 'recurrente positivo' : 'transitorio'
    c.forEach((i) => (types[i] = t))
  }
  return types
}

function gcd(a: number, b: number): number {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

/** d = mcd de (nivel[u] + 1 − nivel[v]) sobre las aristas u→v de la clase. */
export function classPeriod(P: Matrix, c: number[]): number {
  const inside = new Set(c)
  const level = new Map<number, number>([[c[0], 0]])
  const queue = [c[0]]
  let g = 0
  while (queue.length) {
    const u = queue.shift()!
    P[u].forEach((p, v) => {
      if (p <= 0 || !inside.has(v)) return
      if (!level.has(v)) {
        level.set(v, level.get(u)! + 1)
        queue.push(v)
      } else {
        g = gcd(g, level.get(u)! + 1 - level.get(v)!)
      }
    })
  }
  return g
}

/** Periodo de cada estado (0 si la clase no tiene ciclos). */
export function periods(P: Matrix): number[] {
  const per: number[] = new Array(P.length)
  for (const c of communicationClasses(P)) {
    const d = classPeriod(P, c)
    c.forEach((i) => (per[i] = d))
  }
  return per
}

// ---------------------------------------------------------------------------
// Álgebra lineal básica
// ---------------------------------------------------------------------------

export function identity(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))
}

export function multiply(A: Matrix, B: Matrix): Matrix {
  const m = B[0]?.length ?? 0
  return A.map((row) =>
    Array.from({ length: m }, (_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)),
  )
}

export function vectorTimesMatrix(v: Vector, A: Matrix): Vector {
  const m = A[0]?.length ?? 0
  return Array.from({ length: m }, (_, j) => v.reduce((s, x, k) => s + x * A[k][j], 0))
}

/** Pⁿ por exponenciación binaria. */
export function matrixPower(P: Matrix, n: number): Matrix {
  let result = identity(P.length)
  let base = P
  while (n > 0) {
    if (n & 1) result = multiply(result, base)
    base = multiply(base, base)
    n >>= 1
  }
  return result
}

/** Inversa por Gauss-Jordan con pivoteo parcial. */
export function invert(A: Matrix): Matrix {
  const n = A.length
  const M = A.map((row, i) => [...row, ...identity(n)[i]])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r
    if (Math.abs(M[pivot][col]) < 1e-14) throw new Error('Matriz singular')
    ;[M[col], M[pivot]] = [M[pivot], M[col]]
    const p = M[col][col]
    for (let k = 0; k < 2 * n; k++) M[col][k] /= p
    for (let r = 0; r < n; r++) {
      if (r === col || M[r][col] === 0) continue
      const f = M[r][col]
      for (let k = 0; k < 2 * n; k++) M[r][k] -= f * M[col][k]
    }
  }
  return M.map((row) => row.slice(n))
}

// ---------------------------------------------------------------------------
// 5. Absorción, matriz límite y distribución de Xₙ
// ---------------------------------------------------------------------------

/** F = (I−Q)⁻¹, tiempos medios t = F·1, probabilidades B = F·R. */
export function absorption(P: Matrix): AbsorptionResult {
  const n = P.length
  const absorbing = [...Array(n).keys()].filter((i) => Math.abs(P[i][i] - 1) < 1e-12)
  const transient = [...Array(n).keys()].filter((i) => !absorbing.includes(i))
  const Q = transient.map((i) => transient.map((j) => P[i][j]))
  const R = transient.map((i) => absorbing.map((a) => P[i][a]))
  const I = identity(transient.length)
  const fundamental = transient.length
    ? invert(I.map((row, i) => row.map((x, j) => x - Q[i][j])))
    : []
  const meanTime = fundamental.map((row) => row.reduce((s, x) => s + x, 0))
  const probabilities = transient.length ? multiply(fundamental, R) : []
  return { transient, absorbing, fundamental, meanTime, probabilities }
}

/** lim Pⁿ: cada fila es una distribución estacionaria (mezcla de δ₀ y δ_N). */
export function limitMatrix(P: Matrix): Matrix {
  const { transient, absorbing, probabilities } = absorption(P)
  const L = P.map((row) => row.map(() => 0))
  absorbing.forEach((a) => (L[a][a] = 1))
  transient.forEach((i, k) => absorbing.forEach((a, m) => (L[i][a] = probabilities[k][m])))
  return L
}

/**
 * Base de distribuciones estacionarias: una δ por cada estado absorbente.
 * Cualquier combinación convexa de ellas también es estacionaria.
 */
export function stationaryBasis(P: Matrix): Vector[] {
  return absorption(P).absorbing.map((a) => P.map((_, j) => (j === a ? 1 : 0)))
}

/** Distribución de Xₙ: μ₀·Pⁿ. */
export function distributionAt(P: Matrix, mu0: Vector, n: number): Vector {
  return vectorTimesMatrix(mu0, matrixPower(P, n))
}

/** Distribución inicial concentrada en el estado x0. */
export function pointMass(N: number, x0: number): Vector {
  return Array.from({ length: N + 1 }, (_, j) => (j === x0 ? 1 : 0))
}

/** Fórmula cerrada del modelo neutral: P(fijación | X₀ = i) = i/N. */
export function fixationProbability(N: number, i: number): number {
  return i / N
}
