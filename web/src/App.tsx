import { Suspense, lazy } from "react";
import { Route, Switch } from "wouter";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { NavRail } from "@/components/NavRail";
import { NoCoverArtwork } from "@/components/brand/NoCoverArtwork";
import { LyricsDrawer } from "@/components/player/LyricsDrawer";
import { PlayerBar } from "@/components/player/PlayerBar";
import { PlayerProvider, useCurrentTrack } from "@/contexts/PlayerContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import { TranslationProvider } from "@/contexts/TranslationContext";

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
  return (
    <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
      Loading workspace...
    </div>
  );
}

function AppShell() {
  const { theme } = useTheme();
  const currentTrack = useCurrentTrack();

  return (
    <div className="flex h-screen w-full bg-bg text-text overflow-hidden">
      <NavRail />

      <main className={`flex-1 h-full overflow-y-auto relative pt-11 md:pt-0 ${currentTrack ? "pb-24" : ""}`}>
        <ErrorBoundary>
          <Suspense fallback={<PageFallback />}>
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
    <ThemeProvider>
      <PlayerProvider>
        <TranslationProvider>
          <AppShell />
        </TranslationProvider>
      </PlayerProvider>
    </ThemeProvider>
  );
}

export default App;
