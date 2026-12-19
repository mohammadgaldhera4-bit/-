import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  label?: string;
}

export function PWAInstallButton({
  className = '',
  label = 'ફોનમાં એપ ડાઉનલોડ કરો',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${className}`}
      >
        <Download className="w-4 h-4 text-[#7E1D5B] shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="એપ ઇન્સ્ટોલ માર્ગદર્શન"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-6 space-y-4 animate-soft-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-slate-900">
                ફોનમાં એપ કેવી રીતે ડાઉનલોડ કરવી
              </h3>
              <button
                type="button"
                aria-label="બંધ કરો"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>એપની પબ્લિશ લિંક <strong>Safari</strong> બ્રાઉઝરમાં ખોલો.</li>
                <li>નીચે આપેલા <strong>Share</strong> બટન પર ટૅપ કરો.</li>
                <li><strong>Add to Home Screen</strong> પસંદ કરી <strong>Add</strong> દબાવો.</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>એપની પબ્લિશ લિંક સીધી <strong>Google Chrome</strong> માં ખોલો.</li>
                <li>ઉપર જમણી બાજુ <strong>ત્રણ ટપકાં (⋮)</strong> પર ટૅપ કરો.</li>
                <li><strong>Add to Home screen / Install app</strong> પસંદ કરો.</li>
              </ol>
            )}

            <p className="text-xs text-slate-500">
              આનાથી Play Store વગર જ તમારા ફોનની હોમ સ્ક્રીન પર યાદગાર આઈસ ડીશ ગોલાનો આઈકન આવી જશે.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] cursor-pointer"
            >
              સમજાયું
            </button>
          </div>
        </div>
      )}
    </>
  );
}
