// Fixed vocabulary — the domain only ever produces these four broken-target families
// plus this app's own "mixed" bucket for cases that broke more than one.
const COLOR_BY_FAMILY: Record<string, string> = {
  android: "#1d3b62",
  configuration: "#e04413",
  mixed: "#dab649",
  ios: "#6e8cae",
  shared: "#f2a488",
};

interface FamilyDonutProps {
  counts: Map<string, number>;
  total: number;
  active: string[];
  onToggle: (family: string) => void;
}

export function FamilyDonut({ counts, total, active, onToggle }: FamilyDonutProps) {
  const radius = 72;
  const circumference = 2 * Math.PI * radius;

  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  let offsetAcc = 0;
  const segments = entries.map(([family, count]) => {
    const fraction = count / total;
    const dashLength = fraction * circumference;
    const isActive = active.includes(family);
    const segment = {
      family,
      count,
      pct: Math.round(fraction * 100),
      color: COLOR_BY_FAMILY[family] ?? "#9a968c",
      dash: `${dashLength} ${circumference - dashLength}`,
      offset: -offsetAcc,
      width: isActive ? 34 : 26,
      isActive,
    };
    offsetAcc += dashLength;
    return segment;
  });

  return (
    <div>
      <h3>Broken family</h3>
      <div className="donut-wrap">
        <svg width={200} height={200} viewBox="0 0 200 200" style={{ flex: "none" }}>
          {segments.map((s) => (
            <circle
              key={s.family}
              cx={100}
              cy={100}
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width}
              strokeDasharray={s.dash}
              strokeDashoffset={s.offset}
              transform="rotate(-90 100 100)"
              style={{ cursor: "pointer", transition: "stroke-width .15s" }}
              onClick={() => onToggle(s.family)}
            >
              <title>
                {s.family} — {s.count} ({s.pct}%)
              </title>
            </circle>
          ))}
          <text x={100} y={94} textAnchor="middle" fontFamily="Georgia, serif" fontSize={30} fontWeight={700} fill="#1d3b62">
            {total}
          </text>
          <text x={100} y={116} textAnchor="middle" fontFamily="Darker Grotesque, sans-serif" fontSize={13} fill="#9a968c">
            cases
          </text>
        </svg>
        <div className="donut-legend">
          {segments.map((s) => (
            <button
              key={s.family}
              type="button"
              className={`donut-legend-row${s.isActive ? " active" : ""}`}
              onClick={() => onToggle(s.family)}
              title={`filter by ${s.family}`}
            >
              <span className="donut-swatch" style={{ background: s.color }} />
              <span className="label">{s.family}</span>
              <span className="count">{s.count}</span>
              <span className="pct">{s.pct}%</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
