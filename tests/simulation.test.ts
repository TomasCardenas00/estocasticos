import { describe, expect, it } from 'vitest'
import { absorption, transitionMatrix } from '../src/model/markov'
import {
  SimulationEngine,
  createRng,
  divideCell,
  monteCarlo,
  validateConfig,
} from '../src/model/simulation'
import type { SimulationConfig } from '../src/model/types'

const config: SimulationConfig = {
  totalCopies: 10,
  initialMutants: 2,
  seed: 'oncomarkov',
  intervalMs: 500,
}

function runToEnd(engine: SimulationEngine) {
  while (!engine.getSnapshot().absorbed) engine.step()
  return engine.getSnapshot()
}

describe('división celular', () => {
  it('cada hija tiene N copias y juntas conservan las 2i mutantes', () => {
    const rng = createRng('division')
    for (let t = 0; t < 500; t++) {
      const N = 1 + (t % 30)
      const i = t % (N + 1)
      const { copies, counts } = divideCell(N, i, rng)
      expect(copies[0].length).toBe(N)
      expect(copies[1].length).toBe(N)
      expect(counts[0] + counts[1]).toBe(2 * i)
    }
  })

  it('la frecuencia empírica se acerca a la fila hipergeométrica', () => {
    const N = 10
    const i = 2
    const rng = createRng('frecuencia')
    const counts = new Array(N + 1).fill(0)
    const runs = 20_000
    for (let t = 0; t < runs; t++) counts[divideCell(N, i, rng).counts[0]]++
    const row = transitionMatrix(N)[i]
    counts.forEach((c, j) => expect(Math.abs(c / runs - row[j])).toBeLessThan(0.015))
  })
})

describe('motor de simulación', () => {
  it('misma semilla y configuración → misma trayectoria', () => {
    const a = runToEnd(new SimulationEngine(config))
    const b = runToEnd(new SimulationEngine(config))
    expect(a.trajectory).toEqual(b.trajectory)
  })

  it('reset() reproduce el mismo experimento', () => {
    const engine = new SimulationEngine(config)
    const first = runToEnd(engine).trajectory
    engine.reset()
    expect(runToEnd(engine).trajectory).toEqual(first)
  })

  it('cambiar la velocidad no altera la secuencia aleatoria', () => {
    const engine = new SimulationEngine(config)
    engine.step()
    engine.setInterval(100)
    const reference = new SimulationEngine(config)
    reference.step()
    expect(runToEnd(engine).trajectory).toEqual(runToEnd(reference).trajectory)
  })

  it('se detiene en estados absorbentes', () => {
    const engine = new SimulationEngine(config)
    const end = runToEnd(engine)
    expect([0, 10]).toContain(end.currentCell.mutantCopies)
    expect(engine.step()).toBe(end)
  })

  it('el historial coincide con la trayectoria', () => {
    const s = runToEnd(new SimulationEngine(config))
    expect(s.history.length).toBe(s.generation)
    s.history.forEach((g, k) => {
      expect(g.parent.mutantCopies).toBe(s.trajectory[k])
      expect(g.daughters[g.selectedDaughter].mutantCopies).toBe(s.trajectory[k + 1])
    })
  })

  it('valida la configuración', () => {
    expect(validateConfig(config)).toEqual([])
    expect(validateConfig({ ...config, totalCopies: 0 })).not.toEqual([])
    expect(validateConfig({ ...config, initialMutants: 11 })).not.toEqual([])
    expect(validateConfig({ ...config, totalCopies: 2.5 })).not.toEqual([])
  })
})

describe('Monte Carlo', () => {
  it('fijación ≈ i/N y tiempo medio ≈ F·1', () => {
    const N = 4
    const x0 = 2
    const r = monteCarlo(N, x0, 5000, 'mc')
    const { transient, meanTime } = absorption(transitionMatrix(N))
    expect(Math.abs(r.fixationRate - x0 / N)).toBeLessThan(0.03)
    const teorico = meanTime[transient.indexOf(x0)]
    expect(Math.abs(r.meanTime - teorico) / teorico).toBeLessThan(0.05)
  })
})
