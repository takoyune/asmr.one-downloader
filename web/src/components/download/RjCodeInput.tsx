import React, { useState } from "react";
import { ArrowRight, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface RjCodeInputProps {
  onFetch: (rjCode: string) => void;
  isLoading: boolean;
}

const DIRECT_CODE_REGEX = /^((?:RJ|VJ|BJ)?\d{6,})$/i;
const URL_CODE_REGEX = /(?:^|\/work\/|product_id\/)((?:RJ|VJ|BJ)?\d{6,})(?=[./?#\s]|$)/i;

export function extractWorkCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const direct = DIRECT_CODE_REGEX.exec(trimmed);
  if (direct) {
    const code = direct[1].toUpperCase();
    return /^\d+$/.test(code) ? `RJ${code}` : code;
  }

  const fromUrl = URL_CODE_REGEX.exec(trimmed);
  if (fromUrl) {
    const code = fromUrl[1].toUpperCase();
    return /^\d+$/.test(code) ? `RJ${code}` : code;
  }

  return null;
}

export function RjCodeInput({ onFetch, isLoading }: RjCodeInputProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const validateAndSubmit = (rawOverride?: string) => {
    const candidate = rawOverride ?? value;
    if (!candidate.trim()) return;

    const extracted = extractWorkCode(candidate);
    if (!extracted) {
      setError("Enter an RJ/VJ/BJ code (6+ digits) or an asmr.one / dlsite.com work URL.");
      if (!shouldReduceMotion) {
        setShake(true);
        window.setTimeout(() => setShake(false), 400);
      }
      return;
    }

    setError(null);
    if (extracted !== value.trim().toUpperCase()) {
      setValue(extracted);
    }
    onFetch(extracted);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    const extracted = extractWorkCode(pasted);
    if (extracted && pasted.trim().toUpperCase() !== extracted) {
      e.preventDefault();
      setValue(extracted);
      setError(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      validateAndSubmit();
    }
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      <div className={`relative flex items-center ${shake ? "animate-shake-horizontal" : ""}`}>
        <MagnifyingGlass
          className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none"
          size={18}
        />
        <Input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="RJ01234567, VJ012345, BJ012345, or asmr.one / dlsite.com URL"
          aria-label="Work code or asmr.one / dlsite.com URL"
          className="pl-10 pr-32 h-11 text-sm font-mono tabular-nums bg-[var(--bg)] border-[var(--border)] focus-visible:ring-[var(--accent)]"
          disabled={isLoading}
        />
        {value && !isLoading && (
          <button
            type="button"
            onClick={() => {
              setValue("");
              setError(null);
            }}
            aria-label="Clear input"
            className="absolute right-24 p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        )}
        <Button
          type="button"
          onClick={() => validateAndSubmit()}
          disabled={isLoading || !value.trim()}
          className="absolute right-1.5 h-8 px-3.5 bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-[var(--bg)] font-medium cursor-pointer"
        >
          {isLoading ? "Fetching..." : "Fetch"}
          <ArrowRight size={14} className="ml-1.5" />
        </Button>
      </div>
      {error && (
        <span className="text-[var(--error)] text-xs font-medium pl-1">{error}</span>
      )}
    </div>
  );
}
