import { Suspense, lazy, useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import { Toaster, toast } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { NavRail } from "@/components/NavRail";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { LyricsDrawer } from "@/components/player/LyricsDrawer";
import { PlayerBar } from "@/components/player/PlayerBar";
import { LocaleProvider, useI18n } from "@/contexts/LocaleContext";
import { PlayerProvider, useCurrentTrack } from "@/contexts/PlayerContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import { TranslationProvider } from "@/contexts/TranslationContext";
import { useServerRestarting, useServerStopped, wsClient } from "@/lib/ws";

const DiscoverPage = lazy(() =>
  import("@/pages/DiscoverPage").then((m) => ({ default: m.DiscoverPage })),
);
const DownloadPage = lazy(() =>
  import("@/pages/DownloadPage").then((m) => ({ default: m.DownloadPage })),
);
const LibraryPage = lazy(() =>
  import("@/pages/LibraryPage").then((m) => ({ default: m.LibraryPage })),
);
const QueuePage = lazy(() =>
  import("@/pages/QueuePage").then((m) => ({ default: m.QueuePage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const StatsPage = lazy(() =>
  import("@/pages/StatsPage").then((m) => ({ default: m.StatsPage })),
);
const SystemPage = lazy(() =>
  import("@/pages/SystemPage").then((m) => ({ default: m.SystemPage })),
);
const ToolsPage = lazy(() =>
  import("@/pages/ToolsPage").then((m) => ({ default: m.ToolsPage })),
);

function RoutePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col h-full items-center justify-center p-8 text-center">
      <div className="w-full max-w-md rounded-lg border border-hairline bg-surface p-8 flex flex-col items-center">
        <NoCoverArtwork className="w-32 h-32 rounded-md border border-hairline mb-4" label="404" />
        <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--text)] mb-2">
          {title}
        </h1>
        <p className="text-muted text-sm leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

function PageFallback() {
  const { t } = useI18n();
  return (
    <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
      {t("shell.loadingWorkspace")}
    </div>
  );
}

function AppShell() {
  const [location] = useLocation();
  const { t } = useI18n();
  const { theme } = useTheme();
  const currentTrack = useCurrentTrack();
  const isServerStopped = useServerStopped();
  const isServerRestarting = useServerRestarting();

  useEffect(() => {
    const onRestarted = () => {
      toast.success(t("shell.restartedToast"));
    };
    window.addEventListener("asmr:server-restarted", onRestarted);
    return () => window.removeEventListener("asmr:server-restarted", onRestarted);
  }, [t]);

  return (
    <div className="flex h-screen w-full bg-bg text-text overflow-hidden">
      <NavRail />

      <main className={`flex-1 h-full overflow-y-auto relative pt-11 md:pt-0 ${currentTrack ? "pb-24 sm:pb-20" : ""}`}>
        {isServerRestarting && (
          <div
            role="status"
            className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-[var(--accent)]/40 bg-[var(--surface)] text-xs text-[var(--text)]"
          >
            <span>{t("shell.restartingBanner")}</span>
          </div>
        )}
        {isServerStopped && (
          <div
            role="status"
            className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-[var(--error)]/40 bg-[var(--surface)] text-xs text-[var(--text)]"
          >
            <span>
              {t("shell.stoppedBannerPrefix")}{" "}
              <code className="font-mono px-1 py-0.5 rounded bg-[var(--bg)]/60">launch-web.bat</code>.
            </span>
            <button
              type="button"
              onClick={() => wsClient.reconnectNow()}
              className="px-2.5 py-1 rounded border border-hairline bg-[var(--bg)] text-xs font-medium hover:border-[var(--accent)] transition-colors duration-150 cursor-pointer"
            >
              {t("shell.reconnect")}
            </button>
          </div>
        )}
        <ErrorBoundary>
          <Suspense fallback={<PageFallback />}>
            <div key={location} className="studio-page-enter h-full">
              <Switch>
                <Route path="/discover">
                  <DiscoverPage />
                </Route>
                <Route path="/">
                  <DownloadPage />
                </Route>
                <Route path="/library">
                  <LibraryPage />
                </Route>
                <Route path="/queue">
                  <QueuePage />
                </Route>
                <Route path="/tools">
                  <ToolsPage />
                </Route>
                <Route path="/settings">
                  <SettingsPage />
                </Route>
                <Route path="/stats">
                  <StatsPage />
                </Route>
                <Route path="/system">
                  <SystemPage />
                </Route>

                <Route>
                  <RoutePlaceholder
                    title="404 - Route Not Found"
                    description="The requested workspace route does not exist."
                  />
                </Route>
              </Switch>
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <LyricsDrawer />
      <PlayerBar />
      <Toaster
        position="bottom-right"
        theme={theme}
        richColors
        offset={currentTrack ? { bottom: 96 } : undefined}
      />
    </div>
  );
}

function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <PlayerProvider>
          <TranslationProvider>
            <AppShell />
          </TranslationProvider>
        </PlayerProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}

export default App;
