import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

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
    let friendly = 'એપમાં કોઈ ટેક્નિકલ સમસ્યા આવી છે. કૃપા કરીને પેજ રીફ્રેશ કરો.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('Missing or insufficient permissions')) {
        friendly = 'ડેટાબેઝ પરવાનગીની સમસ્યા આવી છે. કૃપા કરીને પેજ રીફ્રેશ કરીને ફરી પ્રયાસ કરો.';
      } else if (parsed.error?.includes('Quota exceeded')) {
        friendly = 'આજની ડેટાબેઝ મર્યાદા પૂરી થઈ ગઈ છે. આવતીકાલે ફરી પ્રયાસ કરો.';
      }
    } catch {
      // keep default message
    }
    return { hasError: true, message: friendly };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <h1 className="text-xl font-bold text-slate-900">યાદગાર આઈસ ડીશ ગોલા</h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              ફરીથી લોડ કરો
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
