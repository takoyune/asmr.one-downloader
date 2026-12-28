import { Component, type ErrorInfo, type ReactNode } from "react";
import { ArrowsClockwise, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "An unexpected rendering error occurred.",
    };
  }

  componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Error details are captured in boundary state for recovery UI
  }

  private handleReload = () => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex flex-col h-full items-center justify-center p-8 text-center">
        <div className="w-full max-w-md rounded-lg border border-hairline bg-surface p-8 flex flex-col items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-full border border-hairline bg-bg text-[var(--error)]">
            <WarningCircle className="size-6" weight="duotone" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-semibold tracking-tight text-[var(--text)]">
              Workspace Error
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              {this.state.errorMessage}
            </p>
          </div>
          <Button
            type="button"
            variant="default"
            onClick={this.handleReload}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            <ArrowsClockwise className="size-4" aria-hidden="true" />
            Reload
          </Button>
        </div>
      </div>
    );
  }
}
