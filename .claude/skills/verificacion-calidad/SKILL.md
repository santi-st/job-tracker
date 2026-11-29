---
name: verificacion-calidad
description: Verifica complejidad ciclomática, CRAP score, duplicación (DRY) y cobertura/calidad de tests en api/ (FastAPI) y notifier/ (Node). Usar antes de cerrar cualquier etapa del proyecto, o cuando se pida "verificar calidad", "chequear complejidad", "revisar cobertura" o similar.
---

# Verificación de calidad

Este skill audita el código contra los estándares definidos en `CLAUDE.md` (sección "Arquitectura y estándares de calidad"): complejidad ciclomática ≤ 10 (ideal ≤ 5), CRAP ≤ 30 (ideal < 15), cero duplicación de lógica de negocio, y cobertura ≥ 80% en `services/` y `repositories/` (o su equivalente en Node).

No corrijas nada automáticamente la primera vez: corré el chequeo, mostrá el reporte completo, y recién después preguntá si avanzás con los refactors que hagan falta.

## 1. Detectar qué hay para auditar

Mirá qué existe antes de asumir nada:

```bash
ls api/ 2>/dev/null
ls notifier/ 2>/dev/null
```

Si alguno de los dos servicios todavía no existe o no tiene código propio (más allá de un scaffold vacío), decilo explícitamente en el reporte y seguí solo con el que sí tenga contenido.

## 2. `api/` (Python/FastAPI)

Verificá qué herramientas están instaladas antes de correrlas (`pip show radon xenon pytest pytest-cov pylint jscpd 2>/dev/null` o revisar `requirements-dev.txt`/`pyproject.toml`). Si falta alguna, decilo en el reporte en vez de fallar en silencio — no instales paquetes sin avisar (ver más abajo si la red está restringida).

**Complejidad ciclomática** (por función/método):

```bash
radon cc api/app -s -a -nb
```

Lee el grade por función (A–F). Marcá como violación toda función con CC > 10 (grade D o peor, o C si al ver el número supera 10); señalá aparte las que están entre 6 y 10 como "cerca del límite".

**Mantenibilidad** (complemento, no reemplaza el CC):

```bash
radon mi api/app -s
```

**Cobertura de tests**, corrida dentro de Docker Compose para que Postgres esté disponible en los tests de integración:

```bash
docker compose run --rm api pytest --cov=app --cov-report=term-missing --cov-report=json:coverage.json
```

Del `coverage.json`, calculá el % específico de `app/services/` y `app/repositories/` (no el global del proyecto) — es el número que importa según el umbral del 80%.

**CRAP score**: no hay una herramienta estándar de Python que lo calcule directo. Aproximalo vos mismo combinando los dos datos anteriores por función, con esta fórmula (la fórmula original de CRAP):

```
CRAP(m) = CC(m)^2 * (1 - cobertura(m))^3 + CC(m)
```

Para las funciones de `services/` y `repositories/` con CC ≥ 6 (las triviales no vale la pena calcularlas), cruzá su complejidad con si tienen test directo que las ejercite, y calculá el score. Marcá como violación todo lo que dé > 30.

**Duplicación (DRY)**:

```bash
pylint api/app --disable=all --enable=duplicate-code
```

o, si está disponible `jscpd` (sirve para ambos lenguajes a la vez):

```bash
npx jscpd api/app notifier/src --min-lines 5 --min-tokens 50
```

Reportá cada bloque duplicado con sus archivos y líneas. Juzgá con criterio: duplicación de *estructura* (dos routers con la misma forma) no es una violación; duplicación de *lógica de negocio o reglas* sí lo es.

## 3. `notifier/` (Node/Express)

Mismo criterio, con herramientas del lado Node. Verificá primero qué hay instalado (`cat notifier/package.json`).

**Complejidad ciclomática**: si el proyecto tiene ESLint configurado, usá la regla `complexity`:

```bash
cd notifier && npx eslint src   # la config (eslint.config.js) ya incluye complexity: ["error", 10]
```

Si no hay ESLint configurado todavía, decilo en el reporte — es parte de lo que falta para esta etapa, no algo que el skill deba instalar por su cuenta.

**Cobertura**, también vía Compose para que levante lo que el servicio necesite:

```bash
docker compose run --rm notifier npm test -- --coverage
```

Mirá el % de `src/services/` específicamente.

**CRAP score**: mismo cálculo manual que en Python, cruzando la complejidad de ESLint con la cobertura de Vitest para cada función de `services/`.

**Duplicación**: el `jscpd` corrido en el paso anterior ya cubre `notifier/src` si se le pasó ese path.

## 4. Si falta alguna herramienta

Si la red de este entorno está restringida y no se pueden instalar paquetes nuevos, no lo intentes en silencio ni lo ignores: decí explícitamente qué métrica no se pudo calcular y por qué (ej. "no se pudo calcular CRAP en notifier/ porque no hay ESLint instalado — lo agrego cuando tengamos salida de red o se corra localmente").

## 5. Reporte final

Armá el reporte con esta forma, sin inventar números que no corriste:

```
## Verificación de calidad — <fecha>

### api/ (FastAPI)
- Complejidad: OK | N funciones por encima de 10 (listadas con archivo:línea)
- Cobertura services/repositories: XX% (umbral 80%)
- CRAP > 30: lista de funciones, o "ninguna"
- Duplicación: ninguna | bloques listados

### notifier/ (Node)
- (mismo formato)

### Veredicto
✅ Etapa lista para cerrar — o — ⚠️ Pendiente: <lista concreta y accionable de qué arreglar antes de avanzar>
```

Si hay violaciones, para cada una sugerí el refactor concreto (extraer función, agregar test, mover lógica duplicada a un helper compartido) antes de que el usuario pida más detalle — pero no lo apliques vos sin que te lo confirme.
