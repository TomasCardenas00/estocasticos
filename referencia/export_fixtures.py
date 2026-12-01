"""Genera tests/fixtures.json con los resultados de algoritmo.py.

Uso (desde la raíz del repo): python3 referencia/export_fixtures.py
Requiere numpy. Solo hace falta volver a ejecutarlo si cambia algoritmo.py.
"""
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import algoritmo as m  # noqa: E402

# Con N >= 27 el TOL = 1e-15 del original descarta transiciones positivas,
# así que la comparación se limita a valores donde ambos coinciden.
VALORES_N = [1, 2, 3, 4, 5, 10, 20, 26]
PASOS = [1, 2, 5, 10, 50]

datos = {}
for N in VALORES_N:
    P = m.matriz_transicion(N)
    tr, ab, F, t, B = m.absorcion(P)
    x0 = max(1, N // 2)
    mu0 = np.zeros(N + 1)
    mu0[x0] = 1
    clasificacion = m.clasificar_estados(P)
    periodos = m.periodos(P)
    datos[str(N)] = {
        "P": P.tolist(),
        "clases": m.clases_comunicacion(P),
        "clasificacion": [clasificacion[i] for i in range(N + 1)],
        "periodos": [periodos[i] for i in range(N + 1)],
        "transitorios": tr,
        "absorbentes": ab,
        "F": np.asarray(F).tolist(),
        "t": np.asarray(t).tolist(),
        "B": np.asarray(B).tolist(),
        "limite": m.matriz_limite(P).tolist(),
        "x0": x0,
        "distribuciones": {str(n): m.distribucion_Xn(P, mu0, n).tolist() for n in PASOS},
    }

ruta = os.path.join(AQUI, "..", "tests", "fixtures.json")
with open(ruta, "w") as f:
    json.dump(datos, f)
print("Escrito", os.path.normpath(ruta))
