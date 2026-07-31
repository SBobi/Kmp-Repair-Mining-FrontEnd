// One reusable control for every multi-select filter dimension (repo, family, target,
// update kind, JDK) — five near-identical chip rows would otherwise be five copies of
// the same toggle-and-count logic.

interface Option<T> {
  value: T;
  label: string;
  count: number;
}

interface ChipGroupProps<T extends string | number> {
  label: string;
  options: Option<T>[];
  selected: T[];
  onToggle: (value: T) => void;
}

export function ChipGroup<T extends string | number>({ label, options, selected, onToggle }: ChipGroupProps<T>) {
  if (options.length === 0) return null;
  return (
    <details className="chip-dropdown" open={selected.length > 0}>
      <summary>
        {label}
        {selected.length > 0 ? ` (${selected.length})` : ""}
      </summary>
      <div className="chip-row">
        {options.map((opt) => {
          const isSelected = selected.includes(opt.value);
          const disabled = opt.count === 0 && !isSelected;
          return (
            <button
              key={String(opt.value)}
              type="button"
              className={`chip${isSelected ? " on" : ""}`}
              disabled={disabled}
              onClick={() => onToggle(opt.value)}
              aria-pressed={isSelected}
            >
              {opt.label} ({opt.count})
            </button>
          );
        })}
      </div>
    </details>
  );
}
