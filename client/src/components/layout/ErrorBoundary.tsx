import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Global React error boundary so unexpected render failures show a calm
 * recovery screen instead of a blank page.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[VolunteerHub] Uncaught UI error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({hasError: false});
    window.location.assign('/');
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] px-4 py-12 text-white">
        <div className="w-full max-w-md rounded-3xl bg-white text-[#0B1D4D] p-8 shadow-[0_24px_56px_-12px_rgba(7,18,46,0.6)] border border-white/80 text-center flex flex-col items-center gap-4">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FEE2E2] text-[#B91C1C]">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </span>
          <h1 className="font-display text-3xl uppercase tracking-tight text-[#07122E]">
            Something went wrong
          </h1>
          <p className="font-body text-sm text-[#475569] leading-relaxed">
            An unexpected error interrupted this page. Try reloading, or head back to the start page.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1D4D] text-white px-5 py-2.5 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload page</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-[#C9D6EA] bg-[#EAF4FF]/60 text-[#07122E] px-5 py-2.5 font-label text-sm font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
