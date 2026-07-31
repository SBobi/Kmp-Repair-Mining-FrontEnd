const PALETTE = ["#1d3b62", "#e04413", "#dab649"];

interface RepoBarsProps {
  counts: Map<string, number>;
  total: number;
  active: string[];
  onToggle: (repo: string) => void;
}

export function RepoBars({ counts, total, active, onToggle }: RepoBarsProps) {
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = entries.length ? entries[0][1] : 1;

  return (
    <div>
      <h3>By repository</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 340, overflowY: "auto" }}>
        {entries.map(([repo, count], i) => (
          <button key={repo} type="button" className={`bar-item${active.includes(repo) ? " on" : ""}`} onClick={() => onToggle(repo)}>
            <div className="bar-lbl">
              <span>{repo}</span>
              <span className="count">
                {count} · {Math.round((count / total) * 100)}%
              </span>
            </div>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{
                  width: `${Math.round((count / max) * 100)}%`,
                  background: active.includes(repo) ? "#dab649" : PALETTE[i % PALETTE.length],
                }}
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
