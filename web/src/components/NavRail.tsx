import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowsClockwise,
  Books,
  ChartBar,
  Compass,
  DownloadSimple,
  GlobeSimple,
  List,
  Moon,
  Power,
  Queue,
  Sliders,
  Sun,
  TerminalWindow,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { StudioBrandMark } from "@/components/brand/StudioBrandMark";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { useI18n } from "@/contexts/LocaleContext";
import { useTheme } from "@/contexts/ThemeContext";
import { api } from "@/lib/api";
import { SUPPORTED_LOCALES } from "@/lib/i18n";
import { useServerRestarting, useServerStopped, useWsConnection, wsClient } from "@/lib/ws";

const NAV_ITEMS = [
  { id: "discover", labelKey: "nav.discover", path: "/discover", icon: Compass },
  { id: "download", labelKey: "nav.download", path: "/", icon: DownloadSimple },
  { id: "library", labelKey: "nav.library", path: "/library", icon: Books },
  { id: "queue", labelKey: "nav.queue", path: "/queue", icon: Queue },
  { id: "tools", labelKey: "nav.tools", path: "/tools", icon: Wrench },
  { id: "settings", labelKey: "nav.settings", path: "/settings", icon: Sliders },
  { id: "stats", labelKey: "nav.stats", path: "/stats", icon: ChartBar },
  { id: "system", labelKey: "nav.system", path: "/system", icon: TerminalWindow },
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
      className={`group relative flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98] ${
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
  const isServerStopped = useServerStopped();
  const isServerRestarting = useServerRestarting();
  const { locale, setLocale, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [mirrorHost, setMirrorHost] = useState<string>("api.asmr.one");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"restart" | "stop" | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const [isRestartingReq, setIsRestartingReq] = useState(false);

  const handleConfirmShutdown = async () => {
    setIsStopping(true);
    try {
      await api.shutdownServer();
      wsClient.markShuttingDown();
      toast.success("Server is shutting down. You can close this tab.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to stop server.");
    } finally {
      setIsStopping(false);
    }
  };

  const handleConfirmRestart = async () => {
    setIsRestartingReq(true);
    try {
      await api.restartServer();
      wsClient.markRestarting();
      toast.info("Restarting local server...");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restart server.");
    } finally {
      setIsRestartingReq(false);
    }
  };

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
      <div className="px-4 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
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
            label={t(item.labelKey)}
            icon={item.icon}
            onSelect={onSelectItem}
          />
        ))}
      </div>

      <div className="p-3 border-t border-[var(--border)] bg-[var(--bg)]/50 space-y-2.5">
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
                isServerRestarting
                  ? "bg-[var(--accent)]"
                  : isServerStopped
                    ? "bg-[var(--error)]"
                    : isWsConnected
                      ? "bg-[var(--accent-cool)]"
                      : "bg-[var(--error)]"
              }`}
            />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {isServerRestarting
                ? t("nav.statusRestart")
                : isServerStopped
                  ? t("nav.statusStopped")
                  : isWsConnected
                    ? t("nav.live")
                    : t("nav.off")}
            </span>
          </div>
        </div>

        {/* UI Language Switcher (EN / 日本語 / 简体中文 / 繁體中文) */}
        <div
          role="group"
          aria-label={t("nav.language")}
          className="flex items-center gap-1 p-1 rounded border border-hairline bg-[var(--surface)]"
        >
          {SUPPORTED_LOCALES.map((loc) => {
            const active = locale === loc.code;
            return (
              <button
                key={loc.code}
                type="button"
                onClick={() => setLocale(loc.code)}
                title={loc.nativeLabel}
                aria-pressed={active}
                className={`flex-1 min-w-0 px-1 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-[var(--bg)] font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]"
                }`}
              >
                {loc.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          className="group w-full flex items-center justify-between px-2.5 py-1.5 rounded border border-hairline bg-[var(--surface)] text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? (
              <Moon
                size={14}
                className="text-[var(--accent)] transition-transform duration-300 ease-out group-hover:-rotate-12"
                weight="fill"
              />
            ) : (
              <Sun
                size={14}
                className="text-[var(--accent)] transition-transform duration-300 ease-out group-hover:rotate-45"
                weight="fill"
              />
            )}
            <span>{theme === "dark" ? t("nav.themeDark") : t("nav.themeLight")}</span>
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {theme === "dark" ? "LIGHT" : "DARK"}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={isServerStopped || isServerRestarting || isRestartingReq || isStopping}
            onClick={() => setConfirmAction("restart")}
            title={t("shell.confirmRestartBtn")}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded border border-hairline bg-[var(--surface)] text-xs font-medium text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ArrowsClockwise
              size={13}
              className={isServerRestarting || isRestartingReq ? "animate-spin motion-reduce:animate-none" : ""}
            />
            <span>{isServerRestarting ? t("nav.wait") : t("nav.restart")}</span>
          </button>

          <button
            type="button"
            disabled={isServerStopped || isServerRestarting || isStopping || isRestartingReq}
            onClick={() => setConfirmAction("stop")}
            title={t("shell.confirmStopBtn")}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded border border-[var(--error)]/40 bg-[var(--error)]/10 text-xs font-medium text-[var(--error)] hover:bg-[var(--error)]/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Power size={13} weight="bold" />
            <span>
              {isServerStopped
                ? t("nav.stopped")
                : isStopping
                  ? t("nav.wait")
                  : t("nav.stop")}
            </span>
          </button>
        </div>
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
            className="flex flex-col w-64 h-full border-r border-[var(--border)] bg-surface shrink-0 select-none shadow-2xl"
          >
            {railContent(() => setMobileOpen(false))}
          </nav>
        </div>
      )}

      {/* Desktop Fixed Rail */}
      <nav
        aria-label="Primary Navigation"
        className="hidden md:flex flex-col w-60 h-screen border-r border-[var(--border)] bg-surface shrink-0 z-10 select-none"
      >
        {railContent()}
      </nav>

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={confirmAction === "restart" ? t("shell.confirmRestartTitle") : t("shell.confirmStopTitle")}
        description={
          confirmAction === "restart"
            ? t("shell.confirmRestartDesc")
            : t("shell.confirmStopDesc")
        }
        onConfirm={() =>
          void (confirmAction === "restart" ? handleConfirmRestart() : handleConfirmShutdown())
        }
        confirmText={confirmAction === "restart" ? t("shell.confirmRestartBtn") : t("shell.confirmStopBtn")}
        destructive={confirmAction === "stop"}
      />
    </>
  );
}
