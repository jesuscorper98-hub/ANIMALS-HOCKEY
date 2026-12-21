import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#090E1F] text-white p-6">
          <div className="max-w-md w-full bg-[#131A35] border-2 border-rose-500/80 rounded-sm p-5 text-center space-y-3 shadow-2xl">
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
            <h1 className="font-pixel text-sm text-white">ERROR INESPERADO</h1>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {this.state.errorMessage.length > 220
                ? 'Se ha producido un fallo de conexión o permisos. Recarga para continuar.'
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 font-pixel text-xs bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>RECARGAR JUEGO</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
