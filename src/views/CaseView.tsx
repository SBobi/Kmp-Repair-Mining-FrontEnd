import { useState } from "react";
import { DiffView } from "../components/DiffView";
import { ProbeMatrix } from "../components/ProbeMatrix";
import { cases, filterCases, filtersFromParams, isLargeFix, sortByRecency } from "../data";
import { navigate, type Route } from "../routes";
import type { FileDiff } from "../types";

function FixFile({ file }: { file: FileDiff }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fix-file">
      <button type="button" className="fix-file-header" onClick={() => setOpen((v) => !v)}>
        <span className="path">{file.path}</span>
        <span className="counts">
          +{file.additions} / −{file.deletions}
        </span>
      </button>
      {open && <DiffView patch={file.patch} />}
    </div>
  );
}

export function CaseView({ route }: { route: Extract<Route, { name: "case" }> }) {
  const [fixOpen, setFixOpen] = useState(false);
  const selected = cases.find(
    (c) => c.repo.owner === route.owner && c.repo.name === route.repoName && c.pull_request.number === route.pr,
  );

  const filters = filtersFromParams(route.params);
  const scoped = sortByRecency(filterCases(cases, filters));
  const list = scoped.length > 0 ? scoped : cases;

  if (!selected) {
    return (
      <section style={{ padding: "56px 0" }}>
        <p className="empty-state">
          Unknown case {route.owner}/{route.repoName}#{route.pr}.{" "}
          <a href="#/">Back to the index</a>.
        </p>
      </section>
    );
  }

  const idx = list.findIndex((c) => c.id === selected.id);
  const step = (dir: 1 | -1) => {
    if (idx === -1) return;
    const next = list[(idx + dir + list.length) % list.length];
    navigate(`/case/${next.repo.owner}/${next.repo.name}/${next.pull_request.number}`, route.params);
    setFixOpen(false);
  };

  const humanFix = selected.human_fix;
  const bigFix = humanFix ? isLargeFix(humanFix.files.length) : false;
  const change = selected.dependency_change!;
  const dependencyFile = selected.dependency_diff?.files.find((f) => (f.path.split("/").pop() ?? f.path) === change.label);

  return (
    <section style={{ padding: "56px 0" }}>
      <div className="case-header">
        <div>
          <h2>
            {selected.repo.owner}/{selected.repo.name} #{selected.pull_request.number}
          </h2>
          <p className="subline">
            base commit {selected.pull_request.base_commit_date?.slice(0, 10) ?? "unknown"} ·{" "}
            <a href={selected.pull_request.url} target="_blank" rel="noreferrer">
              view PR on GitHub ↗
            </a>{" "}
            ·{" "}
            {/* The diffs below are this project's code, not ours. Naming the licence is
                attribution, not permission — an earlier version of this comment claimed it
                "entitles us to show it", which overstates what a label does. The basis for
                redistributing is complying with that licence per element; the notices
                themselves travel in exports/third_party_licenses/, stored locally so they
                resolve without this link. */}
            {selected.license.local_text ? (
              <a
                href={`${import.meta.env.BASE_URL}third_party_licenses/${selected.license.local_text}`}
                target="_blank"
                rel="noreferrer"
                title={`Licence text as it stood at ${selected.license.resolved_at.slice(0, 7)}, served from this site`}
              >
                {selected.license.spdx} ↗
              </a>
            ) : (
              <a href={selected.license.url} target="_blank" rel="noreferrer">
                {selected.license.spdx} ↗
              </a>
            )}
          </p>
          <p className="shas" title="click to copy the full SHA" onClick={() => navigator.clipboard?.writeText(selected.pull_request.base_sha)}>
            {selected.pull_request.base_sha.slice(0, 7)} →{" "}
            <span onClick={(e) => { e.stopPropagation(); navigator.clipboard?.writeText(selected.pull_request.head_sha); }}>
              {selected.pull_request.head_sha.slice(0, 7)}
            </span>
          </p>
        </div>
        <span className="badge" style={{ background: "#f4f2ec", color: "#1d3b62" }}>
          {selected.bot_pr?.author_login ?? selected.update_kind}
        </span>
      </div>

      {selected.bot_pr?.title && (
        <p style={{ margin: "-16px 0 32px", color: "var(--muted)", font: "500 16px var(--sans)" }}>“{selected.bot_pr.title}”</p>
      )}

      <div className="case-grid">
        <div>
          <div style={{ marginBottom: 32 }}>
            <h3>What was updated</h3>
            <p className="bump">
              <span className="dep">{change.label}</span>
              {change.from && (
                <>
                  <span className="ver">{change.from}</span>
                  <span className="arrow" aria-hidden="true">
                    →
                  </span>
                </>
              )}
              <span className="ver to">{change.to}</span>
            </p>
            {dependencyFile && <DiffView patch={dependencyFile.patch} />}
          </div>

          <div>
            <h3>Requirements</h3>
            <div className="requirement-chips">
              <span className="chip" style={{ cursor: "default" }}>
                JDK {selected.requirements.jdk_version ?? "not declared"}
              </span>
              <span className="chip" style={{ cursor: "default" }}>
                Gradle {selected.requirements.gradle_wrapper ?? "not declared"}
              </span>
              <span className="chip" style={{ cursor: "default" }}>
                Kotlin {selected.requirements.kotlin ?? "not declared"}
              </span>
              <span className="chip" style={{ cursor: "default" }}>
                AGP {selected.requirements.android_gradle_plugin ?? "not declared"}
              </span>
              {selected.requirements.uses_cocoapods && <span className="chip" style={{ cursor: "default" }}>CocoaPods</span>}
              {selected.requirements.has_git_submodules && <span className="chip" style={{ cursor: "default" }}>Git submodules</span>}
            </div>
          </div>
        </div>

        <ProbeMatrix probes={selected.probes} />
      </div>

      {humanFix && (
        <div>
          <h3>Human fix</h3>
          {/* Before the diff, not after it, and on every case rather than once at the root
              (audit A18). Someone arriving on a deep link never sees a site-wide banner. */}
          {/* Attribution comes from the licence text, never from the account that hosts the
              repository (audit D21). `repo.owner` says who published it, not who holds
              copyright in it, and for 6 of the 19 repositories the licence names nobody at
              all — so the page points at the text it ships instead of inventing a name. */}
          <div className="warning-banner">
            ⚠ Third-party code, shown under <strong>{selected.license.spdx}</strong> as it stood at{" "}
            <code>{selected.license.resolved_at.slice(0, 7)}</code>.{" "}
            {selected.license.names_a_holder
              ? "Copyright remains with the rightsholders named in the licence text below."
              : "The licence text names no copyright holder — the project left the template line unfilled — so none is stated here."}{" "}
            This is a research excerpt, validated only against this study&rsquo;s compilation
            criterion — not reviewed by the project&rsquo;s maintainers, and not to be applied
            to a production system.
          </div>
          <button type="button" className="fix-summary" onClick={() => setFixOpen((v) => !v)}>
            <div>
              <p className="headline">
                {humanFix.commits.length} commit{humanFix.commits.length === 1 ? "" : "s"} ·{" "}
                {humanFix.commits[0]?.author_kind} · {humanFix.commits[0]?.authored_at.slice(0, 10)}
              </p>
              <p className="detail">
                {humanFix.files.length} file{humanFix.files.length === 1 ? "" : "s"} · +
                {humanFix.files.reduce((s, f) => s + f.additions, 0)} / −{humanFix.files.reduce((s, f) => s + f.deletions, 0)}
              </p>
            </div>
            <span className="toggle-glyph">{fixOpen ? "−" : "+"}</span>
          </button>

          {bigFix && (
            <div className="warning-banner caution">
              ⚠ This PR stayed open a long time. Some of these changes may be unrelated to the fix.
            </div>
          )}

          {fixOpen && (
            <div className="fix-files">
              {humanFix.files.map((f) => (
                <FixFile key={f.path} file={f} />
              ))}
            </div>
          )}
        </div>
      )}

      <p className="case-nav">
        <button type="button" onClick={() => step(-1)}>
          ◀ previous
        </button>{" "}
        ·{" "}
        <button type="button" onClick={() => step(1)}>
          next ▶
        </button>{" "}
        <span className="context">within the active filter</span>
      </p>
    </section>
  );
}
