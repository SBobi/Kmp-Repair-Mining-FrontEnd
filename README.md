# kmp-repair-mining-frontend

Explorador web de los **94 casos** del corpus producido por
[`Kmp-Repair-Mining`](../Kmp-Repair-Mining): actualizaciones reales de dependencia, abiertas
por un bot, que rompieron un build multiplataforma y que alguien arregló después.

**Este repo solo muestra.** No genera datos, no ejecuta nada, no reproduce builds, no decide
qué es un caso. Importa un JSON y lo dibuja.

## Estado

**Implementado y verificado en navegador.** Vite + React + TypeScript, dos vistas (índice
filtrable y ficha de caso).

## Correr

```bash
npm install
npm run dev      # http://localhost:5173
```

Build, preview y tests en [docs/stack.md](docs/stack.md#comandos).

## De dónde salen los datos

`data/public_manifest_v1.json` lo genera `corpus-mining publish` en el repo de minería,
que es también donde se decide qué contiene:

```bash
cd ../Kmp-Repair-Mining && corpus-mining publish
cp ../Kmp-Repair-Mining/exports/public_manifest_v1.json data/
cp -R ../Kmp-Repair-Mining/exports/third_party_licenses public/
```

**No es `gold_manifest.enriched.json`, y la diferencia no es de nombre.** Ese archivo era
el dataset de trabajo, y copiarlo acá es como esta app sirvió durante meses mensajes de
commit, rutas de la máquina que minó y `GPL-3.0` deprecado después de que el corpus dejara
de publicarlos. `publish` deriva el archivo del `.db` ya minimizado en su propia frontera de
serialización, así que copiarlo no puede reintroducir un campo retirado (auditoría D15/M08).

Esa etapa parte de los **132 casos gold del estudio** y aplica una segunda revisión de seis
reglas —¿es un bump real? ¿su base prueba más que un solo target contado dos veces? ¿lo
arregló una persona? ¿mueve una dependencia o veinte?— que deja 94 casos en 19 repos. Las
seis reglas, con sus casos excluidos nombrados uno por uno y las amenazas a la validez del
conjunto resultante, están en
[`Kmp-Repair-Mining/docs/enrichment.md`](../Kmp-Repair-Mining/docs/enrichment.md).

El archivo trae además su propio informe de exclusión (`second_review`), así que esa
procedencia se comprueba sin volver a correr nada.

Hasta el 2026-07-30 ese enriquecimiento vivía aquí, en `scripts/enrich.mjs` y en dos filtros
de `src/data.ts`. Se movió porque decidir qué es un caso es responsabilidad del corpus, no
del visor — ver
[ADR 0010](../Kmp-Repair-Mining/docs/decisions/0010-second-review-belongs-to-the-corpus.md).

## Docs

- [docs/data-contract.md](docs/data-contract.md) — la forma exacta del archivo que esta app
  lee, sus cifras reales, y **lo que no contiene** (sin texto de error real, sin nombre
  canónico de dependencia, sin los no-gold)
- [docs/spec.md](docs/spec.md) — 14 historias de usuario y las dos vistas: índice filtrable,
  y ficha de caso con su matriz de probes y el fix humano
- [docs/stack.md](docs/stack.md) — Vite + React + TS, estructura real de `src/`, y qué
  dependencias no se añadieron (y por qué)
