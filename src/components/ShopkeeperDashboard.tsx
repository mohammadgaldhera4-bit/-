import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AlertTriangle, Ban, Bell, BellOff, Check, Loader2, Phone, RefreshCw, Volume2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { BlockedUser, MenuItemRecord, OrderStatus, PickupOrder, ShopConfig } from '../types';
import { DEFAULT_MENU_ITEMS, ORDER_STATUS_META } from '../data/menuCatalog';
import {
  cleanText,
  formatRupees,
  MAX_MENU_DESC,
  MAX_MENU_NAME,
  MAX_MENU_NOTE,
  MAX_PHONE,
  MAX_SHOP_ADDRESS,
  MAX_SHOP_HOURS,
} from '../lib/validation';

interface ShopkeeperDashboardProps {
  orders: PickupOrder[];
  ordersLoading: boolean;
  menuItems: MenuItemRecord[];
  shopConfig: ShopConfig;
  soundEnabled: boolean;
  notifPermission: NotificationPermission | 'unsupported';
  notifHint: string;
  onToggleSound: () => void;
  onEnableNotifications: () => void;
  onTestAlert: () => void;
  onConfigUpdated: (config: ShopConfig) => void;
  onMenuSynced: () => Promise<void>;
}

type AdminTab = 'orders' | 'menu' | 'settings';
type OrderFilter = 'all' | OrderStatus;

export function ShopkeeperDashboard({
  orders,
  ordersLoading,
  menuItems,
  shopConfig,
  soundEnabled,
  notifPermission,
  notifHint,
  onToggleSound,
  onEnableNotifications,
  onTestAlert,
  onConfigUpdated,
  onMenuSynced,
}: ShopkeeperDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [blockingUid, setBlockingUid] = useState<string | null>(null);

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [syncingMenu, setSyncingMenu] = useState(false);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const [isOpenDraft, setIsOpenDraft] = useState(shopConfig.isOpen);
  const [waitDraft, setWaitDraft] = useState(String(shopConfig.estimatedWaitMinutes));
  const [hoursDraft, setHoursDraft] = useState(shopConfig.shopHoursGu);
  const [addressDraft, setAddressDraft] = useState(shopConfig.addressGu);
  const [contactDraft, setContactDraft] = useState(shopConfig.contactPhone);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setIsOpenDraft(shopConfig.isOpen);
    setWaitDraft(String(shopConfig.estimatedWaitMinutes));
    setHoursDraft(shopConfig.shopHoursGu);
    setAddressDraft(shopConfig.addressGu);
    setContactDraft(shopConfig.contactPhone);
  }, [shopConfig]);

  useEffect(() => {
    const q = query(collection(db, 'blockedUsers'), limit(100));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: BlockedUser[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BlockedUser, 'id'>),
        }));
        setBlockedUsers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'blockedUsers');
      },
    );
    return unsub;
  }, []);

  const blockedSet = useMemo(() => new Set(blockedUsers.map((b) => b.uid)), [blockedUsers]);

  const stats = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let revenue = 0;
    for (const o of orders) {
      if (o.status === 'pending') pending += 1;
      else if (o.status === 'preparing') preparing += 1;
      else if (o.status === 'ready') ready += 1;
      if (o.status !== 'cancelled') revenue += o.totalAmount;
    }
    return { pending, preparing, ready, revenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  function showNotice(msg: string) {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === msg ? '' : curr));
    }, 3200);
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setUpdatingOrderId(orderId);
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showNotice(`ઓર્ડર સ્ટેટસ અપડેટ થયું: ${ORDER_STATUS_META[nextStatus].label}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleBlockCustomer(order: PickupOrder) {
    setBlockingUid(order.customerUid);
    try {
      await setDoc(doc(db, 'blockedUsers', order.customerUid), {
        uid: order.customerUid,
        phoneNumber: order.customerPhone.slice(0, MAX_PHONE),
        customerName: order.customerName.slice(0, 60),
        reason: 'ફેક ઓર્ડર / દુકાનદારે બ્લોક કર્યું',
        createdAt: serverTimestamp(),
      });
      if (order.status !== 'completed' && order.status !== 'cancelled') {
        await updateDoc(doc(db, 'orders', order.id), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
      showNotice(`${order.customerName} (${order.customerPhone}) ને બ્લોક કરી દીધા છે.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `blockedUsers/${order.customerUid}`);
    } finally {
      setBlockingUid(null);
    }
  }

  async function handleUnblockCustomer(uid: string, name: string) {
    setBlockingUid(uid);
    try {
      await deleteDoc(doc(db, 'blockedUsers', uid));
      showNotice(`${name} ને અનબ્લોક કરી દીધા છે.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `blockedUsers/${uid}`);
    } finally {
      setBlockingUid(null);
    }
  }

  async function handleSeedMenuToFirestore() {
    setSyncingMenu(true);
    try {
      const batch = writeBatch(db);
      for (const item of DEFAULT_MENU_ITEMS) {
        const ref = doc(db, 'menuItems', item.id);
        batch.set(ref, {
          nameGu: cleanText(item.nameGu, MAX_MENU_NAME),
          descriptionGu: cleanText(item.descriptionGu, MAX_MENU_DESC),
          category: item.category,
          price: item.price,
          imageUrl: item.imageUrl,
          available: item.available,
          sortOrder: item.sortOrder,
          noteGu: cleanText(item.noteGu, MAX_MENU_NOTE),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await onMenuSynced();
      showNotice('બધા ૮ મેનૂ આઈટમ્સ અને ભાવ ડેટાબેઝમાં સેવ થઈ ગયા!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menuItems');
    } finally {
      setSyncingMenu(false);
    }
  }

  async function handleSaveMenuItem(item: MenuItemRecord, nextAvailable: boolean) {
    const rawPrice = priceDrafts[item.id];
    const parsedPrice = rawPrice !== undefined ? Number(rawPrice) : item.price;
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || parsedPrice > 5000) {
      showNotice('ભાવ ₹1 થી ₹5000 વચ્ચે રાખો.');
      return;
    }

    setSavingItemId(item.id);
    const path = `menuItems/${item.id}`;
    try {
      await setDoc(doc(db, 'menuItems', item.id), {
        nameGu: cleanText(item.nameGu, MAX_MENU_NAME),
        descriptionGu: cleanText(item.descriptionGu, MAX_MENU_DESC),
        category: item.category,
        price: Math.round(parsedPrice),
        imageUrl: item.imageUrl,
        available: nextAvailable,
        sortOrder: item.sortOrder,
        noteGu: cleanText(item.noteGu, MAX_MENU_NOTE),
        updatedAt: serverTimestamp(),
      });
      await onMenuSynced();
      showNotice(`${item.nameGu} અપડેટ થયું.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const waitMinutes = Math.min(180, Math.max(1, Number(waitDraft) || 15));
    const nextConfig: ShopConfig = {
      isOpen: isOpenDraft,
      estimatedWaitMinutes: waitMinutes,
      shopHoursGu: cleanText(hoursDraft, MAX_SHOP_HOURS),
      addressGu: cleanText(addressDraft, MAX_SHOP_ADDRESS),
      contactPhone: cleanText(contactDraft, MAX_PHONE),
    };

    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'shopConfig', 'main'), {
        ...nextConfig,
        updatedAt: serverTimestamp(),
      });
      onConfigUpdated(nextConfig);
      showNotice('દુકાનની વિગતો સેવ થઈ ગઈ!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'shopConfig/main');
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <section className="space-y-8 animate-soft-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">દુકાનદાર ડેશબોર્ડ</h2>
          <p className="mt-1 text-sm text-slate-600">
            લાઈવ સેલ્ફ-પિકઅપ ઓર્ડર, ટોકન સ્ટેટસ અને મેનૂ અહીંથી મેનેજ કરો.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          {(
            [
              ['orders', 'ઓર્ડર ક્યુ'],
              ['menu', 'મેનૂ અને ભાવ'],
              ['settings', 'દુકાન સેટિંગ્સ'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-6">
          {/* Compact real-time alert controls */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-700">
                <p className="font-semibold text-slate-900">નવા ઓર્ડરનો અવાજ અને નોટિફિકેશન</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {notifPermission === 'granted'
                    ? 'નોટિફિકેશન અને ઘંટીનો અવાજ બંને ચાલુ છે.'
                    : 'આ પેજ ખુલ્લું રાખશો એટલે નવો ઓર્ડર આવતાં તરત ઘંટી વાગશે અને સ્ક્રીન પર બેનર આવશે.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    soundEnabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>{soundEnabled ? 'અવાજ ચાલુ' : 'અવાજ બંધ'}</span>
                </button>
                {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onEnableNotifications}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#7E1D5B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#631547] cursor-pointer whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>નોટિફિકેશન ચાલુ કરો</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTestAlert}
                  className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  ઘંટી ટેસ્ટ કરો
                </button>
              </div>
            </div>
            {notifHint && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
                {notifHint}
              </p>
            )}
          </div>

          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">નવા ઓર્ડર</p>
              <p className="mt-2 text-3xl font-bold text-amber-700 tabular-nums">{stats.pending}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">બની રહ્યા છે</p>
              <p className="mt-2 text-3xl font-bold text-sky-700 tabular-nums">{stats.preparing}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">પિકઅપ માટે તૈયાર</p>
              <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">{stats.ready}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-medium text-slate-500">કુલ ઓર્ડર રકમ</p>
              <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
                {formatRupees(stats.revenue)}
              </p>
            </div>
          </div>

          {/* Filter bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                ['all', 'બધા'],
                ['pending', 'નવા'],
                ['preparing', 'બની રહ્યા છે'],
                ['ready', 'તૈયાર'],
                ['completed', 'પૂર્ણ'],
                ['cancelled', 'રદ'],
              ] as const
            ).map(([statusKey, label]) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setOrderFilter(statusKey)}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                  orderFilter === statusKey
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {ordersLoading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#7E1D5B]" />
              <span className="text-sm">ઓર્ડર લોડ થઈ રહ્યા છે...</span>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <p className="text-base font-semibold text-slate-900">આ વિભાગમાં કોઈ ઓર્ડર નથી</p>
              <p className="mt-1 text-sm text-slate-500">
                જેવો ગ્રાહક OTP વેરિફાય કરીને ઓર્ડર આપશે, તે અહીં તરત દેખાશે.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {filteredOrders.map((order) => {
                const meta = ORDER_STATUS_META[order.status];
                const isBusy = updatingOrderId === order.id;
                const isLargeOrder = order.totalAmount >= 300 || order.totalItems >= 5;
                const isBlocked = blockedSet.has(order.customerUid);
                return (
                  <article
                    key={order.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col gap-4"
                  >
                    <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
                      <div>
                        <p className="text-2xl font-bold text-slate-900 tabular-nums">
                          {order.tokenNumber}
                        </p>
                        <p className="text-sm font-medium text-slate-800 mt-0.5">
                          {order.customerName}
                        </p>
                        <a
                          href={`tel:${order.customerPhone}`}
                          className="inline-flex items-center gap-1.5 text-xs text-[#7E1D5B] font-medium hover:underline mt-0.5 tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{order.customerPhone}</span>
                        </a>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${meta.colorClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    {isLargeOrder && order.status === 'pending' && (
                      <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>મોટો ઓર્ડર — બનાવતા પહેલાં કૉલ કરીને કન્ફર્મ કરો.</span>
                      </div>
                    )}

                    <div className="space-y-1.5 text-sm">
                      <p className="font-semibold text-slate-900">{order.itemsSummary}</p>
                      {order.flavourPreference && (
                        <p className="text-xs text-slate-600">
                          ફ્લેવર: {order.flavourPreference}
                        </p>
                      )}
                      <p className="text-xs text-slate-600">
                        પિકઅપ સમય: {order.pickupSlot}
                      </p>
                      {order.notes && (
                        <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2">
                          સૂચના: {order.notes}
                        </p>
                      )}
                    </div>

                    <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-lg font-bold text-slate-900 tabular-nums">
                        {formatRupees(order.totalAmount)}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(order.id, 'preparing')}
                            className="min-h-[42px] px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer disabled:opacity-50"
                          >
                            બનાવવાનું શરૂ કરો
                          </button>
                        )}
                        {(order.status === 'pending' || order.status === 'preparing') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(order.id, 'ready')}
                            className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                          >
                            પિકઅપ માટે તૈયાર
                          </button>
                        )}
                        {order.status === 'ready' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(order.id, 'completed')}
                            className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                          >
                            આપી દીધું (પૂર્ણ)
                          </button>
                        )}
                        {order.status !== 'completed' && order.status !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(order.id, 'cancelled')}
                            className="min-h-[42px] px-3.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                          >
                            રદ
                          </button>
                        )}
                        {!isBlocked && (
                          <button
                            type="button"
                            disabled={blockingUid === order.customerUid}
                            onClick={() => void handleBlockCustomer(order)}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>બ્લોક</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'menu' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">મેનૂ અને ભાવ અપડેટ</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                કોઈપણ આઈટમનો ભાવ બદલો અથવા સ્ટોક ચાલુ/બંધ કરો.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingMenu}
              onClick={() => void handleSeedMenuToFirestore()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#7E1D5B] text-white text-xs sm:text-sm font-semibold hover:bg-[#631547] cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {syncingMenu ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>બધા ૮ મેનૂ ડેટાબેઝમાં સેવ કરો</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
            {menuItems.map((item) => {
              const priceVal = priceDrafts[item.id] ?? String(item.price);
              const busy = savingItemId === item.id;
              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">{item.nameGu}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.noteGu} · હાલ: {item.available ? 'ઉપલબ્ધ' : 'બંધ'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <label className="sr-only" htmlFor={`price-${item.id}`}>
                      {item.nameGu} ભાવ
                    </label>
                    <div className="relative w-24">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
                        ₹
                      </span>
                      <input
                        id={`price-${item.id}`}
                        type="number"
                        min={1}
                        max={5000}
                        value={priceVal}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-full min-h-[42px] pl-7 pr-2.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums text-slate-900"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveMenuItem(item, item.available)}
                      className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      ભાવ સેવ
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveMenuItem(item, !item.available)}
                      className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                        item.available
                          ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {item.available ? 'બંધ કરો' : 'ચાલુ કરો'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-slate-200 rounded-2xl p-6 max-w-2xl space-y-5"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-base font-bold text-slate-900">ઓનલાઈન ઓર્ડર સ્વીકારવાનું</p>
              <p className="text-xs text-slate-500 mt-0.5">
                ભીડ વધારે હોય ત્યારે થોડી વાર માટે બંધ કરી શકો છો.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpenDraft((v) => !v)}
              className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isOpenDraft
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-rose-700 text-white hover:bg-rose-800'
              }`}
            >
              {isOpenDraft ? 'દુકાન ચાલુ છે' : 'દુકાન બંધ છે'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wait-minutes" className="block text-sm font-medium text-slate-800 mb-1.5">
                અંદાજિત તૈયાર થવાનો સમય (મિનિટ)
              </label>
              <input
                id="wait-minutes"
                type="number"
                min={1}
                max={180}
                value={waitDraft}
                onChange={(e) => setWaitDraft(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="shop-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                દુકાન સંપર્ક નંબર
              </label>
              <input
                id="shop-phone"
                type="tel"
                maxLength={MAX_PHONE}
                value={contactDraft}
                onChange={(e) => setContactDraft(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="shop-hours" className="block text-sm font-medium text-slate-800 mb-1.5">
              દુકાનનો સમય
            </label>
            <input
              id="shop-hours"
              type="text"
              maxLength={MAX_SHOP_HOURS}
              value={hoursDraft}
              onChange={(e) => setHoursDraft(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label htmlFor="shop-address" className="block text-sm font-medium text-slate-800 mb-1.5">
              પિકઅપ કાઉન્ટરની વિગત / સરનામું
            </label>
            <input
              id="shop-address"
              type="text"
              maxLength={MAX_SHOP_ADDRESS}
              value={addressDraft}
              onChange={(e) => setAddressDraft(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[48px] px-6 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] cursor-pointer disabled:opacity-60"
          >
            {savingSettings ? 'સેવ થઈ રહ્યું છે...' : 'સેટિંગ્સ સેવ કરો'}
          </button>

          {blockedUsers.length > 0 && (
            <div className="pt-6 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                બ્લોક કરેલા ગ્રાહકો ({blockedUsers.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {blockedUsers.map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{b.customerName || 'ગ્રાહક'}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{b.phoneNumber}</p>
                    </div>
                    <button
                      type="button"
                      disabled={blockingUid === b.uid}
                      onClick={() => void handleUnblockCustomer(b.uid, b.customerName)}
                      className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      અનબ્લોક
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
