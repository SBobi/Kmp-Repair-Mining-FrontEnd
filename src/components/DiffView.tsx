import { useState } from "react";
import { parseDiffLines } from "../data";

const COLLAPSE_AFTER = 300;

export function DiffView({ patch }: { patch: string }) {
  const [expanded, setExpanded] = useState(false);
  const lines = parseDiffLines(patch).filter((l) => l.type !== "meta");
  const visible = expanded ? lines : lines.slice(0, COLLAPSE_AFTER);
  const hidden = lines.length - visible.length;

  return (
    <div className="code-block">
      {visible.map((line, i) => (
        <div key={i} className={`line ${line.type}`}>
          {line.type === "add" ? "+" : line.type === "del" ? "-" : " "} {line.text}
        </div>
      ))}
      {hidden > 0 && (
        <button type="button" className="show-more" onClick={() => setExpanded(true)}>
          show {hidden} more lines
        </button>
      )}
    </div>
  );
}
