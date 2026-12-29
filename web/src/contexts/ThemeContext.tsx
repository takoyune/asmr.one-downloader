import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

export type ThemeMode = "dark" | "light";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: (event?: ReactMouseEvent<HTMLElement>) => void;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

const STORAGE_KEY = "asmr_theme";

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function readInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return "dark";
}

function applyThemeToDocument(next: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", next === "dark");
  root.style.colorScheme = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage persistence errors
    }
  }
}

function resolveOriginPoint(event?: ReactMouseEvent<HTMLElement>): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  if (event && (event.clientX !== 0 || event.clientY !== 0)) {
    return { x: event.clientX, y: event.clientY };
  }
  if (event?.currentTarget && typeof event.currentTarget.getBoundingClientRect === "function") {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);
  const morphTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (morphTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(morphTimerRef.current);
      }
    };
  }, []);

  const applyThemeTransition = useCallback(
    (next: ThemeMode, event?: ReactMouseEvent<HTMLElement>) => {
      if (typeof document === "undefined" || typeof window === "undefined") {
        setThemeState(next);
        return;
      }

      const root = document.documentElement;
      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      const vtDoc = document as DocumentWithViewTransition;

      if (!reducedMotion && typeof vtDoc.startViewTransition === "function") {
        const { x, y } = resolveOriginPoint(event);
        const endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        );

        root.classList.add("theme-snap");
        try {
          const transition = vtDoc.startViewTransition(() => {
            flushSync(() => {
              applyThemeToDocument(next);
              setThemeState(next);
            });
          });

          transition.ready
            .then(() => {
              root.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                  ],
                  opacity: [0.65, 1],
                },
                {
                  duration: 460,
                  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                  pseudoElement: "::view-transition-new(root)",
                  fill: "both",
                },
              );
            })
            .catch(() => {
              // Ignore aborted transitions when rapidly re-toggled
            });

          transition.finished
            .catch(() => {
              // Ignore aborted transitions when rapidly re-toggled
            })
            .finally(() => {
              root.classList.remove("theme-snap");
            });
          return;
        } catch {
          root.classList.remove("theme-snap");
        }
      }

      if (!reducedMotion) {
        if (morphTimerRef.current !== null) {
          window.clearTimeout(morphTimerRef.current);
        }
        root.classList.add("theme-morph");
        morphTimerRef.current = window.setTimeout(() => {
          root.classList.remove("theme-morph");
          morphTimerRef.current = null;
        }, 420);
      }

      applyThemeToDocument(next);
      setThemeState(next);
    },
    [],
  );

  const setTheme = useCallback(
    (next: ThemeMode) => {
      if (next === theme) return;
      applyThemeTransition(next);
    },
    [theme, applyThemeTransition],
  );

  const toggleTheme = useCallback(
    (event?: ReactMouseEvent<HTMLElement>) => {
      const next: ThemeMode = theme === "dark" ? "light" : "dark";
      applyThemeTransition(next, event);
    },
    [theme, applyThemeTransition],
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
