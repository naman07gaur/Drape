import { cn } from "@/lib/cn";

type Option = { id: string; label: string; hex?: string };

/**
 * Multi- or single-select chips backed by real checkbox/radio inputs, so they
 * work without JavaScript and with keyboard and screen readers.
 */
export function ChoiceChips({
  name,
  legend,
  options,
  defaultValue = [],
  type = "checkbox",
  optional,
  hint,
  error,
}: {
  name: string;
  legend: string;
  options: readonly Option[];
  defaultValue?: readonly string[];
  type?: "checkbox" | "radio";
  optional?: boolean;
  hint?: string;
  error?: string[];
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-ink mb-2 flex items-baseline gap-2 text-sm font-medium">
        {legend}
        {optional && <span className="text-muted text-xs font-normal">Optional</span>}
      </legend>
      {hint && <p className="text-muted -mt-1 text-xs">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.id} className="relative cursor-pointer">
            <input
              type={type}
              name={name}
              value={o.id}
              defaultChecked={defaultValue.includes(o.id)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "border-line-strong bg-card text-ink-2 inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors",
                "peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper",
                "peer-focus-visible:outline-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                "hover:border-ink",
              )}
            >
              {o.hex && (
                <span
                  aria-hidden
                  className="h-3.5 w-3.5 rounded-full border border-black/15"
                  style={{ background: o.hex }}
                />
              )}
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error?.length ? (
        <p className="text-danger text-xs" role="alert">
          {error.join(" ")}
        </p>
      ) : null}
    </fieldset>
  );
}
