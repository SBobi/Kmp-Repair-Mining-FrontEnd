import { Fragment } from "react";
import type { Probe } from "../types";

interface Cell {
  glyph: string;
  className: string;
  title: string;
}

function cellFor(probe: Probe | undefined): Cell {
  if (!probe) return { glyph: "–", className: "na", title: "not probed for this target" };
  if (probe.status === "green") return { glyph: "✓", className: "ok", title: "green build" };
  if (probe.status === "environment_unavailable") {
    return {
      glyph: "⊘",
      className: "envu",
      title: "not testable here — the campaign machine was missing an SDK or simulator. Not evidence the repo is broken.",
    };
  }
  // red
  return probe.has_parseable_error
    ? { glyph: "✗", className: "bad", title: "red build with a parseable compiler diagnostic" }
    : { glyph: "✗", className: "bad weak", title: "red build with no parseable diagnostic (timeout/OOM) — not counted as evidence" };
}

export function ProbeMatrix({ probes }: { probes: Probe[] }) {
  const targets = [...new Set(probes.map((p) => p.target))];
  const rows = targets.map((target) => ({
    target,
    base: cellFor(probes.find((p) => p.target === target && p.stage === "base")),
    updated: cellFor(probes.find((p) => p.target === target && p.stage === "updated")),
  }));

  return (
    <div>
      <h3>Probe matrix — target × stage</h3>
      <div className="matrix">
        <div className="cell hd" />
        <div className="cell hd">base</div>
        <div className="cell hd">updated</div>
        {rows.map((row) => (
          <Fragment key={row.target}>
            <div className="cell rh">{row.target}</div>
            <div className={`cell ${row.base.className}`} title={row.base.title} aria-label={`${row.target} base: ${row.base.title}`}>
              {row.base.glyph}
            </div>
            <div className={`cell ${row.updated.className}`} title={row.updated.title} aria-label={`${row.target} updated: ${row.updated.title}`}>
              {row.updated.glyph}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
