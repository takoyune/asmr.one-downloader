import { useState } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface AppSelectOption {
  value: string;
  label: string;
}

interface AppSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: ReadonlyArray<AppSelectOption>;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  contentClassName?: string;
  align?: "start" | "center" | "end";
}

export function AppSelect({
  value,
  onValueChange,
  options,
  ariaLabel,
  placeholder = "Select...",
  disabled = false,
  className = "",
  triggerClassName = "",
  contentClassName = "",
  align = "start",
}: AppSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        aria-label={ariaLabel}
        className={`inline-flex items-center justify-between gap-2 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-xs font-medium text-[var(--text)] transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer outline-none hover:border-[var(--accent)]/60 focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed ${
          open ? "border-[var(--accent)] ring-1 ring-[var(--accent)]/40" : ""
        } ${triggerClassName} ${className}`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <CaretDown
          size={12}
          weight="bold"
          className={`shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--accent)]" : ""
          }`}
        />
      </PopoverTrigger>
      <PopoverContent
        align={align}
        sideOffset={6}
        className={`studio-popover-enter w-auto min-w-[160px] max-h-64 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 shadow-xl z-[200] ${contentClassName}`}
      >
        <div role="listbox" aria-label={ariaLabel} className="flex flex-col gap-0.5">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onValueChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[var(--accent)]/15 text-[var(--accent)] font-medium"
                    : "text-[var(--text)] hover:bg-[var(--bg)]"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check size={13} weight="bold" className="shrink-0" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
