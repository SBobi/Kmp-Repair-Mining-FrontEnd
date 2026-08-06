// Loads the enriched gold manifest and derives everything the views need from it.
// No fetch, no loading state: the manifest is a build-time JSON import (see
// docs/stack.md#decisiones) — a frozen dataset, not something that changes at runtime.
//
// This module only reads, and `cases` is the file's own `cases` array untouched — no
// `.filter`, nothing re-derived. Every judgment about what counts as an explorable
// dependency-update case (is it a bump at all? does its base prove more than one target?
// did a person actually repair it? does it move one dependency or twenty?) is made once,
// upstream, by `corpus-mining enrich` in the mining repo, and the file carries its own
// audit trail in `second_review`. See docs/data-contract.md and, in the mining repo,
// docs/enrichment.md + decisions/0010-second-review-belongs-to-the-corpus.md.
//
// The rule that used to live here — dropping cases whose only "human fix" was written by
// the study's harness, and batch bumps of more than 4 versions — moved there with the
// rest. Convenience was the reason it was here, and convenience is not a reason for a
// viewer to hold half the definition of a corpus.

// `public_manifest_v1.json` is emitted by `corpus-mining publish` from the frozen corpus — a
// build artifact, never edited here. The viewer used to import a hand-copied
// `gold_manifest.enriched.json`, and that copy is how this app kept serving commit messages,
// local mirror paths and a deprecated `GPL-3.0` identifier long after the corpus itself had
// stopped publishing them. One source, derived, regenerable with one command.
import manifestJson from "../data/public_manifest_v1.json";
import type { GoldCase, Manifest, UpdateKind } from "./types";

const manifest = manifestJson as Manifest;

export const cases: GoldCase[] = manifest.cases;

// The corpus's own account of why these 94 and not the other 38. Nothing renders it;
// it exists so data.test.ts can assert the audit trail travelled with the data.
export const secondReview = manifest.second_review;

// The non-production warning, taken from the artifact instead of retyped here. This site is
// one of three places the sentence used to live independently, and a warning that drifts from
// the one inside the deposited file is worse than a warning nobody wrote twice.
export const experimentalWarning: string = manifest.warning;

export function repoSlug(c: GoldCase): string {
  return `${c.repo.owner}/${c.repo.name}`;
}

// The donut/badge/filter need one exclusive bucket per case, not the raw
// broken_families array — a case breaking android+ios+shared must land in exactly one
// pie slice, not three. "mixed" is this app's label, not a value the dataset itself
// holds (repair_signal.broken_families is always the plain list).
export function familyBucket(c: GoldCase): string {
  const families = c.repair_signal.broken_families;
  return families.length === 1 ? families[0] : "mixed";
}

export interface Filters {
  search: string;
  repos: string[];
  families: string[];
  targets: string[];
  kinds: UpdateKind[];
  jdks: number[];
}

export const EMPTY_FILTERS: Filters = {
  search: "",
  repos: [],
  families: [],
  targets: [],
  kinds: [],
  jdks: [],
};

export function hasActiveFilters(f: Filters): boolean {
  return (
    f.search.trim() !== "" ||
    f.repos.length > 0 ||
    f.families.length > 0 ||
    f.targets.length > 0 ||
    f.kinds.length > 0 ||
    f.jdks.length > 0
  );
}

function matchesSearch(c: GoldCase, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const haystack = [c.id, c.repo.owner, c.repo.name, c.dependency_change?.label ?? "", c.bot_pr?.title ?? ""]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

// AND across dimensions, OR within a dimension — an empty array on a dimension means
// "no constraint", never "match nothing".
export function matchesFilters(c: GoldCase, f: Filters): boolean {
  if (!matchesSearch(c, f.search)) return false;
  if (f.repos.length && !f.repos.includes(repoSlug(c))) return false;
  if (f.families.length && !f.families.includes(familyBucket(c))) return false;
  if (f.targets.length && !f.targets.some((t) => c.repair_signal.broken_targets.includes(t))) return false;
  if (f.kinds.length && !f.kinds.includes(c.update_kind)) return false;
  if (f.jdks.length && (c.requirements.jdk_version === null || !f.jdks.includes(c.requirements.jdk_version)))
    return false;
  return true;
}

export function filterCases(all: GoldCase[], f: Filters): GoldCase[] {
  return all.filter((c) => matchesFilters(c, f));
}

// Newest base commit first; cases with no known date sort last. Shared by the index
// list and case prev/next so both walk the same order.
export function sortByRecency(list: GoldCase[]): GoldCase[] {
  return [...list].sort((a, b) => (b.pull_request.base_commit_date ?? "").localeCompare(a.pull_request.base_commit_date ?? ""));
}

// Counts for one facet's options, computed against every *other* active filter — so a
// dimension's own selection never hides its own sibling options. A count of 0 tells the
// caller to render that option disabled instead of removing it (a moving list is worse
// UX than a greyed-out one).
export function optionCounts<T extends string | number>(
  scoped: GoldCase[],
  getValues: (c: GoldCase) => T[],
): Map<T, number> {
  const counts = new Map<T, number>();
  for (const c of scoped) {
    for (const v of new Set(getValues(c))) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return counts;
}

// The URL query string is the shareable form of a filter set (HU6) — "these 19 cases"
// is a link, not a screenshot.
export function paramsFromFilters(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.search) p.set("q", f.search);
  if (f.repos.length) p.set("repo", f.repos.join(","));
  if (f.families.length) p.set("family", f.families.join(","));
  if (f.targets.length) p.set("target", f.targets.join(","));
  if (f.kinds.length) p.set("kind", f.kinds.join(","));
  if (f.jdks.length) p.set("jdk", f.jdks.join(","));
  return p;
}

function csv(p: URLSearchParams, key: string): string[] {
  const raw = p.get(key);
  return raw ? raw.split(",").filter(Boolean) : [];
}

export function filtersFromParams(p: URLSearchParams): Filters {
  return {
    search: p.get("q") ?? "",
    repos: csv(p, "repo"),
    families: csv(p, "family"),
    targets: csv(p, "target"),
    kinds: csv(p, "kind") as UpdateKind[],
    jdks: csv(p, "jdk").map(Number),
  };
}

interface DiffLine {
  type: "add" | "del" | "ctx" | "hunk" | "meta";
  text: string;
}

// Turns a `git diff` blob (as produced by `corpus-mining enrich`) into renderable lines.
// Header noise (diff --git / index / --- / +++) collapses to "meta" so the view can
// skip it — the file path is already shown from FileDiff.path.
export function parseDiffLines(patch: string): DiffLine[] {
  return patch
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line): DiffLine => {
      if (line.startsWith("@@")) return { type: "hunk", text: line };
      if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("diff --git") || line.startsWith("index "))
        return { type: "meta", text: line };
      if (line.startsWith("+")) return { type: "add", text: line.slice(1) };
      if (line.startsWith("-")) return { type: "del", text: line.slice(1) };
      if (line.startsWith(" ")) return { type: "ctx", text: line.slice(1) };
      return { type: "meta", text: line };
    });
}

// A follow-up is "large" past the point a diff view stops being a quick skim — see
// docs/spec.md HU14. Threshold is on file count, matching the design's own warning
// banner condition, not the collapse-per-patch line count (that one lives in the view).
export function isLargeFix(fileCount: number): boolean {
  return fileCount > 20;
}

// Formats the fields the enrichment already computed (see module comment at the top) —
// the index row used to show build-environment facts (JDK/Gradle/Kotlin), which don't say
// what changed. `dependency_change` is guaranteed non-null on every case in `cases`: it
// is the field the second review's first rule is about, so a case that survives has one.
export function dependencyChangeLabel(c: GoldCase): string {
  const change = c.dependency_change!;
  const bump = change.from ? `${change.label} ${change.from} → ${change.to}` : `${change.label} → ${change.to}`;
  // A coordinated bump moves more than one version and `dependency_change` only names
  // the first — say so, instead of letting koin's 4 artifacts read as one line.
  // `bump_count` is computed at enrichment time, not re-counted here: it is also the
  // input to the batch-bump rule, and one number decided in two places is two numbers.
  const rest = c.bump_count - 1;
  return rest > 0 ? `${bump} (+${rest})` : bump;
}
