import { useMemo, useState } from 'react'
import { scaleLinear } from 'd3-scale'
import { Dna } from 'lucide-react'
import { absorption, transitionMatrix } from '@/model/markov'
import { palette } from '@/theme'
import { formatNumber } from '@/utils'

/**
 * Página provisional: comprueba que el modelo, Tailwind, D3 y Lucide funcionan
 * juntos en GitHub Pages. Se reemplaza por el dashboard real.
 */
export default function App() {
  const [N, setN] = useState(5)
  const P = useMemo(() => transitionMatrix(N), [N])
  const { transient, meanTime } = useMemo(() => absorption(P), [P])
  const color = scaleLinear<string>().domain([0, 1]).range([palette.panel, palette.reference])

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-8 px-6 py-12">
      <header className="flex items-center gap-3">
        <Dna className="size-8 text-variant" aria-hidden="true" />
        <div>
          <h1 className="text-3xl font-semibold">
            Onco<span className="text-variant">Markov</span>
          </h1>
          <p className="text-muted-foreground">
            Evolución genética mediante cadenas de Markov absorbentes
          </p>
        </div>
      </header>

      <section className="rounded-xl border bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-medium">Matriz de transición P</h2>
          <label className="flex items-center gap-3 text-sm text-muted-foreground">
            N = <span className="w-6 font-mono text-foreground">{N}</span>
            <input
              type="range"
              min={1}
              max={12}
              value={N}
              onChange={(e) => setN(Number(e.target.value))}
              className="accent-primary"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-1 font-mono text-xs">
            <thead>
              <tr>
                <th className="px-2 text-muted-foreground">i \ j</th>
                {P.map((_, j) => (
                  <th key={j} className="px-2 text-muted-foreground">
                    {j}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {P.map((row, i) => (
                <tr key={i}>
                  <th className="px-2 text-muted-foreground">{i}</th>
                  {row.map((p, j) => (
                    <td
                      key={j}
                      className="rounded px-2 py-1 text-right"
                      style={{
                        background: color(p),
                        color: p > 0.5 ? palette.background : palette.text,
                      }}
                      title={`P(${i}→${j}) = ${p}`}
                    >
                      {formatNumber(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {transient.length > 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            Tiempo medio hasta la absorción desde i = {transient[0]}:{' '}
            <span className="font-mono text-foreground">{formatNumber(meanTime[0], 3)}</span>{' '}
            generaciones.
          </p>
        )}
      </section>

      <footer className="text-sm text-muted-foreground">
        Modelo educativo de procesos estocásticos. No es una herramienta clínica.
      </footer>
    </main>
  )
}
