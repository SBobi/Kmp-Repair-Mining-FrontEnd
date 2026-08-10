# Stack y decisiones

Vite 8 + React 19 + TypeScript 7, sitio estático. **Implementado.** El dataset son 94
casos (1,2 MB) que llegan generados desde `../Kmp-Repair-Mining` — ver
[data-contract.md](data-contract.md). Casi toda decisión aquí es "no añadir la dependencia
que normalmente se añadiría", y cada una lleva su condición de reversión.

## Estructura real

```
data/public_manifest_v1.json       el dataset, derivado del corpus por `corpus-mining publish`
docs/                              estos documentos
src/
  main.tsx                  entrada, monta <App/>
  App.tsx                   header + nav + switch de las 3 rutas
  types.ts                  el manifest tipado, escrito a mano
  data.ts                   única fuente de datos: import del dataset, filtros,
                             facetas, parseo de diff, serialización a/desde la URL
  data.test.ts              la única suite (17 tests)
  routes.ts                 router hash, ~40 líneas
  style.css                 una hoja, custom properties para los tokens de color
  views/
    IndexView.tsx           panel general + filtros inline + lista (no hay Filters.tsx
                             aparte: los controles son ChipGroup + los propios
                             FamilyDonut/RepoBars, no una capa de abstracción extra)
    CaseView.tsx            las 5 secciones de la ficha, incluida FixFile inline
  components/
    ChipGroup.tsx           un control genérico reusado por 3 filtros multi-select
    FamilyDonut.tsx         donut SVG a mano (sin librería de charts)
    RepoBars.tsx            barras horizontales, mismo patrón que el donut
    ProbeMatrix.tsx         rejilla target×stage
    DiffView.tsx            diff unificado coloreado, colapsa a los 300 líneas
```

No existe `components/Filters.tsx` ni `components/Reproduce.tsx`: el primero resultó
innecesario (los controles ya viven donde se usan, ver ladder §2 — no hay una segunda
capa que envolver), el segundo se descartó cuando el sitio se definió como puramente
informativo (ver `docs/spec.md`).

## Decisiones

**Este repo no genera datos: los muestra.**
El enriquecimiento y la segunda revisión —qué es un bump real, qué base prueba algo, quién
arregló qué— vivían aquí en `scripts/enrich.mjs` y en dos `filter` de `data.ts`. Se
movieron a `corpus-mining enrich`, en el repo de minería, el 2026-07-30
([ADR 0010](../../Kmp-Repair-Mining/docs/decisions/0010-second-review-belongs-to-the-corpus.md)).
El motivo corto: aquel script resolvía `../../Kmp-Repair-Mining` y corría `git diff`/`git
log` sobre los espejos de ese repo, así que la dependencia iba al revés — no era un
consumidor del dataset, era una etapa del pipeline alojada en el repo equivocado. Y el
archivo generado tenía 100 casos mientras la app mostraba 94, porque dos de las seis
reglas corrían en la vista.
→ `data.ts` ya no filtra nada: `cases` es el array del archivo tal cual.

**Los datos se importan, no se piden.**
`data.ts` hace `import manifestJson from '../data/public_manifest_v1.json'` con
`resolveJsonModule`. Sin `fetch`, y por tanto sin estado de carga, sin estado de error,
sin spinner y sin race condition: tres ramas de UI que no hay que escribir ni probar. El
coste es que actualizar el corpus exige rebuild — aceptable para un dataset congelado por
diseño, y el bundle de producción lo paga como 202 KB gzip de JS (`npm run build` lo
avisa como chunk grande; no se dividió — es un dataset, no código, y no hay una segunda
ruta que se beneficie de cargarlo aparte).
→ Mover a `public/` y hacer `fetch` el día que los datos cambien sin querer redesplegar.

**Router hash escrito a mano, sin `react-router`.**
Tres rutas, ninguna anidada, ninguna protegida. `useSyncExternalStore` sobre
`hashchange` resuelve esto en unas quince líneas. El hash además evita configurar
rewrites: funciona igual en GitHub Pages, en un `python -m http.server` y abriendo el
`dist/` a pelo.
→ `react-router` cuando aparezcan rutas anidadas o carga por ruta.

**Estado con `useState` a secas, sin `useMemo`.**
El estado de la app son unos filtros (en `IndexView`) y una ruta (`useSyncExternalStore`
en `routes.ts`). Los filtros viven en la URL como fuente compartible (`history.replaceState`
en un `useEffect`, sin disparar `hashchange` — el estado que dibuja la vista es el
`useState` local, la URL es un espejo de solo escritura para compartir el enlace).
`optionCounts`/`filterCases` se recalculan en cada render sin memoizar: son un `filter`/
`Map` sobre 94 objetos, más barato que la heurística de comparación de un `useMemo`. Sin
servidor que consultar, tampoco hay caché que invalidar — nada que justifique Redux,
Zustand o TanStack Query.

**Filtrado con `Array.prototype.filter`.**
94 casos × un puñado de campos. Un índice de búsqueda o `fuse.js` para eso es más código
que el que ahorran. La búsqueda de texto es `toLowerCase().includes()` sobre id, owner,
repo, nombre de dependencia y (si el enriquecido lo trae) el título real del PR.
→ Reconsiderar por encima de unos pocos miles de casos, o si se quiere fuzzy de verdad.

**Sin virtualización.** 94 filas en el DOM no son un problema. `react-window` mide más
que el ahorro.

**Facetas derivadas en carga, no codificadas.**
`optionCounts` (en `data.ts`) recorre los casos y produce las opciones con sus conteos.
Ningún literal `['android','ios','shared']` salvo el mapa de colores del donut
(`FamilyDonut.tsx`), que es vocabulario fijo del dominio (los cinco valores posibles de
`familyBucket`) y no una lista que deba regenerarse — un manifest con un repo nuevo
aparece solo en `RepoBars`, sin tocar código.

**Un control genérico (`ChipGroup`) para los tres filtros de chips.**
Target roto, tipo de update y JDK son el mismo patrón (opciones + conteo + toggle) con
distinto dato de origen. Repo y familia no pasan por aquí: los conducen `RepoBars` y
`FamilyDonut`, que ya dibujan esa dimensión y hacen de control al hacer clic. Escribir tres
bloques de JSX casi idénticos es el slop más común (ladder §2); un componente parametrizado en
`value`/`label`/`count` lo evita sin ser una abstracción especulativa — tiene 3 usos
reales, no uno.

**CSS plano con custom properties, un archivo.**
Tres vistas. Los tokens de color (incluidos verde/rojo/gris de la matriz, tomados del
brand book en `/Desing`) van como variables en `:root` para poder ajustar contraste desde
un solo sitio. Un solo tema — claro — implementado; no se pidió modo oscuro.
→ Tailwind o CSS modules si crece a más de un puñado de componentes. `prefers-color-scheme`
si se pide tema oscuro.

**Tipos a mano en `types.ts`.**
129 líneas que espejan [`data-contract.md`](data-contract.md). Generarlos desde el
JSON con quicktype añade un paso de build y produce tipos peores: `dependency_update.kind`
es una unión de cuatro literales y `status` de tres, y eso hay que escribirlo. El JSON
importado se afirma como `Manifest` en un único punto — `data.ts` — que es la frontera de
confianza del dataset.

## Verificación

Una suite, `data.test.ts` (Vitest — instalado como dev dependency, no viene con Vite
pero es del mismo equipo y es la elección obvia), sobre `data.ts` — que es donde está
la única lógica no trivial del frontend: composición de filtros, derivación de facetas
y serialización de filtros a/desde la URL. La lógica de datos —extracción de versión, la
segunda revisión— se prueba en el repo de minería
(`tests/interfaces/test_campaign_enrich.py`, 67 tests), no aquí.

La mitad de esta suite son **checks de frontera**, no una re-implementación de las reglas:
comprueban que el archivo recibido es el prometido, de modo que un dataset viejo o a medio
generar falle aquí en vez de renderizarse mal en silencio.

Lo mínimo que debe fallar si algo se rompe (y ya falla si se rompe, todo verde):

- el dataset carga y da 94 casos y 19 repos;
- `second_review` declara 132 revisados / 94 conservados / 38 excluidos, con los seis
  tallies exactos (2·3·6·21·0·6) y los 38 casos nombrados; ninguno de los nombrados está
  también presente en `cases`;
- todo caso es renderizable: `dependency_change` no nulo, ≥1 target roto, y una etiqueta
  con la forma `algo → algo`;
- los 4 bumps de puntero de submódulo cuentan 0 versiones y no emiten `(+N)` — techo
  conocido, fijado como comportamiento;
- `human_fix` no arrastra la deriva de `main`: ningún commit firmado por bot, ningún squash
  merge de otro PR;
- todo caso tiene base 100% verde con ≥2 probes estables (el gate del estudio, no algo
  que este frontend deba re-verificar, pero si algún día se rompe en el dataset de entrada,
  este test lo dice antes que un usuario);
- filtros combinados: OR dentro de un filtro, AND entre filtros;
- `familyBucket` particiona los 94 en exactamente 5 buckets exclusivos que suman 94
  (android 43, configuration 37, mixed 11, ios 2, shared 1) — la geometría del donut
  depende de que esto sea una partición, no conteos solapados;
- ida y vuelta filtros → `URLSearchParams` → filtros sin pérdida;
- `parseDiffLines` separa cabeceras de diff de líneas de contenido y clasifica +/-/contexto.

Sin tests de render por componente, sin mocks del dataset: se prueba contra el JSON real,
que es estático y por tanto el mejor fixture posible.

**Playwright se usó una vez, para verificar la app corriendo en un navegador real
(screenshots del índice y de una ficha con fix grande) — no quedó
como dependencia del proyecto ni como parte de esta suite.** Si se quiere volver a hacer
ese tipo de verificación de forma repetible, instalar Playwright de nuevo entonces, no
mantenerlo cargado para una sola corrida.

## Comandos

```bash
npm install         # una vez
npm run dev         # servidor local con recarga en caliente
npm run build       # tsc -b (type-check) + vite build → dist/
npm run preview     # sirve dist/ tal como quedaría en producción
npm test            # vitest run — la suite de data.ts
```

Regenerar el dataset no es un comando de este repo (ver [data-contract.md](data-contract.md)):

```bash
cd ../Kmp-Repair-Mining && corpus-mining --db data/exploration.db enrich
cp ../Kmp-Repair-Mining/exports/public_manifest_v1.json data/
```

## Despliegue

`npm run build` → `dist/`, estático, sin variables de entorno ni backend. Sirve en
cualquier sitio; el router hash hace que funcione también sin configuración de rewrites.
