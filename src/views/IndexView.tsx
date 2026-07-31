import { useEffect, useState } from "react";
import { ChipGroup } from "../components/ChipGroup";
import { FamilyDonut } from "../components/FamilyDonut";
import { RepoBars } from "../components/RepoBars";
import {
  cases,
  dependencyChangeLabel,
  EMPTY_FILTERS,
  familyBucket,
  filterCases,
  filtersFromParams,
  hasActiveFilters,
  optionCounts,
  paramsFromFilters,
  repoSlug,
  sortByRecency,
  type Filters,
} from "../data";
import { caseHref } from "../routes";
import type { UpdateKind } from "../types";

const TOTAL = cases.length;
const REPO_COUNT = new Set(cases.map(repoSlug)).size;

const FAMILY_COUNTS = optionCounts(cases, (c) => [familyBucket(c)]);
const REPO_COUNTS = optionCounts(cases, (c) => [repoSlug(c)]);

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function IndexView({ initialParams }: { initialParams: URLSearchParams }) {
  const [filters, setFilters] = useState<Filters>(() => filtersFromParams(initialParams));

  // The URL is kept in sync for sharing (HU6), but doesn't drive re-renders itself —
  // replaceState so every keystroke/toggle doesn't spam browser history.
  useEffect(() => {
    const query = paramsFromFilters(filters).toString();
    const hash = query ? `#/?${query}` : "#/";
    window.history.replaceState(null, "", hash);
  }, [filters]);

  const filtered = sortByRecency(filterCases(cases, filters));
  const currentParams = paramsFromFilters(filters);

  const targetCounts = optionCounts(filterCases(cases, { ...filters, targets: [] }), (c) => c.repair_signal.broken_targets);
  const kindCounts = optionCounts(filterCases(cases, { ...filters, kinds: [] }), (c) => [c.dependency_update.kind]);
  const jdkCounts = optionCounts(filterCases(cases, { ...filters, jdks: [] }), (c) =>
    c.requirements.jdk_version !== null ? [c.requirements.jdk_version] : [],
  );

  return (
    <section style={{ padding: "56px 0 20px" }}>
      <h1 className="serif" style={{ fontSize: 38, margin: "0 0 40px", color: "#e04413", letterSpacing: "-.01em" }}>
        {TOTAL} cases · {REPO_COUNT} repos
      </h1>

      <div className="overview">
        <FamilyDonut counts={FAMILY_COUNTS} total={TOTAL} active={filters.families} onToggle={(f) => setFilters((s) => ({ ...s, families: toggle(s.families, f) }))} />
        <RepoBars counts={REPO_COUNTS} total={TOTAL} active={filters.repos} onToggle={(r) => setFilters((s) => ({ ...s, repos: toggle(s.repos, r) }))} />
      </div>

      <div className="search-bar">
        <input
          placeholder="search id, owner, repo, dependency…"
          value={filters.search}
          onChange={(e) => setFilters((s) => ({ ...s, search: e.target.value }))}
        />
        <div className="filter-groups">
          <ChipGroup
            label="Broken target"
            options={[...targetCounts.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, label: value, count }))}
            selected={filters.targets}
            onToggle={(t) => setFilters((s) => ({ ...s, targets: toggle(s.targets, t) }))}
          />
          <ChipGroup
            label="Update kind"
            options={[...kindCounts.entries()].map(([value, count]) => ({ value, label: value, count }))}
            selected={filters.kinds}
            onToggle={(k) => setFilters((s) => ({ ...s, kinds: toggle(s.kinds, k as UpdateKind) }))}
          />
          <ChipGroup
            label="JDK"
            options={[...jdkCounts.entries()].sort((a, b) => a[0] - b[0]).map(([value, count]) => ({ value, label: String(value), count }))}
            selected={filters.jdks}
            onToggle={(j) => setFilters((s) => ({ ...s, jdks: toggle(s.jdks, j as number) }))}
          />
        </div>
        {hasActiveFilters(filters) && (
          <button type="button" className="clear-filters" onClick={() => setFilters(EMPTY_FILTERS)}>
            clear filters
          </button>
        )}
      </div>

      {hasActiveFilters(filters) && <p className="result-label">{filtered.length} of {TOTAL} cases shown</p>}

      <div>
        {filtered.map((c) => (
          <a key={c.id} className="case-row" href={caseHref(c.repo.owner, c.repo.name, c.pull_request.number, currentParams)}>
            <div>
              <strong>{c.id}</strong> <span className="meta">· {c.pull_request.base_commit_date?.slice(0, 10) ?? "unknown date"}</span>
              <br />
              <span className="sub">{dependencyChangeLabel(c)}</span>
            </div>
            <span className="badge" style={{ background: "#fdeee8", color: "#e04413" }}>
              ✗ {familyBucket(c)}
            </span>
          </a>
        ))}
        {filtered.length === 0 && (
          <p className="empty-state">
            No results{filters.search && ` for "${filters.search}"`} — try clearing a filter.
          </p>
        )}
      </div>
    </section>
  );
}
