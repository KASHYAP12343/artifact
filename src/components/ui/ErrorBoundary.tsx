import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = '/bids';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-base flex items-center justify-center p-6 text-text select-none">
          <div className="max-w-md w-full bg-surface border border-loss/30 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-3 text-loss">
              <div className="w-10 h-10 rounded-xl bg-loss/10 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h2 className="font-semibold text-base">Something went wrong</h2>
                <p className="text-xs text-text-dim">An unexpected error occurred during rendering.</p>
              </div>
            </div>

            {this.state.error && (
              <div className="p-3 bg-base rounded-xl border border-border text-xs font-mono text-loss overflow-x-auto max-h-36">
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={this.handleReset}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gold text-surface font-semibold text-sm hover:opacity-90 transition flex items-center justify-center gap-2 shadow-sm"
              >
                <RefreshCw size={14} /> Back to Bids
              </button>
              <button
                onClick={() => { window.location.href = '/dashboard'; }}
                className="py-2.5 px-4 rounded-xl border border-border text-text font-semibold text-sm hover:bg-base transition flex items-center justify-center gap-2"
              >
                <Home size={14} /> Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
