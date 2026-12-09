import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error) readable = parsed.error;
    } catch {
      // Non-JSON error message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#133E26] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] p-6 shadow-2xl text-center">
            <h2 className="font-display text-2xl font-extrabold mb-2">
              Terjadi Gangguan Koneksi
            </h2>
            <p className="text-sm text-[#47574E] mb-4">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#E59A1A] hover:bg-[#D18810] text-[#17201B] font-display font-bold cursor-pointer"
            >
              Muat Ulang Arena
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
