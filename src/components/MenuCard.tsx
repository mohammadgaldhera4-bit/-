import { Minus, Plus } from 'lucide-react';
import type { MenuItemRecord } from '../types';
import { formatRupees } from '../lib/validation';
import { CATEGORY_LABELS } from '../data/menuCatalog';
import { SmartImage } from './SmartImage';

interface MenuCardProps {
  item: MenuItemRecord;
  quantity: number;
  disabled?: boolean;
  onAdd: (item: MenuItemRecord) => void;
  onDecrement: (itemId: string) => void;
}

export function MenuCard({ item, quantity, disabled = false, onAdd, onDecrement }: MenuCardProps) {
  const unavailable = !item.available || disabled;

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <SmartImage
          src={item.imageUrl}
          alt={item.nameGu}
          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-col flex-1 p-5">
        <p className="text-xs text-slate-500 font-medium">
          <span>{CATEGORY_LABELS[item.category]}</span>
          {item.noteGu && (
            <>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>{item.noteGu}</span>
            </>
          )}
        </p>

        <h3 className="mt-1.5 text-base font-semibold text-slate-900 leading-snug">
          {item.nameGu}
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">
          {item.descriptionGu}
        </p>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-xl font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupees(item.price)}
          </span>

          {quantity > 0 && !unavailable ? (
            <div className="inline-flex items-center rounded-xl border border-[#7E1D5B]/25 bg-[#FBF2F7] overflow-hidden">
              <button
                type="button"
                aria-label={`${item.nameGu} ઓછું કરો`}
                onClick={() => onDecrement(item.id)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7E1D5B] hover:bg-[#7E1D5B]/10 transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center text-sm font-bold text-[#7E1D5B] tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={`${item.nameGu} વધુ ઉમેરો`}
                onClick={() => onAdd(item)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7E1D5B] hover:bg-[#7E1D5B]/10 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={unavailable}
              onClick={() => onAdd(item)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {!item.available ? 'હાલ બંધ' : disabled ? 'દુકાન બંધ' : 'ઉમેરો'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
