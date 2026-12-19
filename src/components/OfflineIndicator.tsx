import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-5 left-4 z-40 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-semibold flex items-center gap-2 shadow-md"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>ઇન્ટરનેટ બંધ છે — કનેક્શન આવ્યા પછી ઓર્ડર અપડેટ થશે.</span>
    </div>
  );
}
