import { useEffect, useState } from 'react';
import { Loader2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartEntry } from '../types';
import { FLAVOUR_OPTIONS, PICKUP_SLOTS } from '../data/menuCatalog';
import {
  cleanText,
  formatRupees,
  isValidE164Phone,
  MAX_DISPLAY_NAME,
  MAX_NOTES,
  normalizeIndianPhone,
} from '../lib/validation';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: CartEntry[];
  defaultName: string;
  defaultPhone: string;
  shopOpen: boolean;
  activePendingCount: number;
  isAdmin: boolean;
  onIncrement: (itemId: string) => void;
  onDecrement: (itemId: string) => void;
  onClear: () => void;
  onSubmitOrder: (details: {
    customerName: string;
    customerPhone: string;
    pickupSlot: string;
    flavourPreference: string;
    notes: string;
  }) => Promise<void>;
}

const MAX_ACTIVE_PENDING_ORDERS = 2;

export function CartDrawer({
  open,
  onClose,
  entries,
  defaultName,
  defaultPhone,
  shopOpen,
  activePendingCount,
  isAdmin,
  onIncrement,
  onDecrement,
  onClear,
  onSubmitOrder,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState(defaultName);
  const [phoneInput, setPhoneInput] = useState(defaultPhone.replace(/^\+91/, ''));
  const [pickupSlot, setPickupSlot] = useState(PICKUP_SLOTS[0]);
  const [selectedFlavours, setSelectedFlavours] = useState<string[]>(['કાલા ખટ્ટા', 'રોઝ']);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (defaultName && !customerName) {
      setCustomerName(defaultName);
    }
  }, [defaultName, customerName]);

  useEffect(() => {
    if (defaultPhone && !phoneInput) {
      setPhoneInput(defaultPhone.replace(/^\+91/, ''));
    }
  }, [defaultPhone, phoneInput]);

  if (!open) return null;

  const totalItems = entries.reduce((sum, e) => sum + e.quantity, 0);
  const totalAmount = entries.reduce((sum, e) => sum + e.item.price * e.quantity, 0);
  const limitReached = !isAdmin && activePendingCount >= MAX_ACTIVE_PENDING_ORDERS;

  function toggleFlavour(flavour: string) {
    setSelectedFlavours((prev) => {
      if (prev.includes(flavour)) {
        return prev.filter((f) => f !== flavour);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), flavour];
      }
      return [...prev, flavour];
    });
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    const finalName = cleanText(customerName || defaultName, MAX_DISPLAY_NAME);
    if (!finalName) {
      setFormError('કૃપા કરીને પિકઅપ માટે તમારું નામ લખો.');
      return;
    }

    const e164Phone = normalizeIndianPhone(phoneInput, '+91');
    if (!isValidE164Phone(e164Phone)) {
      setFormError('કૃપા કરીને સાચો ૧૦ અંકનો મોબાઈલ નંબર દાખલ કરો.');
      return;
    }

    if (entries.length === 0) {
      setFormError('પહેલા મેનૂમાંથી કોઈ આઈટમ પસંદ કરો.');
      return;
    }
    if (!shopOpen) {
      setFormError('હાલ દુકાન ઓર્ડર સ્વીકારવાનું બંધ છે.');
      return;
    }
    if (limitReached) {
      setFormError(
        `તમારા ${MAX_ACTIVE_PENDING_ORDERS} ઓર્ડર પહેલેથી પેન્ડિંગ છે. પહેલા એ પૂર્ણ થાય પછી નવો ઓર્ડર આપો.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitOrder({
        customerName: finalName,
        customerPhone: e164Phone,
        pickupSlot,
        flavourPreference: selectedFlavours.join(', '),
        notes: cleanText(notes, MAX_NOTES),
      });
      setNotes('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Missing or insufficient permissions')) {
        setFormError(
          'આ મોબાઈલ/ડિવાઈસ પરથી હાલ ઓર્ડર સ્વીકારવાનું બંધ છે. કૃપા કરીને દુકાન પર સંપર્ક કરો.',
        );
      } else {
        setFormError('ઓર્ડર નોંધવામાં સમસ્યા આવી. કૃપા કરીને ફરી પ્રયાસ કરો.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="તમારો ઓર્ડર બેગ"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] sm:max-h-full bg-white rounded-t-3xl sm:rounded-none flex flex-col overflow-hidden animate-soft-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">તમારો ઓર્ડર</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {totalItems} આઈટમ · સેલ્ફ-પિકઅપ
            </p>
          </div>
          <div className="flex items-center gap-1">
            {entries.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                aria-label="બધું ખાલી કરો"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="બંધ કરો"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <ShoppingBag className="w-10 h-10 text-slate-300" />
            <p className="mt-4 text-base font-semibold text-slate-800">તમારી બેગ ખાલી છે</p>
            <p className="mt-1 text-sm text-slate-500">
              મેનૂમાંથી તમારો મનપસંદ ગોલા અથવા લસ્સી ઉમેરો.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 min-h-[44px] px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
            >
              મેનૂ જુઓ
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {limitReached && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                  તમારા {MAX_ACTIVE_PENDING_ORDERS} ઓર્ડર પહેલેથી ચાલુ છે. ફેક ઓર્ડર રોકવા માટે એક સમયે મહત્તમ {MAX_ACTIVE_PENDING_ORDERS} પેન્ડિંગ ઓર્ડર જ માન્ય છે.
                </div>
              )}

              {/* Line items */}
              <div className="divide-y divide-slate-100">
                {entries.map(({ item, quantity }) => (
                  <div key={item.id} className="py-3.5 first:pt-0 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.nameGu}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {formatRupees(item.price)} × {quantity} = {formatRupees(item.price * quantity)}
                      </p>
                    </div>
                    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 shrink-0">
                      <button
                        type="button"
                        aria-label={`${item.nameGu} ઓછું કરો`}
                        onClick={() => onDecrement(item.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 hover:bg-slate-200/70 rounded-l-xl cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-sm font-bold text-slate-900 tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`${item.nameGu} વધુ ઉમેરો`}
                        onClick={() => onIncrement(item.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 hover:bg-slate-200/70 rounded-r-xl cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Flavour selection */}
              <div className="pt-4 border-t border-slate-200">
                <p className="text-sm font-semibold text-slate-900">
                  શરબત ફ્લેવર પસંદ કરો (મહત્તમ ૪)
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {FLAVOUR_OPTIONS.map((flavour) => {
                    const active = selectedFlavours.includes(flavour);
                    return (
                      <button
                        key={flavour}
                        type="button"
                        onClick={() => toggleFlavour(flavour)}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#7E1D5B] text-white border-[#7E1D5B]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {flavour}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pickup slot */}
              <div>
                <p className="text-sm font-semibold text-slate-900">પિકઅપ સમય</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {PICKUP_SLOTS.map((slot) => {
                    const active = pickupSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setPickupSlot(slot)}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customer name, phone & notes */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="order-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                    પિકઅપ માટે નામ <span className="text-[#7E1D5B]">*</span>
                  </label>
                  <input
                    id="order-name"
                    type="text"
                    required
                    maxLength={MAX_DISPLAY_NAME}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="તમારું નામ"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:border-[#7E1D5B] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="order-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                    મોબાઈલ નંબર (કન્ફર્મ કૉલ માટે) <span className="text-[#7E1D5B]">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="min-h-[46px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-sm font-medium flex items-center tabular-nums">
                      +91
                    </span>
                    <input
                      id="order-phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value.replace(/[^\d\s]/g, '').slice(0, 12))}
                      placeholder="98765 43210"
                      className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium tabular-nums focus:border-[#7E1D5B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="order-notes" className="block text-sm font-medium text-slate-800 mb-1.5">
                    ખાસ સૂચના (વૈકલ્પિક)
                  </label>
                  <textarea
                    id="order-notes"
                    rows={2}
                    maxLength={MAX_NOTES}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="દા.ત. ઓછી ખાંડ, અલગ ચમચી, પાર્સલ પેક..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:border-[#7E1D5B] focus:outline-none resize-none"
                  />
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                  {formError}
                </p>
              )}
            </div>

            {/* Pinned checkout footer */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
              <div className="flex items-baseline justify-between mb-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">કુલ ચૂકવવાપાત્ર રકમ</p>
                  <p className="text-xs text-slate-500">કાઉન્ટર પર પિકઅપ સમયે ચૂકવો</p>
                </div>
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {formatRupees(totalAmount)}
                </span>
              </div>
              <button
                type="submit"
                disabled={submitting || !shopOpen || limitReached}
                className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#7E1D5B] text-white text-base font-semibold hover:bg-[#631547] active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>ઓર્ડર નોંધાઈ રહ્યો છે...</span>
                  </>
                ) : (
                  <span>સેલ્ફ-પિકઅપ ઓર્ડર કન્ફર્મ કરો</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
