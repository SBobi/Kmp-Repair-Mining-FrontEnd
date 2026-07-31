# Especificación funcional — explorador del corpus gold

**Estado: implementado.** Las dos vistas y las 14 historias de este documento están
construidas en `src/` y verificadas en navegador real (Playwright, sesión única de
verificación — no forma parte de la suite del proyecto, ver `docs/stack.md`). `npm run
dev` levanta la app; comandos completos en el `README.md` de la raíz.

## Qué es

Una web estática, puramente informativa, para navegar los casos gold de
`Kmp-Repair-Mining` que además son actualizaciones de dependencia reales (94 de los 132
del estudio — ver [`data-contract.md`](data-contract.md)): encontrar un caso y entender qué
rompió y por qué cuenta como caso. No es una herramienta de reproducción — no da
comandos para ejecutar ni flujos a seguir.

**Muestra, no juzga — y aquí eso incluye a `src/data.ts`, no solo a las vistas.** Los
132 ya pasaron los gates del estudio de minería, y eso no se re-juzga nunca. Si un caso
sirve además para explorar una actualización de dependencia se decide una sola vez y
**fuera de este repositorio**, en `corpus-mining enrich` — ver
[ADR 0010](../../Kmp-Repair-Mining/docs/decisions/0010-second-review-belongs-to-the-corpus.md).
`data.ts` expone `cases` como el array del archivo tal cual: sin `.filter`, sin
re-derivar nada. Ninguna capa de `src/` recalcula criterios, re-clasifica ni oculta casos
por reglas propias — solo filtra lo que el usuario pide. Cualquier cifra que aparezca en
pantalla se deriva del JSON en carga, no se escribe a mano (misma regla que
`docs/campaign-stats.md` del repo de minería).

Datos y sus límites: [`data-contract.md`](data-contract.md). Lo que ahí dice que no
existe, aquí no se inventa.

## Historias de usuario

Backlog completo. Cada una dice de qué archivo sale el dato y qué pasa cuando ese dato
falta — en el dataset entregado los 94 casos traen `dependency_change` por construcción
y `bot_pr`/`dependency_diff`/`human_fix` son 94/94, así que "falta" solo aplica si alguien
borra o sustituye `gold_manifest.enriched.json`.

**Panel general** (`gold_manifest.enriched.json`, agregado en cliente)

- **HU1.** Como lector quiero ver, al entrar, cuántos gold hay y cómo se reparten por
  familia rota, para entender el corpus antes de ver un caso suelto. → `android` 43,
  `configuration` 37, mixtas 11, `ios` 2, `shared` 1 (sobre 94).
- **HU2.** Como lector quiero ver la distribución por repo, para saber que el corpus está
  dominado por unos pocos proyectos. → `Oztechan/CCC` 19/94, `prof18/feed-flow` 16,
  y 7 repos con 1 solo caso — la barra debe hacer visible ese desbalance, no promediarlo.
- **HU3.** Como lector quiero click­ear un segmento del panel (una familia, un repo) y que
  filtre la lista de abajo, para no repetir la selección en dos controles distintos.

**Índice filtrable** (`gold_manifest.enriched.json`)

- **HU4.** Como lector quiero filtrar por repo, familia rota, target roto, tipo de update
  y JDK, combinando varios a la vez (OR dentro de un filtro, AND entre filtros), para
  llegar a un subconjunto preciso.
- **HU5.** Como lector quiero buscar texto libre (id, owner, repo, nombre de dependencia),
  sabiendo que **no hay filtro dedicado por dependencia**: 61/94 casos tienen
  `dependency_update.name: "unknown"`, y el `dependency_change.label` que sí los nombra es
  el alias que eligió cada repo (`koinCore` aquí, `koin-bom` allá), así que agrupar por él
  mentiría sobre la cobertura. La búsqueda de texto sí toca `bot_pr.title`, presente en
  los 94/94.
- **HU6.** Como lector quiero que la URL cargue los filtros activos, para compartir
  "estos 19 casos" con un enlace.

**Ficha de caso — cabecera y qué se actualizó**

- **HU7.** Como lector quiero ver qué bot (o agente) abrió el PR y su título real, no solo
  la clasificación `fallback/direct/…`. → viene de `bot_pr.author_login`/`title`;
  en los 94 entregados hay tres: `renovate[bot]` (63), `dependabot[bot]` (30) y
  `renovate-mike[bot]` (1). Los 132 del estudio traían además `tramline-github[bot]` y
  `Copilot` (GitHub lo tipa `Bot` vía API aunque el login no termine en `[bot]` — su PR
  real, `Tencent-TDS/KuiklyUI#1093`, tiene título en lenguaje natural y por eso cae en
  `fallback`); ambos cayeron en la segunda revisión, así que la UI no los verá.
- **HU8.** Como lector quiero ver el diff real de la dependencia (`dependency_diff`), para
  saber qué cambió aunque el título no haya parseado. Mediana: 1 archivo tocado (típicamente
  `gradle-wrapper.properties` o un catálogo de versiones); 3 en el caso más grande.

**Ficha de caso — matriz antes/después** (`gold_manifest.enriched.json`)

- **HU9.** Como lector quiero una rejilla target×stage donde base es siempre 100% verde
  (0/94 excepciones — TODOS los targets disponibles del repo se prueban, y TODOS deben
  salir verdes para calificar) y updated muestra qué rompió, para leer el argumento del
  caso de un vistazo.
- **HU10.** Como lector quiero que `environment_unavailable` nunca se pinte como fallo del
  repo — es una limitación nuestra (sin SDK, sin simulador), no evidencia.

**Ficha de caso — el fix humano** (`human_fix`)

- **HU11.** Como lector quiero ver cuántos commits humanos arreglaron el break y sus
  autores/fechas. → 70/94 (74%) tienen exactamente 1 commit; el máximo es 12
  (`svenjacobs/reveal#132`).
- **HU12.** Como lector quiero ver la lista de archivos que tocó el fix, con
  `+adiciones/-borrados` por archivo. → mediana 2 archivos.
- **HU13.** Como lector quiero, por cada archivo, el diff completo antes/después con
  números de línea, para leer el arreglo real sin salir a GitHub.
- **HU14.** Como lector, cuando el fix es grande (5/94 casos tocan >20 archivos; el
  extremo, `Oztechan/CCC#3523`, son 168 — `mokoResources` regenerando un archivo por
  moneda, un solo arreglo pero gordo), quiero un aviso explícito
  ("este arreglo es grande — puede incluir cambios no relacionados") en vez de que la vista
  renderice 168 diffs de golpe. Mismo espíritu que el caveat propio del dataset:
  `has_human_followup_commit` es señal de ranking, no gate, y ya hay un caso documentado
  (`cpu-info#117`) donde el "fix" era solo un `renovate.json`.
  La deriva de `main` ya no llega hasta aquí: `Oztechan/CCC#3464` tenía 49 commits y 238
  archivos porque el rango `head_sha..refs/pull/<n>/head` recoge todo lo que aterrizó en
  main mientras el PR estuvo abierto, y el enriquecimiento lo deja en 2 commits y 3
  archivos (ver `enrichment.md` en el repo de minería). Lo que queda grande, lo está de
  verdad.

**Fuera de este backlog** (ver §"Fuera de alcance" más abajo): el embudo completo,
estado de reparación, y texto real de error de compilación — ninguno existe en un
artefacto hoy.

## Dos vistas

```
/                       índice: los 94 casos, filtrables
/#/case/:owner/:name/:pr  ficha de un caso
```

---

## 1. Índice

### Panel general

Antes de la lista, un resumen de agregados — leído en carga, nunca fijado a mano:

- conteo total (fijo, no reacciona a los filtros): `94 cases · 19 repos`
- distribución por familia rota (`android` 49, `configuration` 40, mixtas 12, `ios` 2,
  `shared` 2) y por target individual
- distribución por repo (muy desbalanceada — `Oztechan/CCC` sola son 19 de 94)
- distribución por JDK (17, 21, 20, 11) y por tipo de update (`fallback`, `direct`,
  `plugin-toolchain`, `platform-integration`)

Cada barra/segmento es también un filtro: clickear "android" en la distribución de
familias equivale a activar ese filtro sobre la lista de abajo. Un solo dataset, una sola
fuente de verdad para conteos y filtros — no se calculan dos veces.

El conteo de la cabecera (`94 cases · 19 repos`) es el total del corpus, no cambia con
los filtros. Debajo de la búsqueda, un conteo aparte (`37 of 94 cases shown`) sí
reacciona al filtro activo — y solo se muestra cuando hay algún filtro puesto.

### Filtros

Todas las opciones se **derivan del JSON en carga**, nunca se codifican: si se regenera el
manifest con un repo nuevo, aparece solo. Cada opción lleva su conteo, y las que dejarían
cero resultados se muestran deshabilitadas en vez de desaparecer (que se mueva la lista
bajo el cursor es peor que una opción gris).

| filtro | tipo | fuente |
|---|---|---|
| búsqueda | texto libre | contra `id`, owner, name, `dependency_update.name` |
| repo | multi-select | 19 valores, ordenados por nº de casos desc |
| familia rota | multi-select | `android`, `configuration`, `ios`, `shared` |
| target roto | multi-select | incluye variantes `-test` |
| tipo de update | multi-select | `fallback`, `direct`, `plugin-toolchain`, `platform-integration` |
| JDK | multi-select | 11, 17, 20, 21 |
| requisitos | toggles | CocoaPods (11), submódulos (35), Xcode, Android SDK |

Multi-select combina con **OR dentro de un filtro y AND entre filtros** (repo A o B, *y*
que rompa android). Un botón "limpiar filtros" visible cuando hay alguno activo.

**No hay filtro por dependencia.** 61 de 94 casos son `"unknown"`: ofrecerlo como
dimensión sugeriría que el corpus está clasificado por dependencia, y no lo está. Se puede
buscar por texto, que es honesto sobre lo que devuelve.

### Estado en la URL

Los filtros viven en el query string (`?repo=Oztechan/CCC&family=android`). Un compañero
de tesis debe poder pegar "estos 19 casos" en un chat. Recargar conserva la vista; atrás
funciona.

### La lista

Una fila por caso, en el mismo orden estable del manifest (`id` ascendente — repo, luego
PR). Sin control de ordenamiento en la UI: no se pidió y el orden del manifest ya es
determinista y diffable entre regeneraciones; se añade si hace falta reordenar por otra
columna.

```
Oztechan/CCC#2574                                    2024-03-11
android · JDK 17 · Gradle 8.7 · Kotlin 2.0.0
rompe: configuration                          [✗ configuration]
```

Cada fila lleva el indicador de qué familia rompió, con **texto además del color**. Toda
la fila es un enlace a la ficha.

Cero resultados: mensaje que diga qué filtro está de más, no un vacío mudo.

---

## 2. Ficha de caso

La vista que importa. Cinco bloques, todos de solo lectura.

### Cabecera

`owner/name#PR`, fecha del commit base, y enlace externo al PR en GitHub (marcado como
externo). Los dos SHAs, abreviados a 7 caracteres, copiables al completo con un clic.

Si el enriquecido (`bot_pr`, ver `data-contract.md`) está presente: qué bot exactamente
abrió el PR (`renovate[bot]`, `dependabot[bot]`, …), el título real y sus labels. Sin
enriquecido, se cae a lo que ya trae el manifest base (`dependency_update.kind`, y el
nombre si no es `"unknown"`) — la vista nunca depende de un archivo que puede no existir.

### Qué se actualizó

Cuando `dependency_diff` está presente, el diff real del propio bot (`base_sha` →
`head_sha`): qué archivo tocó y qué línea cambió — típicamente una versión en un catálogo
o en `gradle-wrapper.properties`. Esto es lo que reemplaza a `dependency_update.name`
cuando vale `"unknown"` (61 de 94 casos): en vez de un nombre no parseado del título, el
cambio real. Renderizado como diff unificado, no como texto plano.

### Matriz de probes

El corazón de la vista: una rejilla **target (filas) × stage (columnas)**.

```
                  base      updated
shared              ✓          ✓
android             ✓          ✗
android-test        ✓          ✗
ios                 ✓          ✓
ios-test            ✓          ✓
configuration       –          ✗
```

- `✓` verde, `✗` rojo, `–` sin probe para esa celda, `⊘` `environment_unavailable`.
- **`environment_unavailable` nunca se pinta como fallo.** Significa que la campaña no
  pudo construir ese target (sin SDK, sin simulador), no que el repo esté roto. Va en
  gris con su propio glifo y su explicación en el tooltip.
- `configuration` es una fila más, pero no es un target de compilación: es "Gradle no
  pudo ni configurar el proyecto tras el bump". La fila lo dice.
- Un rojo con `has_parseable_error: false` se marca aparte — es un rojo que la selección
  no cuenta como evidencia.
- Nunca solo color: cada celda lleva glifo y `aria-label` con el estado en palabras.

Leer esta rejilla debe bastar para ver el argumento del caso: columna base verde, columna
updated con algo rojo.

### El fix humano

Solo si `human_fix` está presente en el enriquecido — este bloque no existe en el
manifest base. Cuando está:

- cuántos commits humanos arreglaron esto (normalmente 1; el modelo ya excluye merges y
  commits del propio bot — ver `github_api.py::_true_facts`), con autor y fecha de cada
  uno.
- la lista de archivos que tocó, con `+adiciones/-borrados` por archivo — responde
  directamente "cuántos archivos tocó el humano".
- por cada archivo, el **diff completo antes/después** en un visor de diff con números de
  línea (verde lo añadido, rojo lo borrado) — no una lista de nombres, el contenido real.
  Colapsado por defecto si el patch supera ~300 líneas, con un botón para expandir.

Sin `human_fix` (manifest base solo), este bloque no se dibuja — no hay una versión vacía
o con placeholder, se omite entero.

### Requisitos

JDK y su variable de entorno; Gradle, Kotlin y AGP tal como los declaraba el repo **en ese
commit** (los `null` se muestran como "no declarado", no se ocultan ni se rellenan con el
valor actual); y las banderas de CocoaPods, submódulos, Android SDK y Xcode. Puramente
informativo — no hay comandos para copiar ni flujo de reproducción en esta vista.

Navegación anterior/siguiente dentro del filtro activo, para recorrer una selección sin
volver al índice.

---

## Fuera de alcance

Deliberado. Cada uno se añade cuando haga falta, no antes:

- **El embudo completo** (479 tier-1 → 443 probados → 132 gold). No está en el manifest;
  necesita otro export desde `exploration.db`.
- **Estado de reparación** por caso. Es el otro repo, y ese dato no existe todavía.
- **Texto real del error de compilación.** Pendiente, no descartado — ver
  `data-contract.md` §Enriquecimiento. No existe en ningún artefacto hoy: el adapter lo
  descarta tras cada build y solo persiste un booleano. Recuperarlo exige re-ejecutar
  Gradle sobre los 234 targets rojos con el JDK exacto de cada probe — horas de cómputo,
  se decide aparte de este documento.
- **Backend, auth, escritura de cualquier tipo.** El dataset es congelado por diseño.
- **Una vista de contexto de campaña.** Existió y se quitó: las definiciones del estudio,
  el entorno del host y las amenazas a la validez son material de la tesis, no de la
  pantalla. Viven en `docs/data-contract.md` (§Segunda revisión, §Amenazas a la validez);
  los bloques de cabecera del manifest siguen en el JSON, sin lector en `src/`.

## Accesibilidad

No negociable, son cuatro cosas: estado nunca solo por color; navegación completa por
teclado incluyendo los filtros; foco visible; y contraste AA sobre los verdes y rojos de
la matriz, que es justo donde el color se usa como dato.
