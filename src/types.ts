// Mirrors data/gold_manifest.enriched.json — see docs/data-contract.md for the source
// of every field. Written by hand: the union types here (UpdateKind, ProbeStatus) are
// exactly the values the dataset can hold, which a generated type wouldn't state.
//
// Nothing here is produced by this repo. The file is written by `corpus-mining enrich`
// in ../Kmp-Repair-Mining; these types are this app's reading of a contract it does not
// own, which is why they are asserted at exactly one boundary (`data.ts`).

export type UpdateKind = "direct" | "plugin-toolchain" | "platform-integration" | "fallback";
type ProbeStage = "base" | "updated";
type ProbeStatus = "green" | "red" | "environment_unavailable";

export interface Probe {
  target: string;
  stage: ProbeStage;
  status: ProbeStatus;
  has_parseable_error: boolean;
  jdk_version: number | null;
}

export interface FileDiff {
  path: string;
  additions: number;
  deletions: number;
  patch: string;
}

interface BotPr {
  author_login: string | null;
  title: string | null;
  body_excerpt: string;
  labels: string[];
}

interface DependencyDiff {
  files: FileDiff[];
}

interface DependencyChange {
  label: string;
  from: string;
  to: string;
}

interface HumanFixCommit {
  sha: string;
  // Not a name and not an address: the corpus does not publish either. See the mining
  // repo's docs/ethics.md — `author_kind` is the only distinction the analysis ever used.
  author_kind: "human" | "bot" | "harness";
  authored_at: string;
  message: string;
}

interface HumanFix {
  commits: HumanFixCommit[];
  files: FileDiff[];
}

export interface GoldCase {
  id: string;
  repo: {
    owner: string;
    name: string;
    clone_url: string;
    local_mirror: string;
    mirror_present: boolean;
  };
  pull_request: {
    number: number;
    url: string;
    base_sha: string;
    head_sha: string;
    base_commit_date: string | null;
  };
  dependency_update: {
    name: string;
    version_from: string;
    version_to: string;
    kind: UpdateKind;
  };
  repair_signal: {
    broken_targets: string[];
    broken_families: string[];
    base_green_targets: string[];
  };
  requirements: {
    jdk_version: number | null;
    jdk_env_var: string | null;
    gradle_wrapper: string | null;
    kotlin: string | null;
    android_gradle_plugin: string | null;
    uses_cocoapods: boolean;
    has_git_submodules: boolean;
    needs_android_sdk: boolean;
    needs_xcode: boolean;
  };
  probes: Probe[];
  // Null when the enrichment script could not reach the mirror or the GitHub API for
  // this case — the UI must hide the corresponding block rather than show empty state.
  bot_pr: BotPr | null;
  dependency_diff: DependencyDiff | null;
  human_fix: HumanFix | null;
  // Computed and reviewed by `corpus-mining enrich`, never here — the frontend only
  // reads this, it doesn't decide what counts as a dependency bump. Always non-null in
  // data/gold_manifest.enriched.json: the second review's first rule drops any case this
  // comes back null for (2/132 were — Copilot coding-agent PRs, gold by the mining
  // study's tier-1 gates but not a version bump at all).
  dependency_change: DependencyChange | null;
  // How many version-bearing lines the bot's own diff adds. The input to the batch-bump
  // rule upstream, and the `(+N)` on the index row here — one number, computed once.
  bump_count: number;
  // The licence governing the diff fragments this case embeds, resolved to its own
  // base_sha rather than to the repository's present state — msasikanth/twine relicensed
  // mid-campaign, so its cases differ from each other. Rendered, not decorative: showing
  // someone else's code without naming its licence is what this replaces.
  license: { spdx: string; resolved_at: string; url: string };
}

// The corpus's account of why these cases and not the other 38. Carried in the file so
// the provenance is checkable without re-running the pipeline that produced it; see the
// mining repo's docs/enrichment.md.
interface SecondReview {
  reviewed: number;
  kept: number;
  excluded: number;
  fetched: { bot_pr: number; dependency_diff: number; human_fix: number };
  note: string;
  rules: { id: string; description: string; excluded: number }[];
  excluded_cases: { id: string; rule: string; reason: string }[];
}

export interface Manifest {
  second_review: SecondReview;
  cases: GoldCase[];
}
