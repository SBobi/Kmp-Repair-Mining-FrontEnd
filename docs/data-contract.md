# Contrato de datos — `data/public_manifest_v1.json`

Un archivo, generado en otro repositorio, que esta app importa y muestra. **No se edita a
mano y no se produce aquí.**

```bash
# en ../Kmp-Repair-Mining
corpus-mining publish
cp exports/public_manifest_v1.json ../Kmp-Repair-Mining-FrontEnd/data/
cp -R exports/third_party_licenses ../Kmp-Repair-Mining-FrontEnd/public/
```

**La fuente cambió, y por eso el nombre también.** Hasta el 2026-08 esta app consumía
`gold_manifest.enriched.json`, el manifiesto de trabajo del pipeline. Era una segunda
copia del corpus con menos minimización que el `.db`, y por esa vía el sitio publicó
mensajes de commit, `repo.local_mirror` y `bot_pr.body_excerpt` durante meses después de
que el corpus dejara de hacerlo. `publish` deriva este archivo de `paper_corpus_v1.db`,
que ya pasó por `publication_policy`, de modo que el visor no puede volver a servir un
campo retirado ni adelantarse a uno nuevo.

Todo lo que decide **qué casos contiene** el archivo —el enriquecimiento y las seis reglas
de la segunda revisión que dejan 94 de los 132 casos gold del estudio— vive en el repo de
minería y está documentado allí:

- [`Kmp-Repair-Mining/docs/enrichment.md`](../../Kmp-Repair-Mining/docs/enrichment.md) — las
  seis reglas con sus casos nombrados uno por uno, reproducibilidad verificada, techos
  conocidos de la implementación, y las 8 amenazas a la validez del conjunto de 94.
- [`ADR 0010`](../../Kmp-Repair-Mining/docs/decisions/0010-second-review-belongs-to-the-corpus.md)
  — por qué esa lógica dejó de vivir aquí.

Este documento describe únicamente **la forma del archivo y lo que la app puede hacer con
él**. Es la lectura que hace un consumidor de un contrato que no le pertenece.

## Cifras

- **94 casos, 19 repos, 772 probes.** 1,2 MB.
- La app importa el archivo en build time (`resolveJsonModule`, ver
  [stack.md](stack.md#decisiones)): sin fetch, sin estado de carga, sin backend.
- Los casos vienen ordenados por `id`, así que cada regeneración produce un diff legible.

## Estructura

```
{ generated_at, attribution, privacy, gold_count, definition, host_environment,
  target_task_patterns, reproduce, second_review, cases: [ … 94 … ] }
```

`attribution` y `privacy` son los dos bloques que esta app tiene la obligación de honrar:
de quién es el código embebido y bajo qué licencia, y qué identificadores el corpus no
publica. El pie de página los refleja; no son decorativos.

El resto de la cabecera es metadata de la campaña (definiciones en prosa, entorno del host
con su nota de amenaza a la validez, patrones de tarea Gradle por target, instrucciones de
reproducción, y el informe de la segunda revisión). **Ningún componente de `src/views/` los
lee**: la app muestra casos, y el contexto de la campaña se cuenta en estos documentos, no
en una pantalla. `data.ts` expone `second_review` para lo que quiera declarar procedencia.

### Un caso

| campo | tipo | notas |
|---|---|---|
| `id` | `"owner/name#pr"` | clave única y estable; sirve de ruta (`/case/:id`) |
| `repo.owner` / `repo.name` | string | |
| `repo.clone_url` | string | GitHub HTTPS |
| `repo.local_mirror` | string | ruta en la máquina de la campaña — **inútil aquí** |
| `repo.mirror_present` | bool | `true` en los 94; sin variación, no filtrar por esto |
| `pull_request.number` | int | |
| `pull_request.url` | string | enlace externo a GitHub |
| `pull_request.base_sha` / `head_sha` | string | los dos extremos del experimento |
| `pull_request.base_commit_date` | ISO8601 | rango real 2022-12-21 → 2026-07-09; no hay nulos en los 94 |
| `dependency_update.name` | string | **`"unknown"` en 61/94** — usar `dependency_change.label` |
| `dependency_update.version_from` / `version_to` | string | cadena vacía cuando no parseó |
| `dependency_update.kind` | enum | `fallback` 56, `direct` 24, `plugin-toolchain` 8, `platform-integration` 6 |
| `repair_signal.broken_targets` | string[] | qué rompió tras el bump |
| `repair_signal.broken_families` | string[] | agregación de lo anterior |
| `repair_signal.base_green_targets` | string[] | qué compilaba antes |
| `requirements.jdk_version` | int | 17 (53), 21 (37), 20 (3), 11 (1) |
| `requirements.jdk_env_var` | string | var de entorno usada al pinnear |
| `requirements.gradle_wrapper` / `kotlin` / `android_gradle_plugin` | string o `null` | leídos del repo **en ese commit**; `null` = no declarado/no parseable (2 casos sin Kotlin) |
| `requirements.uses_cocoapods` | bool | 9 casos |
| `requirements.has_git_submodules` | bool | 26 casos |
| `requirements.needs_android_sdk` / `needs_xcode` | bool | |
| `probes[]` | array | `{target, stage, status, has_parseable_error, jdk_version}` |
| `bot_pr` | objeto o `null` | `{author_login, title, body_excerpt, labels}` — 94/94 |
| `dependency_diff` | objeto o `null` | `{files: [{path, additions, deletions, patch}]}` — 94/94 |
| `human_fix` | objeto o `null` | `{commits: [...], files: [...]}` — 94/94, ver abajo |
| `dependency_change` | objeto o `null` | `{label, from, to}` — **nunca null en los datos**, ver abajo |
| `bump_count` | int | cuántas líneas con versión añade el diff del bot |
| `license` | objeto | `{spdx, resolved_at, url}` — **nunca null**, ver abajo |

### `human_fix.commits[]`

```
{ sha, author_kind, authored_at, message }
```

`author_kind` es `human` \| `bot` \| `harness`. **No hay nombre ni correo del autor**: el
corpus no los publica. El pipeline sí los lee —los necesita para seleccionar— y los
sustituye por este campo antes de escribir el archivo, así que esta app nunca los ve. Ver
`Kmp-Repair-Mining/docs/ethics.md` §3.

En los 94 casos, los 149 commits son `human`: los de bot ya los descartó `is_foreign_commit`
aguas arriba, y los del harness los descartó la regla 5. `data.test.ts` lo verifica.

### `license`

La licencia de los fragmentos de diff que el caso incrusta, **resuelta a su propio
`base_sha`** y no al estado actual del repositorio: `msasikanth/twine` relicenció
Apache-2.0 → GPL-3.0 a mitad de campaña, así que dos de sus tres casos son Apache-2.0 y
consultar la API hoy los etiquetaría mal.

- `spdx`: `Apache-2.0` (57) \| `GPL-3.0` (20) \| `MIT` (16) \| `BSD-3-Clause` (1)
- `resolved_at`: siempre igual a `pull_request.base_sha`
- `url`: el texto de licencia en ese commit exacto

`CaseView` lo enlaza en la cabecera del caso. No es decorativo: mostrar código ajeno sin
nombrar su licencia es lo que este campo vino a arreglar.

### `probes[]`

- `stage`: `base` \| `updated`
- `status`: `green` \| `red` \| `environment_unavailable` — tres, no dos.
  `environment_unavailable` significa que *la campaña* no pudo construirlo (sin SDK, sin
  simulador), **no** es un fallo del repo y nunca debe pintarse como rojo.
- `has_parseable_error`: si el rojo trajo un diagnóstico real de compilador. Un rojo sin él
  (OOM, timeout, daemon muerto) no es evidencia.
- Ordenados por `(target, stage)`. Entre 4 y ~12 por caso.

### Dos tipos de opcionalidad distintos

- `bot_pr`, `dependency_diff` y `human_fix` son `| null` **por flakiness real**: una corrida
  futura del enriquecimiento podría fallar para un caso puntual (mirror ausente, `gh` caído).
  Hoy son 94/94, pero la UI los trata como opcionales caso por caso.
- `dependency_change` es `| null` **en el tipo, nunca en los datos**: es exactamente el campo
  sobre el que se decide la primera regla de la segunda revisión, así que todo caso que llega
  aquí lo tiene resuelto. El `!` en `dependencyChangeLabel` documenta esa garantía en el
  propio código.

## Targets y familias

Targets reales: `shared`, `android`, `ios` y sus variantes `-test`. Más un valor sintético:
**`configuration`**, que significa que Gradle no pudo ni configurar el proyecto tras el
bump. No es un target de compilación — es su propia familia, y aparece en 37 de los 94
casos.

Distribución de familias rotas (conjuntos completos, no buckets):

| familias rotas | casos |
|---|---:|
| `android` | 43 |
| `configuration` | 37 |
| `android` + `ios` + `shared` | 7 |
| `ios` + `shared` | 3 |
| `ios` | 2 |
| `android` + `ios` | 1 |
| `shared` | 1 |

Por target: `android-test` 50, `android` 45, `configuration` 37, `ios-test` 13, `ios` 12,
`shared` 11.

`familyBucket` (en `data.ts`) colapsa lo anterior a **un bucket exclusivo por caso**, porque
el donut necesita una partición y no conteos solapados: `android` 43, `configuration` 37,
`mixed` 11, `ios` 2, `shared` 1 — suman 94. `mixed` es etiqueta de esta app, no un valor del
dataset.

## Distribución por repo

Muy desbalanceada — cualquier gráfico debe asumirlo. Los dos mayores son el 37% del corpus;
los cinco mayores, el 65%:

`Oztechan/CCC` 19 · `prof18/feed-flow` 16 · `LiveFastEatTrashRaccoon/RaccoonForLemmy` 10 ·
`meshtastic/Meshtastic-Android` 9 · `svenjacobs/reveal` 7 · `phansier/Coffeegram` 6 ·
`usuiat/Zoomable` 5 · `jordond/MaterialKolor` 4 · `prof18/RSS-Parser` 4 ·
`msasikanth/twine` 3 · `alorma/Compose-Settings` 2 · `supabase-community/supabase-kt` 2 ·
y 7 repos con 1 caso.

Por eso la vista de índice muestra la distribución por repo: para que ese sesgo no se lea
promediado.

## `second_review`

El archivo trae su propia auditoría, y `data.ts` la exporta como `secondReview`:

```jsonc
{ "reviewed": 132, "kept": 94, "excluded": 38,
  "fetched": { "bot_pr": 132, "dependency_diff": 132, "human_fix": 131 },
  "note": "…",
  "rules": [ { "id": "not-a-dependency-bump", "description": "…", "excluded": 2 }, … ],
  "excluded_cases": [ { "id": "…", "rule": "…", "reason": "…" }, … ] }
```

Tallies publicados: `not-a-dependency-bump` 2 · `bot-pr-is-not-an-update` 3 ·
`fix-reverts-the-bump` 6 · `narrow-android-only-base` 21 · `no-human-fix` 0 · `batch-bump`
6 = **38/132**. Las reglas se aplican en orden y un caso cuenta una sola vez, por eso una
regla puede reconocer más casos de los que descarta. El porqué de cada una está en
[enrichment.md](../../Kmp-Repair-Mining/docs/enrichment.md#2-segunda-revisión--las-seis-reglas),
no aquí.

`src/data.test.ts` comprueba estas cifras contra el archivo real. No re-implementa ninguna
regla: verifica que el archivo recibido es el prometido, para que un dataset viejo o a medio
generar falle en la suite en vez de renderizarse mal en silencio.

## Lo que este dataset NO tiene

Límites duros de lo que esta app puede mostrar, no pendientes de UI:

1. **Ningún texto de error.** La campaña guardó `has_parseable_error` como booleano, no el
   log. En los 94 casos algún probe rojo trae error parseable —es un gate del estudio— pero
   *cuál* error no está en ningún lado, y recuperarlo exige re-correr la campaña entera. La
   app puede mostrar qué target rompió, nunca por qué.
2. **Nombre de dependencia canónico.** `dependency_change.label` es el alias que eligió cada
   repo (`koinCore` en uno, `koin-bom` en otro) y solo describe la primera línea del diff;
   el `(+N)` de la ficha avisa cuando hay más. Sirve para leer un caso, no para agrupar
   casos — **por eso no hay filtro por dependencia** (spec HU5): agruparlos exigiría
   normalizar alias entre repos.
3. **Duración, fechas de probe, número de reintentos.** El protocolo de doble build existe
   (todo rojo se re-prueba) pero el archivo no dice cuántas corridas hubo.
4. **Los no-gold.** 479 tier-1, 443 probados, 311 descartados: nada de eso está aquí. Un
   embudo habría que exportarlo aparte desde `exploration.db`.
5. **Los 38 excluidos, salvo por su nombre.** `second_review.excluded_cases` los lista con
   su regla y su motivo, pero sus datos completos no viajan en el archivo.

## Dos cosas que la UI no puede asumir

**Que el diff del arreglo sea prolijo.** 59 de los 94 casos (63%) tienen exactamente 1
commit humano y ≤3 archivos. Pero 5 tocan más de 20 archivos y el mayor
(`Oztechan/CCC#3523`) son **168** — `mokoResources` regenerando cientos de recursos, un
archivo por moneda. Es un solo arreglo, solo que gordo: de ahí `isLargeFix` y el colapso por
parche en `DiffView`.

**Que un bump mueva una versión legible.** 4 casos son bumps de puntero de submódulo, donde
`dependency_change` son dos SHAs abreviados y `bump_count` es 0 porque un SHA no es una
versión. En 2 de ellos (`Oztechan/CCC#2807` y `#4332`) se mueven *dos* submódulos y la ficha
nombra solo el primero sin un `(+1)`. Está declarado como techo conocido en
[enrichment.md §7](../../Kmp-Repair-Mining/docs/enrichment.md#7-techos-conocidos-de-la-implementación)
y fijado en `data.test.ts`.
