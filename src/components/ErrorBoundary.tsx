import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error) {
    console.error('WearWhere ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-background text-on-surface flex items-center justify-center p-6">
          <div className="w-full max-w-[400px] bg-surface-container-lowest rounded-3xl p-6 shadow-lg flex flex-col gap-3 text-center">
            <span className="material-symbols-outlined text-[36px] text-error mx-auto">
              error_outline
            </span>
            <h1 className="font-headline-sm text-headline-sm text-on-surface">
              Algo salió mal al sincronizar
            </h1>
            <p className="font-body-sm text-body-sm text-on-surface-variant break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg cursor-pointer mt-2"
            >
              Reintentar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
