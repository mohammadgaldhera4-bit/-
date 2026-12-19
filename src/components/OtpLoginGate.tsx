import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Loader2, PhoneCall, ShieldCheck, UserCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { HERO_IMAGE_URL, SHOP_NAME_GU } from '../data/menuCatalog';
import { SmartImage } from './SmartImage';
import { PWAInstallButton } from './PWAInstallButton';

interface OtpLoginGateProps {
  onLoginSuccess: (displayName: string) => void;
}

export function OtpLoginGate({ onLoginSuccess }: OtpLoginGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGoogleSignIn() {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      onLoginSuccess(result.user.displayName || '');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError('લોગિન વિન્ડો બંધ થઈ ગઈ. કૃપા કરીને ફરીથી પ્રયાસ કરો.');
      } else if (code === 'auth/popup-blocked') {
        setError('બ્રાઉઝરે લોગિન પોપઅપ બ્લોક કર્યું છે. પોપઅપ મંજૂર કરીને ફરી પ્રયાસ કરો.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `Firebase Console → Authorized domains માં "${window.location.hostname}" ઉમેરો.`,
        );
      } else {
        setError('લોગિન પૂર્ણ થયું નથી. કૃપા કરીને ફરીથી પ્રયાસ કરો.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial showcase */}
      <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-screen overflow-hidden bg-slate-900">
        <SmartImage
          src={HERO_IMAGE_URL}
          alt={SHOP_NAME_GU}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />

        <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-10 lg:p-14 text-white">
          <div className="flex items-center justify-between gap-4">
            <span className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap">
              {SHOP_NAME_GU}
            </span>
          </div>

          <div className="max-w-xl mt-14 lg:mt-0">
            <p className="text-xs sm:text-sm text-white/80 font-medium">
              સેલ્ફ-પિકઅપ · ભીડ વગર ઝડપી ઓર્ડર · વેરિફાઈડ ગ્રાહક સુરક્ષા
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.2] text-balance">
              લાઈનમાં ઉભા રહ્યા વગર તમારો મનપસંદ ગોલા અને લસ્સી ઓર્ડર કરો
            </h1>
            <p className="mt-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
              વેરિફાઈડ Google એકાઉન્ટ અને મોબાઈલ નંબરથી તરત લોગિન કરો, ઓર્ડર આપો અને ટોકન બતાવીને સીધું પિકઅપ કરો.
            </p>

            <div className="mt-8 pt-6 border-t border-white/20 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/90">
              <div className="tabular-nums">
                <span className="block text-white/65 text-xs">સ્ટિક ગોલા</span>
                <span className="font-semibold">₹30 થી શરૂ</span>
              </div>
              <div className="tabular-nums">
                <span className="block text-white/65 text-xs">ડીશ ગોલા</span>
                <span className="font-semibold">₹50 – ₹120</span>
              </div>
              <div className="tabular-nums">
                <span className="block text-white/65 text-xs">ઠંડી લસ્સી</span>
                <span className="font-semibold">₹40 – ₹100</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right verified Google sign-in gate */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 bg-white">
        <div className="w-full max-w-md mx-auto animate-soft-in">
          <div className="flex items-center gap-2 text-xs font-medium text-[#7E1D5B]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>સુરક્ષિત વેરિફાઈડ લોગિન</span>
          </div>

          <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
            ઓર્ડર કરવા માટે લોગિન કરો
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            ફેક ઓર્ડર રોકવા માટે માત્ર વેરિફાઈડ Google એકાઉન્ટથી જ મેનૂ ખુલે છે અને ઓર્ડર નોંધાય છે.
          </p>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="mt-8 w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#7E1D5B] text-white text-base font-semibold hover:bg-[#631547] active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>લોગિન થઈ રહ્યું છે...</span>
              </>
            ) : (
              <>
                <span className="w-6 h-6 rounded-full bg-white text-[#7E1D5B] font-bold text-sm flex items-center justify-center shrink-0">
                  G
                </span>
                <span>Google એકાઉન્ટથી લોગિન કરો</span>
              </>
            )}
          </button>

          <div className="mt-3">
            <PWAInstallButton className="w-full" />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm"
            >
              {error}
            </div>
          )}

          {/* Anti-fake-order trust notes */}
          <div className="mt-10 pt-6 border-t border-slate-200 space-y-4">
            <p className="text-xs font-semibold text-slate-900">
              ફેક ઓર્ડર સામે સુરક્ષા વ્યવસ્થા
            </p>
            <div className="space-y-3 text-xs sm:text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <UserCheck className="w-4 h-4 text-[#7E1D5B] shrink-0 mt-0.5" />
                <span>દરેક ઓર્ડર વેરિફાઈડ Google એકાઉન્ટ સાથે જોડાયેલો હોય છે.</span>
              </div>
              <div className="flex items-start gap-3">
                <PhoneCall className="w-4 h-4 text-[#7E1D5B] shrink-0 mt-0.5" />
                <span>ઓર્ડર વખતે સાચો ૧૦ અંકનો મોબાઈલ નંબર ફરજિયાત છે.</span>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#7E1D5B] shrink-0 mt-0.5" />
                <span>એક સમયે મહત્તમ ૨ જ પેન્ડિંગ ઓર્ડર આપી શકાય છે; દુકાનદાર ફેક નંબરને તરત બ્લોક કરી શકે છે.</span>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-slate-500">
            દુકાનદાર પણ આ જ બટનથી પોતાના Google એકાઉન્ટ વડે ડેશબોર્ડ ખોલી શકે છે.
          </p>
        </div>
      </div>
    </div>
  );
}
