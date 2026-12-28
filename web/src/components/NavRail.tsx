import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Books,
  ChartBar,
  Compass,
  DownloadSimple,
  GlobeSimple,
  List,
  Moon,
  Queue,
  Sliders,
  Sun,
  TerminalWindow,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { StudioBrandMark } from "@/components/brand/StudioBrandMark";
import { useTheme } from "@/contexts/ThemeContext";
import { api } from "@/lib/api";
import { useWsConnection, wsClient } from "@/lib/ws";

const NAV_ITEMS = [
  { id: "discover", label: "Discover", path: "/discover", icon: Compass },
  { id: "download", label: "Download", path: "/", icon: DownloadSimple },
  { id: "library", label: "Library", path: "/library", icon: Books },
  { id: "queue", label: "Queue", path: "/queue", icon: Queue },
  { id: "tools", label: "Tools & Audio", path: "/tools", icon: Wrench },
  { id: "settings", label: "Settings", path: "/settings", icon: Sliders },
  { id: "stats", label: "Statistics", path: "/stats", icon: ChartBar },
  { id: "system", label: "System", path: "/system", icon: TerminalWindow },
] as const;

interface NavItemProps {
  id: string;
  path: string;
  label: string;
  icon: typeof Compass;
  onSelect?: () => void;
}

function NavItem({ path, label, icon: Icon, onSelect }: NavItemProps) {
  const [location] = useLocation();
  const isActive =
    location === path || (path !== "/" && location.startsWith(`${path}/`));

  return (
    <Link
      href={path}
      onClick={onSelect}
      className={`group relative flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        isActive
          ? "bg-[var(--bg)] text-[var(--text)] border border-hairline"
          : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]/60 border border-transparent"
      }`}
    >
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[var(--accent)]"
        />
      )}
      <Icon
        size={17}
        weight={isActive ? "fill" : "regular"}
        className={
          isActive
            ? "text-[var(--accent)] shrink-0"
            : "text-[var(--text-muted)] group-hover:text-[var(--text)] shrink-0"
        }
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function formatMirrorHost(rawMirror: string): string {
  try {
    return new URL(rawMirror).hostname;
  } catch {
    return rawMirror.replace(/^https?:\/\//, "").split("/")[0] || "api.asmr.one";
  }
}

export function NavRail() {
  const isWsConnected = useWsConnection();
  const { theme, toggleTheme } = useTheme();
  const [mirrorHost, setMirrorHost] = useState<string>("api.asmr.one");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const refreshSettings = () => {
      api
        .getSettings()
        .then((settings) => {
          if (active && settings?.mirror) {
            setMirrorHost(formatMirrorHost(settings.mirror));
          }
        })
        .catch(() => {
          // Keep default mirror display when API is unreachable during startup
        });
    };

    refreshSettings();
    const unsubscribe = wsClient.subscribe((event) => {
      if (event.type === "settings_updated") {
        if (event.mirror) {
          setMirrorHost(formatMirrorHost(event.mirror));
        } else {
          refreshSettings();
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const railContent = (onSelectItem?: () => void) => (
    <>
      <div className="px-4 py-4 border-b border-hairline flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <StudioBrandMark size={34} className="shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold tracking-tight text-[var(--text)] truncate">
              ASMR.ONE
            </div>
            <div className="font-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-muted)]">
              AUDIO STUDIO
            </div>
          </div>
        </div>
        {onSelectItem ? (
          <button
            type="button"
            onClick={onSelectItem}
            aria-label="Close navigation menu"
            className="md:hidden w-8 h-8 rounded border border-hairline bg-[var(--bg)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 p-3 flex-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavItem
            key={item.id}
            id={item.id}
            path={item.path}
            label={item.label}
            icon={item.icon}
            onSelect={onSelectItem}
          />
        ))}
      </div>

      <div className="p-3 border-t border-hairline bg-[var(--bg)]/50 space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded border border-hairline bg-[var(--surface)]">
          <div className="flex items-center gap-2 min-w-0">
            <GlobeSimple size={14} className="text-[var(--accent)] shrink-0" />
            <span
              className="font-mono text-[11px] text-[var(--text-muted)] truncate"
              title={mirrorHost}
            >
              {mirrorHost}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5 shrink-0"
            title={isWsConnected ? "WebSocket connected" : "WebSocket disconnected"}
          >
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                isWsConnected ? "bg-[var(--accent-cool)]" : "bg-[var(--error)]"
              }`}
            />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {isWsConnected ? "LIVE" : "OFF"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded border border-hairline bg-[var(--surface)] text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? (
              <Moon size={14} className="text-[var(--accent)]" weight="fill" />
            ) : (
              <Sun size={14} className="text-[var(--accent)]" weight="fill" />
            )}
            <span>{theme === "dark" ? "Dark Slate" : "Warm Paper"}</span>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {theme === "dark" ? "LIGHT" : "DARK"}
          </span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Menu Trigger Button */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation menu"
        className="md:hidden fixed top-3 left-3 z-40 w-9 h-9 rounded-md border border-hairline bg-[var(--surface)]/95 backdrop-blur flex items-center justify-center text-[var(--text)] shadow-md cursor-pointer"
      >
        <List size={18} />
      </button>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[1px]"
          onClick={() => setMobileOpen(false)}
        >
          <nav
            aria-label="Mobile Primary Navigation"
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col w-64 h-full border-r border-hairline bg-surface shrink-0 select-none shadow-2xl"
          >
            {railContent(() => setMobileOpen(false))}
          </nav>
        </div>
      )}

      {/* Desktop Fixed Rail */}
      <nav
        aria-label="Primary Navigation"
        className="hidden md:flex flex-col w-60 h-screen border-r border-hairline bg-surface shrink-0 z-10 select-none"
      >
        {railContent()}
      </nav>
    </>
  );
}
