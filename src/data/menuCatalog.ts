import type { MenuCategory, MenuItemRecord, OrderStatus, ShopConfig } from '../types';

export const SHOP_NAME_GU = 'યાદગાર આઈસ ડીશ ગોલા';
export const ADMIN_OWNER_EMAIL = 'mohammadgaldhera77@gmail.com';

export const HERO_IMAGE_URL = '/src/assets/images/hero_yadgar_gola_1797698918593.jpg';

export const DEFAULT_MENU_ITEMS: MenuItemRecord[] = [
  {
    id: 'stick-gola',
    nameGu: 'સ્ટિક ગોલા',
    descriptionGu: 'તાજો છીણેલો બરફ અને તમારી પસંદના રંગીન શરબત સાથે.',
    category: 'stick',
    price: 30,
    imageUrl: '/src/assets/images/stick_gola_1797698919138.jpg',
    available: true,
    sortOrder: 1,
    noteGu: 'ક્લાસિક સ્ટિક',
  },
  {
    id: 'special-stick-gola',
    nameGu: 'સ્પેશિયલ સ્ટિક ગોલા (આઈસ્ક્રીમ સાથે)',
    descriptionGu: 'રંગીન શરબત, ઘટ્ટ મલાઈ અને ઉપર તાજો આઈસ્ક્રીમ સ્કૂપ.',
    category: 'stick',
    price: 40,
    imageUrl: '/src/assets/images/special_stick_gola_1797698918756.jpg',
    available: true,
    sortOrder: 2,
    noteGu: 'આઈસ્ક્રીમ સાથે',
  },
  {
    id: 'dish-gola-no-nuts',
    nameGu: 'ડીશ ગોલા (કાજુ-બદામ વગર)',
    descriptionGu: 'પોચો બરફ, મનપસંદ શરબત અને મલાઈનું હળવું ડ્રિઝલ.',
    category: 'dish',
    price: 50,
    imageUrl: '/src/assets/images/dish_gola_simple_1797698919086.jpg',
    available: true,
    sortOrder: 3,
    noteGu: 'કાજુ-બદામ વગર',
  },
  {
    id: 'special-dish-gola-double',
    nameGu: 'સ્પેશિયલ ડીશ ગોલા (ડબલ આઈસ્ક્રીમ)',
    descriptionGu: 'ડબલ આઈસ્ક્રીમ સ્કૂપ, મલાઈ, ડ્રાયફ્રૂટ્સ અને ચેરી ટોપિંગ.',
    category: 'dish',
    price: 80,
    imageUrl: '/src/assets/images/special_dish_gola_double_1797698920828.jpg',
    available: true,
    sortOrder: 4,
    noteGu: 'ડબલ આઈસ્ક્રીમ',
  },
  {
    id: 'yadgar-special-dish-gola',
    nameGu: 'યાદગાર સ્પેશિયલ ડીશ ગોલા (ત્રણ આઈસ્ક્રીમ)',
    descriptionGu: 'અમારી ખાસ સિગ્નેચર ડીશ — ત્રણ આઈસ્ક્રીમ સ્કૂપ, રબડી અને ભરપૂર ડ્રાયફ્રૂટ્સ.',
    category: 'dish',
    price: 120,
    imageUrl: '/src/assets/images/hero_yadgar_gola_1797698918593.jpg',
    available: true,
    sortOrder: 5,
    noteGu: 'ત્રણ આઈસ્ક્રીમ · ખાસ પસંદ',
  },
  {
    id: 'sadi-lassi',
    nameGu: 'સાદી લસ્સી',
    descriptionGu: 'ઘટ્ટ, ઠંડી અને મીઠી તાજા દહીંમાંથી બનેલી પરંપરાગત લસ્સી.',
    category: 'lassi',
    price: 40,
    imageUrl: '/src/assets/images/lassi_royal_kulhad_1797698921807.jpg',
    available: true,
    sortOrder: 6,
    noteGu: 'તાજું દહીં',
  },
  {
    id: 'special-lassi',
    nameGu: 'સ્પેશિયલ લસ્સી',
    descriptionGu: 'ઘટ્ટ મલાઈ, કેસર, પિસ્તા અને બદામની કતરણ સાથે ઠંડી લસ્સી.',
    category: 'lassi',
    price: 70,
    imageUrl: '/src/assets/images/lassi_royal_kulhad_1797698921807.jpg',
    available: true,
    sortOrder: 7,
    noteGu: 'કેસર · ડ્રાયફ્રૂટ',
  },
  {
    id: 'yadgar-special-lassi',
    nameGu: 'યાદગાર સ્પેશિયલ લસ્સી (આઈસ્ક્રીમ વગર)',
    descriptionGu: 'એક્સ્ટ્રા ઘટ્ટ મલાઈ, કેસર અને ભરપૂર કાજુ-બદામ-પિસ્તા સાથે.',
    category: 'lassi',
    price: 100,
    imageUrl: '/src/assets/images/lassi_royal_kulhad_1797698921807.jpg',
    available: true,
    sortOrder: 8,
    noteGu: 'આઈસ્ક્રીમ વગર · સ્પેશિયલ',
  },
];

export const CATEGORY_LABELS: Record<'all' | MenuCategory, string> = {
  all: 'બધું મેનૂ',
  stick: 'સ્ટિક ગોલા',
  dish: 'ડીશ ગોલા',
  lassi: 'લસ્સી',
};

export const FLAVOUR_OPTIONS = [
  'કાલા ખટ્ટા',
  'રોઝ',
  'ઓરેન્જ',
  'ખસ',
  'મેંગો',
  'કાચી કેરી',
  'ચોકલેટ',
];

export const PICKUP_SLOTS = [
  'હમણાં (૧૦-૧૫ મિનિટ)',
  '૧૫-૩૦ મિનિટમાં',
  '૩૦-૪૫ મિનિટમાં',
  '૧ કલાક પછી',
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; helper: string; colorClass: string }
> = {
  pending: {
    label: 'ઓર્ડર મળ્યો',
    helper: 'દુકાનદાર ઓર્ડર જોઈ રહ્યા છે',
    colorClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  preparing: {
    label: 'બની રહ્યો છે',
    helper: 'તમારો ગોલા / લસ્સી તૈયાર થઈ રહ્યો છે',
    colorClass: 'text-sky-800 bg-sky-50 border-sky-200',
  },
  ready: {
    label: 'પિકઅપ માટે તૈયાર',
    helper: 'કાઉન્ટર પર ટોકન બતાવીને લઈ જાઓ',
    colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  completed: {
    label: 'પૂર્ણ થયું',
    helper: 'પિકઅપ થઈ ગયું છે, આભાર!',
    colorClass: 'text-slate-700 bg-slate-100 border-slate-200',
  },
  cancelled: {
    label: 'રદ કર્યું',
    helper: 'આ ઓર્ડર રદ કરવામાં આવ્યો છે',
    colorClass: 'text-rose-800 bg-rose-50 border-rose-200',
  },
};

export const DEFAULT_SHOP_CONFIG: ShopConfig = {
  isOpen: true,
  estimatedWaitMinutes: 15,
  shopHoursGu: 'સાંજે ૪:૦૦ થી રાત્રે ૧૧:૩૦ સુધી',
  addressGu: 'યાદગાર આઈસ ડીશ ગોલા — સેલ્ફ-પિકઅપ કાઉન્ટર',
  contactPhone: '',
};
