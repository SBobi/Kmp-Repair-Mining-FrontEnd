// Mirrors data/public_manifest_v1.json — see docs/data-contract.md for the source
// of every field. Written by hand: the union types here (UpdateKind, ProbeStatus) are
// exactly the values the dataset can hold, which a generated type wouldn't state.
//
// Nothing here is produced by this repo. The file is written by `corpus-mining publish`
// in ../Kmp-Repair-Mining, derived from the frozen corpus after its minimisation boundary;
// these types are this app's reading of a contract it does not own, which is why they are
// asserted at exactly one boundary (`data.ts`).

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
  labels: string[];
  // `body_excerpt` is gone: 46,749 bytes of free text carrying 321 URLs, withheld from the
  // public artifact because free text is where unexpected personal data lives and none of it
  // was needed to understand a build failure. See the mining repo's
  // domain/publication_policy.py.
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
  // `message` is gone. 149 messages, 5,586 bytes written by identifiable people, and a
  // reproducible sweep (`scripts/sweep_repair_messages.py`) names the repair strategy in 52
  // of them — third-party prose and a hint at the answer at the same time. The figure was
  // 115 here until 2026-08: measured once by hand with a word list nobody recorded, and
  // reaching it needs "update" and "bump", which describe the bot's change rather than the
  // repair. The SHA above still resolves the message on the public host for anyone
  // auditing, so nothing reproducible is lost.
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
    // No `local_mirror` / `mirror_present`: the mining machine's directory layout, which a
    // third party cannot reproduce and does not need.
  };
  pull_request: {
    number: number;
    url: string;
    base_sha: string;
    head_sha: string;
    base_commit_date: string | null;
  };
  // `dependency_update` is gone: a guess parsed from the PR title that disagreed with the
  // real diff in 86 of 94 cases and was literally `"unknown"` in many. `dependency_change`
  // below, read off the diff, is the canonical record and always non-null. Its `kind` is the
  // one part worth keeping, and it comes from the pipeline's own column rather than the
  // parsed block.
  update_kind: UpdateKind;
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
  // the published manifest: the second review's first rule drops any case this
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
  // `local_text` names the licence text inside `public/third_party_licenses/`, which ships
  // with the site. The `url` is a github.com link and stops resolving the moment the
  // repository is renamed, made private, or the reader is offline — and this page is the
  // first surface an artifact evaluator opens. Naming a licence is attribution; carrying
  // its text is what the licence families actually require.
  license: {
    spdx: string;
    resolved_at: string;
    url: string;
    local_text: string | null;
    // Hash of that text, so a *stale* copy is caught and not only a missing one. The site
    // keeps its own copy of the package, and a copy left behind is precisely how this
    // viewer served withdrawn fields for months.
    local_text_sha256: string | null;
    // Whether the licence text at that commit names a copyright holder at all. This page
    // used to say copyright remained with `repo.owner`, which is a provenance fact worn as
    // a title claim: a GitHub account can host code whose rightsholders are other people.
    // In 6 of the 19 repositories the licence names nobody, because the FSF and the ASF
    // ship their licences with the copyright line as a template and those projects never
    // filled it in. Measured by the licence auditor per case; never inferred here.
    names_a_holder: boolean;
  };
  // Machine-readable counterpart of the banner the UI shows (audit A18). A consumer
  // scripting against this file must reach the same conclusion as someone reading the page:
  // these patches are experimental output, and no maintainer has reviewed them.
  experimental_only: true;
  maintainer_reviewed: false;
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
  // The corpus's own wording of the non-production warning. Rendered rather than
  // rewritten: three copies of this sentence existed — the deposited notice, the run
  // provenance model and this site's banner — and none imported the others. That is the
  // shape of the defect where 'academic quotation' survived being corrected once, because
  // it lived twice and only one copy was fixed (audit A02/A26).
  warning: string;
  second_review: SecondReview;
  cases: GoldCase[];
}
