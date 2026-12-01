import { describe, expect, it } from 'vitest'
import fixtures from './fixtures.json'
import {
  absorption,
  classifyStates,
  communicationClasses,
  distributionAt,
  inSupport,
  limitMatrix,
  periods,
  pointMass,
  stationaryBasis,
  transitionMatrix,
  vectorTimesMatrix,
} from '../src/model/markov'

const TOL = 1e-10

function expectClose(actual: number[][] | number[], expected: number[][] | number[]) {
  const a = (actual as unknown[]).flat() as number[]
  const e = (expected as unknown[]).flat() as number[]
  expect(a.length).toBe(e.length)
  a.forEach((x, k) => expect(Math.abs(x - e[k])).toBeLessThan(TOL))
}

type Fixture = (typeof fixtures)[keyof typeof fixtures]

describe.each(Object.entries(fixtures) as [string, Fixture][])(
  'coincide con el modelo original en Python (N = %s)',
  (key, f) => {
    const N = Number(key)
    const P = transitionMatrix(N)

    it('matriz de transición', () => expectClose(P, f.P))
    it('clases de comunicación', () => expect(communicationClasses(P)).toEqual(f.clases))
    it('clasificación de estados', () => expect(classifyStates(P)).toEqual(f.clasificacion))
    it('periodos', () => expect(periods(P)).toEqual(f.periodos))

    it('absorción: F, t y B', () => {
      const r = absorption(P)
      expect(r.transient).toEqual(f.transitorios)
      expect(r.absorbing).toEqual(f.absorbentes)
      expectClose(r.fundamental, f.F)
      expect(r.meanTime.length).toBe(f.t.length)
      r.meanTime.forEach((x, k) => expect(Math.abs(x - f.t[k]) / f.t[k]).toBeLessThan(TOL))
      expectClose(r.probabilities, f.B)
    })

    it('matriz límite', () => expectClose(limitMatrix(P), f.limite))

    it('distribución de Xₙ', () => {
      for (const [n, expected] of Object.entries(f.distribuciones))
        expectClose(distributionAt(P, pointMass(N, f.x0), Number(n)), expected)
    })
  },
)

describe('propiedades del modelo', () => {
  for (const N of [1, 5, 10, 30]) {
    const P = transitionMatrix(N)

    it(`N=${N}: filas suman 1, no negativas y cero fuera del soporte`, () => {
      P.forEach((row, i) => {
        expect(Math.abs(row.reduce((s, x) => s + x, 0) - 1)).toBeLessThan(1e-12)
        row.forEach((p, j) => {
          expect(p).toBeGreaterThanOrEqual(0)
          expect(p > 0).toBe(inSupport(N, i, j))
        })
      })
    })

    it(`N=${N}: 0 y N absorbentes; fijación = i/N`, () => {
      expect(P[0][0]).toBe(1)
      expect(P[N][N]).toBe(1)
      const { transient, probabilities } = absorption(P)
      transient.forEach((i, k) => {
        expect(Math.abs(probabilities[k][1] - i / N)).toBeLessThan(1e-9)
        expect(Math.abs(probabilities[k][0] + probabilities[k][1] - 1)).toBeLessThan(1e-9)
      })
    })

    it(`N=${N}: la base estacionaria cumple πP = π`, () => {
      for (const pi of stationaryBasis(P)) expectClose(vectorTimesMatrix(pi, P), pi)
    })
  }

  it('ejemplo del documento: N=10, i=2', () => {
    const row = transitionMatrix(10)[2]
    const esperado = [0.0433, 0.2477, 0.418, 0.2477, 0.0433]
    esperado.forEach((p, j) => expect(row[j]).toBeCloseTo(p, 4))
  })

  it('N=30 conserva las transiciones diminutas (P[15][0] ≈ 8.5e-18)', () => {
    expect(transitionMatrix(30)[15][0]).toBeGreaterThan(0)
  })
})
