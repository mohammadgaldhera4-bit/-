import { useState } from 'react';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import type { PickupOrder } from '../types';
import { ORDER_STATUS_META } from '../data/menuCatalog';
import { formatRupees } from '../lib/validation';

interface MyOrdersViewProps {
  orders: PickupOrder[];
  loading: boolean;
  onCancelOrder: (orderId: string) => Promise<void>;
  onGoToMenu: () => void;
}

const PROGRESS_STEPS = ['pending', 'preparing', 'ready', 'completed'] as const;

export function MyOrdersView({ orders, loading, onCancelOrder, onGoToMenu }: MyOrdersViewProps) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  async function handleCancel(orderId: string) {
    setCancellingId(orderId);
    try {
      await onCancelOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  }

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-500 gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#7E1D5B]" />
        <p className="text-sm">તમારા ઓર્ડર લોડ થઈ રહ્યા છે...</p>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="py-20 text-center max-w-md mx-auto">
        <Clock className="w-10 h-10 text-slate-300 mx-auto" />
        <h2 className="mt-4 text-xl font-bold text-slate-900">હજી સુધી કોઈ ઓર્ડર નથી</h2>
        <p className="mt-2 text-sm text-slate-600">
          તમે ઓર્ડર આપશો એટલે તમારો લાઈવ પિકઅપ ટોકન નંબર અહીં દેખાશે.
        </p>
        <button
          type="button"
          onClick={onGoToMenu}
          className="mt-6 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] transition-colors cursor-pointer"
        >
          મેનૂમાંથી ઓર્ડર કરો
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-6 animate-soft-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">મારા ઓર્ડર અને ટોકન</h2>
        <p className="mt-1 text-sm text-slate-600">
          કાઉન્ટર પર તમારો ટોકન નંબર બતાવીને ઓર્ડર પિકઅપ કરો.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {orders.map((order) => {
          const meta = ORDER_STATUS_META[order.status];
          const stepIndex = PROGRESS_STEPS.indexOf(
            order.status as (typeof PROGRESS_STEPS)[number],
          );
          const createdText = order.createdAt
            ? order.createdAt.toDate().toLocaleString('gu-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'હમણાં જ';

          return (
            <article
              key={order.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col"
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">પિકઅપ ટોકન · {createdText}</p>
                  <p className="mt-1 text-3xl font-bold text-slate-900 tracking-tight tabular-nums">
                    {order.tokenNumber}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${meta.colorClass}`}
                >
                  {order.status === 'ready' || order.status === 'completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : order.status === 'cancelled' ? (
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  {meta.label}
                </span>
              </div>

              <p className="mt-3 text-sm text-slate-600">{meta.helper}</p>

              {/* Progress stepper */}
              {order.status !== 'cancelled' && (
                <div className="mt-4 grid grid-cols-4 gap-2 text-xs">
                  {PROGRESS_STEPS.map((st, idx) => {
                    const done = stepIndex >= idx;
                    return (
                      <div key={st} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            done ? 'bg-[#7E1D5B]' : 'bg-slate-200'
                          }`}
                        />
                        <span className={`block truncate ${done ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                          {ORDER_STATUS_META[st].label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-slate-100 space-y-1.5 text-sm">
                <p className="font-medium text-slate-900">{order.itemsSummary}</p>
                {order.flavourPreference && (
                  <p className="text-slate-600 text-xs">
                    ફ્લેવર: {order.flavourPreference}
                  </p>
                )}
                <p className="text-slate-600 text-xs">
                  પિકઅપ સમય: {order.pickupSlot} · નામ: {order.customerName}
                </p>
                {order.notes && (
                  <p className="text-slate-600 text-xs">સૂચના: {order.notes}</p>
                )}
              </div>

              <div className="mt-auto pt-5 flex items-center justify-between gap-4">
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  કુલ {formatRupees(order.totalAmount)}
                </span>
                {order.status === 'pending' && (
                  <button
                    type="button"
                    disabled={cancellingId === order.id}
                    onClick={() => void handleCancel(order.id)}
                    className="min-h-[44px] px-4 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {cancellingId === order.id ? 'રદ થઈ રહ્યું છે...' : 'ઓર્ડર રદ કરો'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
