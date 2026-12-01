import sys
from math import comb, gcd
import numpy as np

TOL = 1e-15


def matriz_transicion(N):
    """1. P_ij = C(2i,j) C(2N-2i,N-j) / C(2N,N), i,j = 0..N."""
    P = np.zeros((N + 1, N + 1))
    for i in range(N + 1):
        for j in range(N + 1):
            P[i, j] = comb(2 * i, j) * comb(2 * N - 2 * i, N - j) / comb(2 * N, N)
    return P


def clases_comunicacion(P):
    """2. Clases de comunicacion (cierre transitivo de Warshall)."""
    n = len(P)
    R = (P > TOL) | np.eye(n, dtype=bool)
    for k in range(n):
        R = R | (R[:, [k]] & R[[k], :])
    comm = R & R.T
    clases, vistos = [], set()
    for i in range(n):
        if i not in vistos:
            c = [j for j in range(n) if comm[i, j]]
            clases.append(c)
            vistos.update(c)
    return clases


def clasificar_estados(P):
    """3. Clase cerrada -> recurrente positivo (cadena finita); si no, transitorio."""
    n, tipo = len(P), {}
    for c in clases_comunicacion(P):
        fuera = [j for j in range(n) if j not in c]
        cerrada = not fuera or P[np.ix_(c, fuera)].sum() < TOL
        for i in c:
            tipo[i] = "recurrente positivo" if cerrada else "transitorio"
    return tipo


def periodo_clase(P, c):
    """d = mcd de (nivel[u] + 1 - nivel[v]) sobre las aristas u->v dentro de la clase."""
    c = set(c)
    s = next(iter(c))
    nivel, cola, g = {s: 0}, [s], 0
    while cola:
        u = cola.pop(0)
        for v in np.nonzero(P[u] > TOL)[0]:
            v = int(v)
            if v in c:
                if v not in nivel:
                    nivel[v] = nivel[u] + 1
                    cola.append(v)
                else:
                    g = gcd(g, nivel[u] + 1 - nivel[v])
    return g


def periodos(P):
    """4. Periodo de cada estado."""
    per = {}
    for c in clases_comunicacion(P):
        d = periodo_clase(P, c)
        for i in c:
            per[i] = d
    return per


def absorcion(P):
    """5. F = (I-Q)^-1, tiempos medios t = F 1, probabilidades B = F R."""
    n = len(P)
    ab = [i for i in range(n) if abs(P[i, i] - 1) < 1e-12]
    tr = [i for i in range(n) if i not in ab]
    Q, R = P[np.ix_(tr, tr)], P[np.ix_(tr, ab)]
    F = np.linalg.inv(np.eye(len(tr)) - Q)
    return tr, ab, F, F.sum(axis=1), F @ R


def matriz_limite(P):
    """lim P^n: cada fila es una distribucion estacionaria (mezcla de delta_0 y delta_N)."""
    tr, ab, F, t, B = absorcion(P)
    L = np.zeros_like(P)
    for a in ab:
        L[a, a] = 1
    for k, i in enumerate(tr):
        for m, a in enumerate(ab):
            L[i, a] = B[k, m]
    return L


def distribucion_Xn(P, mu0, n):
    """Distribucion de X_n: mu0 P^n."""
    return mu0 @ np.linalg.matrix_power(P, n)


def simular(P, x0, rng):
    """Trayectoria hasta la absorcion; devuelve (estado final, generaciones)."""
    N, x, n = len(P) - 1, x0, 0
    while 0 < x < N:
        x = int(rng.choice(N + 1, p=P[x]))
        n += 1
    return x, n


def main(N):
    fmt = lambda A: np.array2string(np.asarray(A), precision=4, suppress_small=True, max_line_width=110)
    P = matriz_transicion(N)
    print(f"Matriz de transicion P (N = {N}):\n{fmt(P)}\n")
    print("Clases de comunicacion:", clases_comunicacion(P))
    print("Clasificacion:", clasificar_estados(P))
    print("Periodos:", periodos(P))
    tr, ab, F, t, B = absorcion(P)
    print("\nTransitorios:", tr, " Absorbentes:", ab)
    print("Tiempo medio de recurrencia de los absorbentes:", {a: 1.0 for a in ab})
    print("Matriz fundamental F:\n" + fmt(F))
    print("Tiempo medio de absorcion t = F*1:", {i: round(float(v), 4) for i, v in zip(tr, t)})
    print("Prob. de absorcion B = F*R (columnas = estados", ab, "):\n" + fmt(B))
    print("Comprobacion B[:, N] = i/N:", np.allclose(B[:, -1], np.array(tr) / N))
    print("\nlim P^n:\n" + fmt(matriz_limite(P)))
    x0 = max(1, N // 2)
    mu0 = np.zeros(N + 1)
    mu0[x0] = 1
    print(f"\nDistribucion de X_n con X_0 = {x0}:")
    for n in (1, 2, 5, 10, 50):
        print(f"  n={n:>2}:", fmt(distribucion_Xn(P, mu0, n)))
    rng = np.random.default_rng(2026)
    sim = [simular(P, x0, rng) for _ in range(5000)]
    print(f"\nMonte Carlo (5000 trayectorias, X_0 = {x0}):")
    print("  P(absorcion en N) =", round(np.mean([x == N for x, _ in sim]), 4), " teorico", round(x0 / N, 4))
    print("  tiempo medio      =", round(np.mean([n for _, n in sim]), 3), " teorico", round(float(t[tr.index(x0)]), 3))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 4)