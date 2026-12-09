import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ExpiryMate ErrorBoundary caught:', error, info.componentStack);
  }

  private formatReadableMessage(raw: string): string {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'We could not verify access to your workspace data. Please refresh or sign in again.';
        }
        return parsed.error;
      }
    } catch {
      // Not JSON
    }
    return raw;
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#E3E8E5] rounded-2xl p-6">
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-[#181D1A] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#4B5650] leading-relaxed mb-5">
              {this.formatReadableMessage(this.state.errorMessage)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload ExpiryMate
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
