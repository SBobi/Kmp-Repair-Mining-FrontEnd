import { describe, expect, it } from "vitest";
import {
  cases,
  dependencyChangeLabel,
  EMPTY_FILTERS,
  familyBucket,
  filterCases,
  filtersFromParams,
  matchesFilters,
  optionCounts,
  paramsFromFilters,
  parseDiffLines,
  repoSlug,
  secondReview,
} from "./data";
import type { GoldCase } from "./types";

// These are boundary checks, not a re-implementation of the review: the rules that
// produced this file run in `corpus-mining enrich` and are tested there
// (tests/interfaces/test_campaign_enrich.py). What this repo is entitled to assert is
// that the file it was handed is the file it was promised — so a dataset swapped for a
// stale or half-generated one fails here instead of rendering silently wrong.
describe("gold_manifest.enriched.json — the contract this app is handed", () => {
  it("loads 94 cases across 19 repos", () => {
    expect(cases).toHaveLength(94);
    expect(new Set(cases.map(repoSlug)).size).toBe(19);
  });

  it("carries its own audit trail: 132 reviewed, 94 kept, 38 excluded by six rules", () => {
    expect(secondReview.reviewed).toBe(132);
    expect(secondReview.kept).toBe(cases.length);
    expect(secondReview.excluded).toBe(38);
    expect(secondReview.excluded_cases).toHaveLength(38);
    // The published per-rule tallies. Rules are applied in order and a case is counted
    // once, which is why `no-human-fix` recognizes 4 cases and discards none — the four
    // redux-kotlin ones are reverts, and rule 3 reaches them first.
    expect(Object.fromEntries(secondReview.rules.map((r) => [r.id, r.excluded]))).toEqual({
      "not-a-dependency-bump": 2,
      "bot-pr-is-not-an-update": 3,
      "fix-reverts-the-bump": 6,
      "narrow-android-only-base": 21,
      "no-human-fix": 0,
      "batch-bump": 6,
    });
  });

  it("names every excluded case, so a reader never has to take 38 on faith", () => {
    const byId = new Map(secondReview.excluded_cases.map((e) => [e.id, e.rule]));
    // One named casualty per rule, spot-checked against the mining repo's
    // docs/enrichment.md — the Copilot feature PR, the release-train merge, the pin
    // back to 1.7.3, the android-only base, and a 23-version Dependabot group.
    expect(byId.get("Tencent-TDS/KuiklyUI#1093")).toBe("not-a-dependency-bump");
    expect(byId.get("msasikanth/twine#1233")).toBe("bot-pr-is-not-an-update");
    expect(byId.get("phansier/Coffeegram#340")).toBe("fix-reverts-the-bump");
    expect(byId.get("usuiat/Zoomable#38")).toBe("narrow-android-only-base");
    expect(byId.get("phansier/Coffeegram#523")).toBe("batch-bump");
    // And nothing excluded is also present.
    for (const id of byId.keys()) expect(cases.find((c) => c.id === id)).toBeUndefined();
  });

  it("every case is renderable: a dependency change and at least one broken target", () => {
    for (const c of cases) {
      expect(c.dependency_change).not.toBeNull();
      expect(c.repair_signal.broken_targets.length).toBeGreaterThan(0);
      expect(dependencyChangeLabel(c)).toMatch(/.+ → .+/);
    }
    // Coordinated bumps survive and the index row says so with a `(+N)`: 4 koin
    // artifacts on one version, kotlin+ksp+compose in lockstep.
    expect(cases.find((c) => c.id === "Oztechan/CCC#3956")!.bump_count).toBe(4);
    expect(cases.find((c) => c.id === "msasikanth/twine#845")!.bump_count).toBe(3);
  });

  it("submodule pointer bumps count zero versions — a SHA is not a version", () => {
    // The 4 cases where `dependency_change` comes from the positional fallback reading
    // two `Subproject commit <sha>` lines. `bump_count` counts version-bearing lines and
    // a bare SHA has none, so it is 0 and `dependencyChangeLabel` emits no `(+N)`.
    // Known ceiling: Oztechan/CCC#2807 and #4332 move *two* submodules (basemob and
    // logmob) and the row names only the first without saying so. 2 of 94 cases; see the
    // mining repo's docs/enrichment.md ("Techos conocidos").
    const zero = cases.filter((c) => c.bump_count === 0).map((c) => c.id);
    expect(zero).toEqual([
      "Oztechan/CCC#2807",
      "Oztechan/CCC#4332",
      "meshtastic/Meshtastic-Android#5212",
      "meshtastic/Meshtastic-Android#5676",
    ]);
    expect(dependencyChangeLabel(cases.find((c) => c.id === "Oztechan/CCC#2807")!)).toBe(
      "basemob f30c8b7 → 4a15737",
    );
  });

  it("human_fix holds the repair, not the main-branch drift around it", () => {
    // Oztechan/CCC#3464 sat open for 20 days and its range swallowed ~15 merged PRs:
    // 49 commits over 238 files, of which the repair is 2 commits over 3 files.
    const c = cases.find((x) => x.id === "Oztechan/CCC#3464")!;
    expect(c.human_fix!.commits).toHaveLength(2);
    expect(c.human_fix!.files.map((f) => f.path)).toContain("gradle/libs.versions.toml");
    // Nothing anywhere still carries another PR's squash-merge or a bot's commit — the
    // UI shows these commits as "the human fix" and would be lying otherwise.
    for (const c of cases) {
      for (const commit of c.human_fix?.commits ?? []) {
        expect(commit.author_kind).toBe("human");
        const squashed = commit.message.match(/\(#(\d+)\)\s*$/);
        if (squashed) expect(squashed[1]).toBe(String(c.pull_request.number));
      }
    }
  });

  it("every base probe is green on >=2 real targets, per the study's stable-base gate", () => {
    for (const c of cases) {
      const base = c.probes.filter((p) => p.stage === "base" && p.status !== "environment_unavailable");
      expect(base.length).toBeGreaterThanOrEqual(2);
      expect(base.every((p) => p.status === "green")).toBe(true);
    }
  });
});

describe("matchesFilters", () => {
  it("ORs within a dimension, ANDs across dimensions", () => {
    const f = { ...EMPTY_FILTERS, families: ["android", "shared"], jdks: [17] };
    const result = filterCases(cases, f);
    for (const c of result) {
      expect(["android", "shared"]).toContain(familyBucket(c));
      expect(c.requirements.jdk_version).toBe(17);
    }
    // A case matching family but not jdk must be excluded (AND, not OR, across dimensions).
    const familyOnly = filterCases(cases, { ...EMPTY_FILTERS, families: ["android", "shared"] });
    expect(result.length).toBeLessThanOrEqual(familyOnly.length);
  });

  it("an empty filter matches everything", () => {
    expect(cases.every((c) => matchesFilters(c, EMPTY_FILTERS))).toBe(true);
  });
});

describe("familyBucket", () => {
  it("partitions all 94 cases into one exclusive bucket each", () => {
    const counts = optionCounts(cases, (c) => [familyBucket(c)]);
    expect(counts.get("android")).toBe(43);
    expect(counts.get("configuration")).toBe(37);
    expect(counts.get("mixed")).toBe(11);
    expect(counts.get("ios")).toBe(2);
    expect(counts.get("shared")).toBe(1);
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    expect(total).toBe(94);
  });
});

describe("filter <-> URL params round-trip", () => {
  it("survives a full filter set through serialize/deserialize", () => {
    const f = {
      ...EMPTY_FILTERS,
      search: "renovate",
      repos: ["Oztechan/CCC", "usuiat/Zoomable"],
      families: ["android"],
      jdks: [17, 21],
    };
    const roundTripped = filtersFromParams(paramsFromFilters(f));
    expect(roundTripped).toEqual(f);
  });

  it("an empty filter set produces an empty query string", () => {
    expect(paramsFromFilters(EMPTY_FILTERS).toString()).toBe("");
  });
});

// The extraction logic (diff scanning, submodule SHAs, version parsing) lives in the
// mining repo's `corpus-mining enrich`, with its own suite. This is only the formatter
// over fields that arrive already computed.
describe("dependencyChangeLabel", () => {
  it("formats a normal version bump as 'label from → to'", () => {
    const fake = { dependency_change: { label: "kotlin", from: "1.9.24", to: "2.0.0" }, bump_count: 1 } as GoldCase;
    expect(dependencyChangeLabel(fake)).toBe("kotlin 1.9.24 → 2.0.0");
  });

  it("omits the 'from' half when the enrichment couldn't determine one", () => {
    const fake = { dependency_change: { label: "kotlin", from: "", to: "v2.11.0" }, bump_count: 1 } as GoldCase;
    expect(dependencyChangeLabel(fake)).toBe("kotlin → v2.11.0");
  });

  it("announces the rest of a coordinated bump with a (+N)", () => {
    const fake = { dependency_change: { label: "koinCore", from: "3.5.6", to: "4.0.0" }, bump_count: 4 } as GoldCase;
    expect(dependencyChangeLabel(fake)).toBe("koinCore 3.5.6 → 4.0.0 (+3)");
  });

  it("every one of the 94 real cases reads as a real name/file + version pair", () => {
    for (const c of cases) {
      expect(c.dependency_change).not.toBeNull();
      expect(dependencyChangeLabel(c)).toMatch(/.+ → .+/);
    }
  });
});

describe("parseDiffLines", () => {
  it("strips diff headers and classifies +/-/context lines", () => {
    const patch = [
      "diff --git a/f.txt b/f.txt",
      "index 111..222 100644",
      "--- a/f.txt",
      "+++ b/f.txt",
      "@@ -1,2 +1,2 @@",
      " kept line",
      "-old line",
      "+new line",
    ].join("\n");
    const lines = parseDiffLines(patch);
    expect(lines.filter((l) => l.type === "meta")).toHaveLength(4);
    expect(lines.find((l) => l.type === "hunk")?.text).toBe("@@ -1,2 +1,2 @@");
    expect(lines.find((l) => l.type === "ctx")?.text).toBe("kept line");
    expect(lines.find((l) => l.type === "del")?.text).toBe("old line");
    expect(lines.find((l) => l.type === "add")?.text).toBe("new line");
  });
});

// Regression guard for the defect found on 2026-07-30: this site served 20 identifiable
// people's e-mail addresses inside its JS bundle for the whole corpus. The manifest is
// imported, so anything in it ships. See Kmp-Repair-Mining/docs/ethics.md, defect D1.
describe("the shipped manifest carries no direct identifiers", () => {
  const raw = JSON.stringify(cases);

  it("publishes neither author names nor e-mail addresses", () => {
    expect(raw).not.toContain('"author_email"');
    expect(raw).not.toContain('"author_name"');
  });

  it("carries author_kind instead, for every human-fix commit", () => {
    for (const c of cases) {
      for (const commit of c.human_fix?.commits ?? []) {
        expect(["human", "bot", "harness"]).toContain(commit.author_kind);
      }
    }
  });

  it("names the licence of every case it renders", () => {
    expect(cases).toHaveLength(94);
    for (const c of cases) {
      expect(["Apache-2.0", "MIT", "GPL-3.0", "BSD-3-Clause"]).toContain(c.license.spdx);
      // Resolved to the mined commit, not to the repo's state today.
      expect(c.license.resolved_at).toBe(c.pull_request.base_sha);
      expect(c.license.url).toContain(c.pull_request.base_sha);
    }
  });
});
