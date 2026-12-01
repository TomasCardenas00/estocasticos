# OncoMarkov

Simulador educativo de evolución genética mediante cadenas de Markov absorbentes
(Ejemplo 2.2.7, modelo genético con distribución hipergeométrica).

Sitio: https://tomascardenas00.github.io/estocasticos/

## Requisitos

- Node.js LTS y npm
- Python 3 con numpy (solo para regenerar `tests/fixtures.json`)

## Comandos

```bash
npm install          # instalar dependencias (la primera vez)
npm run dev          # servidor local con recarga en vivo
npm run test         # pruebas del modelo
npm run lint         # análisis estático (oxlint)
npm run format       # formatear el código con Prettier
npm run build        # compilar a dist/
npm run preview      # ver la versión compilada
```

Antes de hacer push: `npm run lint && npm run format:check && npm run test && npm run build`.

## Estructura

```text
referencia/      modelo original en Python y script que genera tests/fixtures.json
src/model/       matemática en TypeScript puro (sin React)
src/components/  componentes de la interfaz; ui/ es para shadcn
src/App.tsx      layout y pestañas
src/theme.ts     paleta para SVG, Chart.js y D3 (igual a src/index.css)
tests/           pruebas con Vitest; comparan el modelo TS contra algoritmo.py
```

## Componentes de shadcn/ui

```bash
npx shadcn@latest add button card slider tabs tooltip
```

## Regenerar los resultados de referencia

Solo si cambia `referencia/algoritmo.py`:

```bash
python3 referencia/export_fixtures.py
```

## Despliegue

- `ci.yml`: en cada push corre lint, formato, pruebas y build.
- `deploy.yml`: cuando el CI termina bien en `main`, compila y publica `dist/`
  en GitHub Pages. También se puede lanzar a mano desde Actions.

El modelo es educativo: sus probabilidades no representan riesgo clínico.
