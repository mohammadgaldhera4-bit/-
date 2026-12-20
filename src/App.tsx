/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { Bell, CheckCircle2, Loader2, LogOut, ShoppingBag } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  getNotificationPermission,
  isRunningInsideIframe,
  playNewOrderChime,
  requestOrderNotificationPermission,
  showBrowserOrderNotification,
  triggerDeviceVibrate,
} from './lib/orderAlert';
import {
  getOrCreateGuestUid,
  getSavedCustomerProfile,
  getSavedOrderIds,
  saveCustomerProfile,
  savePlacedOrderId,
} from './lib/guestId';
import {
  ADMIN_OWNER_EMAIL,
  CATEGORY_LABELS,
  DEFAULT_MENU_ITEMS,
  DEFAULT_SHOP_CONFIG,
  HERO_IMAGE_URL,
  SHOP_NAME_GU,
} from './data/menuCatalog';
import type {
  CartEntry,
  MenuCategory,
  MenuItemRecord,
  PickupOrder,
  ShopConfig,
} from './types';
import {
  cleanText,
  formatRupees,
  generateDocId,
  generateTokenNumber,
  MAX_DISPLAY_NAME,
  MAX_FLAVOUR,
  MAX_ITEMS_SUMMARY,
  MAX_NOTES,
  MAX_ORDER_ITEMS,
  MAX_PICKUP_SLOT,
  MAX_TOTAL_AMOUNT,
  MAX_TOTAL_ITEMS,
} from './lib/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MenuCard } from './components/MenuCard';
import { CartDrawer } from './components/CartDrawer';
import { MyOrdersView } from './components/MyOrdersView';
import { ShopkeeperDashboard } from './components/ShopkeeperDashboard';
import { SmartImage } from './components/SmartImage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type ActiveView = 'menu' | 'orders' | 'admin';

export default function App() {
  return (
    <ErrorBoundary>
      <YadgarApp />
    </ErrorBoundary>
  );
}

function YadgarApp() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoginBusy, setAdminLoginBusy] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState('');

  const [guestUid] = useState<string>(() => getOrCreateGuestUid());
  const [profileName, setProfileName] = useState<string>(() => getSavedCustomerProfile().name);
  const [profilePhone, setProfilePhone] = useState<string>(() => getSavedCustomerProfile().phone);

  const [view, setView] = useState<ActiveView>('menu');
  const [selectedCategory, setSelectedCategory] = useState<'all' | MenuCategory>('all');
  const [menuItems, setMenuItems] = useState<MenuItemRecord[]>(DEFAULT_MENU_ITEMS);
  const [shopConfig, setShopConfig] = useState<ShopConfig>(DEFAULT_SHOP_CONFIG);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);

  const [savedOrderIds, setSavedOrderIds] = useState<string[]>(() => getSavedOrderIds());
  const [myOrdersMap, setMyOrdersMap] = useState<Record<string, PickupOrder>>({});
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [lastPlacedToken, setLastPlacedToken] = useState<string | null>(null);

  // Admin live order queue + instant alert state
  const [adminOrders, setAdminOrders] = useState<PickupOrder[]>([]);
  const [adminOrdersLoading, setAdminOrdersLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission(),
  );
  const [notifHint, setNotifHint] = useState('');
  const [incomingAlert, setIncomingAlert] = useState<PickupOrder | null>(null);
  const knownPendingIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Background auth listener only for optional Shopkeeper Panel access
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        return;
      }

      const ownerByEmail =
        nextUser.emailVerified && nextUser.email === ADMIN_OWNER_EMAIL;
      let adminFlag = ownerByEmail;

      if (!adminFlag) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          adminFlag = adminSnap.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdmin(adminFlag);
    });
    return unsub;
  }, []);

  const loadMenuAndConfig = useCallback(async (adminUser: boolean) => {
    try {
      const menuQuery = adminUser
        ? query(collection(db, 'menuItems'), limit(50))
        : query(
            collection(db, 'menuItems'),
            where('available', '==', true),
            limit(50),
          );
      const snap = await getDocs(menuQuery);
      if (!snap.empty) {
        const rows: MenuItemRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MenuItemRecord, 'id'>),
        }));
        rows.sort((a, b) => a.sortOrder - b.sortOrder);
        setMenuItems(rows);
      } else {
        setMenuItems(DEFAULT_MENU_ITEMS);
      }
    } catch {
      setMenuItems(DEFAULT_MENU_ITEMS);
    }

    try {
      const cfgSnap = await getDoc(doc(db, 'shopConfig', 'main'));
      if (cfgSnap.exists()) {
        setShopConfig(cfgSnap.data() as ShopConfig);
      }
    } catch {
      // Keep default shop config until shopkeeper saves custom values
    }
  }, []);

  // Load menu & shop status immediately for everyone (NO login required!)
  useEffect(() => {
    void loadMenuAndConfig(isAdmin);
  }, [isAdmin, loadMenuAndConfig]);

  // Real-time tracking strictly for this device's saved order IDs (max 10)
  useEffect(() => {
    const idsToTrack = savedOrderIds.slice(0, 10);
    if (idsToTrack.length === 0) {
      setMyOrdersMap({});
      setOrdersLoading(false);
      return;
    }

    setOrdersLoading(true);
    let firstBatchPending = idsToTrack.length;
    const unsubs = idsToTrack.map((orderId) =>
      onSnapshot(
        doc(db, 'orders', orderId),
        (snap) => {
          if (snap.exists()) {
            setMyOrdersMap((prev) => ({
              ...prev,
              [snap.id]: {
                id: snap.id,
                ...(snap.data() as Omit<PickupOrder, 'id'>),
              },
            }));
          }
          firstBatchPending -= 1;
          if (firstBatchPending <= 0) setOrdersLoading(false);
        },
        () => {
          firstBatchPending -= 1;
          if (firstBatchPending <= 0) setOrdersLoading(false);
        },
      ),
    );

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [savedOrderIds]);

  const myOrders = useMemo(() => {
    return Object.values(myOrdersMap).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0),
    );
  }, [myOrdersMap]);

  // Live listener for Shopkeeper Admin (alerts work across every tab)
  useEffect(() => {
    if (!user || !isAdmin) {
      setAdminOrders([]);
      setAdminOrdersLoading(true);
      knownPendingIdsRef.current = null;
      return;
    }

    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: PickupOrder[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PickupOrder, 'id'>),
        }));
        setAdminOrders(list);
        setAdminOrdersLoading(false);

        const currentPending = list.filter((o) => o.status === 'pending');
        if (knownPendingIdsRef.current === null) {
          knownPendingIdsRef.current = new Set(currentPending.map((o) => o.id));
          return;
        }

        const freshOrders = currentPending.filter(
          (o) => !knownPendingIdsRef.current!.has(o.id),
        );
        knownPendingIdsRef.current = new Set(currentPending.map((o) => o.id));

        if (freshOrders.length > 0) {
          const newest = freshOrders[0];
          setIncomingAlert(newest);
          if (soundEnabledRef.current) {
            playNewOrderChime();
          }
          triggerDeviceVibrate();
          showBrowserOrderNotification(
            newest.tokenNumber,
            newest.totalAmount,
            newest.customerName,
          );
        }
      },
      (error) => {
        setAdminOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'orders');
      },
    );
    return unsub;
  }, [user, isAdmin]);

  const adminPendingCount = useMemo(
    () => adminOrders.filter((o) => o.status === 'pending').length,
    [adminOrders],
  );

  useEffect(() => {
    if (isAdmin && adminPendingCount > 0) {
      document.title = `(${adminPendingCount} નવો ઓર્ડર) ${SHOP_NAME_GU}`;
    } else {
      document.title = `${SHOP_NAME_GU} — સેલ્ફ-પિકઅપ ઓર્ડરિંગ`;
    }
  }, [isAdmin, adminPendingCount]);

  async function handleEnableNotifications() {
    playNewOrderChime();
    if (isRunningInsideIframe()) {
      setNotifHint(
        'અહીં પ્રિવ્યૂ સ્ક્રીનમાં બ્રાઉઝર નોટિફિકેશન પોપઅપ બ્લોક હોય છે. એપ પબ્લિશ કરીને તેની સીધી લિંક Chrome માં ખોલશો ત્યારે પોપઅપ આવશે — અત્યારે ઘંટીનો અવાજ અને સ્ક્રીન બેનર ચાલુ છે!',
      );
      return;
    }
    const perm = await requestOrderNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      setNotifHint('નોટિફિકેશન સફળતાપૂર્વક ચાલુ થઈ ગયું છે!');
      showBrowserOrderNotification('YG-1001', 120, 'ટેસ્ટ ઓર્ડર');
    } else if (perm === 'denied') {
      setNotifHint(
        'તમારા બ્રાઉઝરમાં નોટિફિકેશન બ્લોક છે. ઉપર એડ્રેસ બારમાં સેટિંગ્સ/લોક આઈકન ખોલીને Notifications → Allow કરો.',
      );
    } else if (perm === 'unsupported') {
      setNotifHint('આ બ્રાઉઝરમાં નોટિફિકેશન સપોર્ટ નથી. ઘંટીનો અવાજ અને બેનર ચાલુ રહેશે.');
    }
  }

  function handleTestAlert() {
    playNewOrderChime();
    triggerDeviceVibrate();
    setIncomingAlert({
      id: 'test-alert',
      tokenNumber: 'YG-1001',
      customerUid: guestUid,
      customerName: 'ટેસ્ટ ઓર્ડર',
      customerPhone: '',
      pickupSlot: 'હમણાં',
      flavourPreference: '',
      notes: '',
      itemsSummary: 'યાદગાર સ્પેશિયલ ડીશ ગોલા × 1',
      items: [],
      totalItems: 1,
      totalAmount: 120,
      status: 'pending',
    });
    if (notifPermission === 'granted') {
      showBrowserOrderNotification('YG-1001', 120, 'ટેસ્ટ ઓર્ડર');
    }
  }

  async function handleAdminSignIn() {
    setAdminLoginError('');
    setAdminLoginBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/unauthorized-domain') {
        setAdminLoginError(
          `Firebase Console → Authorized domains માં "${window.location.hostname}" ઉમેરો.`,
        );
      } else {
        setAdminLoginError('દુકાનદાર લોગિન પૂર્ણ થયું નથી. ફરીથી પ્રયાસ કરો.');
      }
    } finally {
      setAdminLoginBusy(false);
    }
  }

  function handleAddToCart(item: MenuItemRecord) {
    setCart((prev) => ({
      ...prev,
      [item.id]: Math.min(20, (prev[item.id] || 0) + 1),
    }));
  }

  function handleDecrementCart(itemId: string) {
    setCart((prev) => {
      const next = (prev[itemId] || 0) - 1;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  }

  const cartEntries: CartEntry[] = useMemo(() => {
    return Object.entries(cart)
      .map(([id, qty]) => {
        const item = menuItems.find((m) => m.id === id);
        return item && qty > 0 ? { item, quantity: qty } : null;
      })
      .filter((x): x is CartEntry => x !== null);
  }, [cart, menuItems]);

  const totalCartItems = cartEntries.reduce((s, e) => s + e.quantity, 0);
  const totalCartAmount = cartEntries.reduce((s, e) => s + e.item.price * e.quantity, 0);

  const visibleMenuItems = useMemo(() => {
    if (selectedCategory === 'all') return menuItems;
    return menuItems.filter((item) => item.category === selectedCategory);
  }, [menuItems, selectedCategory]);

  const activePendingCount = useMemo(
    () => myOrders.filter((o) => o.status === 'pending' || o.status === 'preparing').length,
    [myOrders],
  );

  async function handleSubmitOrder(details: {
    customerName: string;
    customerPhone: string;
    pickupSlot: string;
    flavourPreference: string;
    notes: string;
  }) {
    const phone = details.customerPhone;
    const boundedItems = cartEntries.slice(0, MAX_ORDER_ITEMS).map((entry) => ({
      itemId: entry.item.id,
      nameGu: cleanText(entry.item.nameGu, 120),
      price: entry.item.price,
      quantity: entry.quantity,
    }));

    const itemsSummary = cleanText(
      boundedItems.map((l) => `${l.nameGu} × ${l.quantity}`).join(', '),
      MAX_ITEMS_SUMMARY,
    );
    const totalItems = Math.min(
      MAX_TOTAL_ITEMS,
      boundedItems.reduce((sum, l) => sum + l.quantity, 0),
    );
    const totalAmount = Math.min(
      MAX_TOTAL_AMOUNT,
      boundedItems.reduce((sum, l) => sum + l.price * l.quantity, 0),
    );
    const tokenNumber = generateTokenNumber();
    const orderId = generateDocId('ord');

    const payload = {
      tokenNumber,
      customerUid: guestUid,
      customerName: cleanText(details.customerName, MAX_DISPLAY_NAME),
      customerPhone: phone,
      pickupSlot: cleanText(details.pickupSlot, MAX_PICKUP_SLOT),
      flavourPreference: cleanText(details.flavourPreference, MAX_FLAVOUR),
      notes: cleanText(details.notes, MAX_NOTES),
      itemsSummary,
      items: boundedItems,
      totalItems,
      totalAmount,
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'orders', orderId), payload);
      const nextIds = savePlacedOrderId(orderId);
      setSavedOrderIds(nextIds);
      saveCustomerProfile(payload.customerName, phone);
      setProfileName(payload.customerName);
      setProfilePhone(phone);
      setCart({});
      setCartOpen(false);
      setLastPlacedToken(tokenNumber);
      setView('orders');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#111827]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => setView('menu')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {SHOP_NAME_GU}
        </button>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setView('menu')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              view === 'menu'
                ? 'border-[#7E1D5B] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            મેનૂ
          </button>
          <button
            type="button"
            onClick={() => setView('orders')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              view === 'orders'
                ? 'border-[#7E1D5B] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            મારા ઓર્ડર
          </button>
          <button
            type="button"
            onClick={() => setView('admin')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              view === 'admin'
                ? 'border-[#7E1D5B] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <span className="tabular-nums">
              {isAdmin && adminPendingCount > 0
                ? `દુકાનદાર (${adminPendingCount})`
                : 'દુકાનદાર'}
            </span>
          </button>
        </nav>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="min-h-[42px] px-4 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">
            {totalCartItems > 0 ? `બેગ (${totalCartItems})` : 'ઓર્ડર બેગ'}
          </span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 pb-28 md:pb-14">
        {/* Real-time new incoming order alert banner for shopkeeper */}
        {isAdmin && incomingAlert && (
          <div
            role="alert"
            className="mb-6 p-4 sm:p-5 rounded-2xl bg-[#FBF2F7] border border-[#7E1D5B]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-soft-in"
          >
            <div className="flex items-start gap-3">
              <Bell className="w-5 h-5 text-[#7E1D5B] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                  નવો ઓર્ડર આવ્યો: {incomingAlert.tokenNumber} · {formatRupees(incomingAlert.totalAmount)}
                </p>
                <p className="text-xs sm:text-sm text-slate-700 mt-0.5">
                  {incomingAlert.customerName} · {incomingAlert.itemsSummary}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setView('admin');
                  setIncomingAlert(null);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#7E1D5B] text-white text-xs font-semibold hover:bg-[#631547] cursor-pointer"
              >
                ઓર્ડર જુઓ
              </button>
              <button
                type="button"
                onClick={() => setIncomingAlert(null)}
                className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
              >
                બંધ
              </button>
            </div>
          </div>
        )}

        {/* Token confirmation banner after order */}
        {lastPlacedToken && view === 'orders' && (
          <div className="mb-6 p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-bold text-emerald-950">
                  તમારો ઓર્ડર સફળતાપૂર્વક નોંધાઈ ગયો!
                </p>
                <p className="text-sm text-emerald-800 mt-0.5">
                  પિકઅપ ટોકન નંબર:{' '}
                  <strong className="tabular-nums">{lastPlacedToken}</strong> — કાઉન્ટર પર આ ટોકન બતાવશો.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastPlacedToken(null)}
              className="min-h-[40px] px-4 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-semibold cursor-pointer self-start sm:self-center"
            >
              સમજાયું
            </button>
          </div>
        )}

        {view === 'menu' && (
          <div className="space-y-10 animate-soft-in">
            {/* Hero Showcase */}
            <section className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-slate-200 rounded-3xl overflow-hidden">
              <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
                <p className="text-xs sm:text-sm font-medium text-[#7E1D5B]">
                  {shopConfig.isOpen ? 'ઓર્ડર ચાલુ છે' : 'હાલ ઓર્ડર બંધ છે'}
                  <span className="mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    અંદાજિત સમય: {shopConfig.estimatedWaitMinutes} મિનિટ
                  </span>
                </p>

                <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 leading-[1.2] text-balance">
                  તાજો આઈસ ડીશ ગોલા અને ઘટ્ટ લસ્સી, તરત પિકઅપ માટે
                </h1>

                <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-lg">
                  કોઈ લોગિનની જરૂર નથી — સીધું નીચેના મેનૂમાંથી તમારી પસંદગી ઉમેરો, નામ અને મોબાઈલ નંબર નાખો અને કાઉન્ટર પરથી પિકઅપ કરો.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="#menu-grid"
                    className="min-h-[48px] px-6 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] transition-colors inline-flex items-center justify-center whitespace-nowrap"
                  >
                    મેનૂમાંથી ઓર્ડર કરો
                  </a>
                  <button
                    type="button"
                    onClick={() => setView('orders')}
                    className="min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
                  >
                    મારા ટોકન જુઓ
                  </button>
                  <PWAInstallButton className="min-h-[48px]" label="એપ ડાઉનલોડ કરો" />
                </div>

                <p className="mt-7 pt-5 border-t border-slate-100 text-xs text-slate-500">
                  {shopConfig.shopHoursGu}
                  {shopConfig.contactPhone && (
                    <>
                      <span className="mx-2" aria-hidden="true">
                        ·
                      </span>
                      <span className="tabular-nums">{shopConfig.contactPhone}</span>
                    </>
                  )}
                </p>
              </div>

              <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-full bg-slate-100">
                <SmartImage
                  src={HERO_IMAGE_URL}
                  alt="યાદગાર સ્પેશિયલ ડીશ ગોલા"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </section>

            {/* Menu Section */}
            <section id="menu-grid" className="scroll-mt-24 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">અમારું મેનૂ</h2>
                  <p className="mt-1 text-sm text-slate-600 tabular-nums">
                    કુલ {visibleMenuItems.length} આઈટમ્સ · બધા ભાવ ₹ માં
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="મેનૂ કેટેગરી"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full"
                >
                  {(['all', 'stick', 'dish', 'lassi'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={selectedCategory === cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              {!shopConfig.isOpen && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                  હાલ દુકાનમાં ઓર્ડર સ્વીકારવાનું થોડા સમય માટે બંધ છે. કૃપા કરીને થોડી વાર પછી ફરી તપાસો.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleMenuItems.map((item) => (
                  <MenuCard
                    key={item.id}
                    item={item}
                    quantity={cart[item.id] || 0}
                    disabled={!shopConfig.isOpen}
                    onAdd={handleAddToCart}
                    onDecrement={handleDecrementCart}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {view === 'orders' && (
          <MyOrdersView
            orders={myOrders}
            loading={ordersLoading}
            shopContactPhone={shopConfig.contactPhone}
            onGoToMenu={() => setView('menu')}
          />
        )}

        {view === 'admin' && (
          isAdmin ? (
            <div className="space-y-6">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:text-rose-700 hover:border-rose-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>દુકાનદાર લોગઆઉટ ({user?.email})</span>
                </button>
              </div>
              <ShopkeeperDashboard
                orders={adminOrders}
                ordersLoading={adminOrdersLoading}
                menuItems={menuItems}
                shopConfig={shopConfig}
                soundEnabled={soundEnabled}
                notifPermission={notifPermission}
                notifHint={notifHint}
                onToggleSound={() => {
                  setSoundEnabled((prev) => {
                    const next = !prev;
                    if (next) playNewOrderChime();
                    return next;
                  });
                }}
                onEnableNotifications={() => void handleEnableNotifications()}
                onTestAlert={handleTestAlert}
                onConfigUpdated={setShopConfig}
                onMenuSynced={() => loadMenuAndConfig(true)}
              />
            </div>
          ) : (
            <section className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center animate-soft-in">
              <h2 className="text-xl font-bold text-slate-900">દુકાનદાર પેનલ</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                ગ્રાહકો માટે કોઈ લોગિન નથી. માત્ર બધા ઓર્ડર, ભાવ અને બ્લોકલિસ્ટ મેનેજ કરવા માટે દુકાનદાર એકાઉન્ટ ({ADMIN_OWNER_EMAIL}) થી ખોલો.
              </p>
              <button
                type="button"
                disabled={adminLoginBusy}
                onClick={() => void handleAdminSignIn()}
                className="mt-6 w-full min-h-[48px] px-6 rounded-xl bg-[#7E1D5B] text-white text-sm font-semibold hover:bg-[#631547] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {adminLoginBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>ખુલી રહ્યું છે...</span>
                  </>
                ) : (
                  <span>દુકાનદાર પેનલ ખોલો</span>
                )}
              </button>
              {user && !isAdmin && (
                <p className="mt-3 text-xs text-rose-700">
                  આ એકાઉન્ટ ({user.email}) દુકાનદાર તરીકે અધિકૃત નથી.
                </p>
              )}
              {adminLoginError && (
                <p className="mt-3 text-xs text-rose-700">{adminLoginError}</p>
              )}
            </section>
          )
        )}
      </main>

      {/* Footer */}
      <footer className="hidden md:block border-t border-slate-200 bg-white px-6 lg:px-10 py-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            {SHOP_NAME_GU} · {shopConfig.addressGu} · {shopConfig.shopHoursGu}
          </p>
          <p>સેલ્ફ-પિકઅપ · લોગિન વગર ઝડપી ઓર્ડર</p>
        </div>
      </footer>

      {/* Compact Mobile Bottom Navigation */}
      <nav
        aria-label="મોબાઈલ નેવિગેશન"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => setView('menu')}
          className={`flex items-center justify-center text-xs font-semibold cursor-pointer ${
            view === 'menu' ? 'text-[#7E1D5B]' : 'text-slate-600'
          }`}
        >
          મેનૂ
        </button>
        <button
          type="button"
          onClick={() => setView('orders')}
          className={`flex items-center justify-center text-xs font-semibold cursor-pointer ${
            view === 'orders' ? 'text-[#7E1D5B]' : 'text-slate-600'
          }`}
        >
          મારા ઓર્ડર
        </button>
        <button
          type="button"
          onClick={() => setView('admin')}
          className={`flex items-center justify-center text-xs font-semibold cursor-pointer tabular-nums ${
            view === 'admin' ? 'text-[#7E1D5B]' : 'text-slate-600'
          }`}
        >
          {isAdmin && adminPendingCount > 0 ? `ઓર્ડર (${adminPendingCount})` : 'દુકાનદાર'}
        </button>
      </nav>

      {/* Cart Slide-over / Bottom Sheet */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        entries={cartEntries}
        defaultName={profileName}
        defaultPhone={profilePhone}
        shopOpen={shopConfig.isOpen}
        activePendingCount={activePendingCount}
        isAdmin={isAdmin}
        onIncrement={(itemId) => {
          const item = menuItems.find((m) => m.id === itemId);
          if (item) handleAddToCart(item);
        }}
        onDecrement={handleDecrementCart}
        onClear={() => setCart({})}
        onSubmitOrder={handleSubmitOrder}
      />

      {/* Non-intrusive desktop summary when cart has items while browsing menu */}
      {totalCartItems > 0 && view === 'menu' && !cartOpen && (
        <div className="hidden md:flex fixed bottom-6 right-8 z-30">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="min-h-[52px] px-6 rounded-2xl bg-[#7E1D5B] text-white shadow-lg shadow-[#7E1D5B]/25 hover:bg-[#631547] transition-all flex items-center gap-4 cursor-pointer"
          >
            <span className="text-sm font-semibold tabular-nums">
              {totalCartItems} આઈટમ · {formatRupees(totalCartAmount)}
            </span>
            <span className="text-sm font-bold border-l border-white/25 pl-4">
              ઓર્ડર આપો
            </span>
          </button>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
