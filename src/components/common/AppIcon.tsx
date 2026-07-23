import type { IconType } from 'react-icons';
import {
  MdRestaurant,
  MdLocalGroceryStore,
  MdBolt,
  MdHome,
  MdReceiptLong,
  MdDirectionsCar,
  MdFlight,
  MdShoppingBag,
  MdMovie,
  MdHealthAndSafety,
  MdSchool,
  MdTrendingUp,
  MdSavings,
  MdSubscriptions,
  MdCategory,
  MdPayments,
  MdCreditCard,
  MdCreditScore,
  MdAccountBalance,
  MdAccountBalanceWallet,
} from 'react-icons/md';
import { FaApplePay, FaGooglePay, FaPaypal, FaBitcoin } from 'react-icons/fa6';
import { CATEGORY_ICON_KEYS, PAYMENT_ICON_KEYS } from '@/constants/icons';

const ICON_MAP: Record<string, IconType> = {
  // Categories
  restaurant: MdRestaurant,
  grocery: MdLocalGroceryStore,
  bolt: MdBolt,
  home: MdHome,
  receipt: MdReceiptLong,
  car: MdDirectionsCar,
  flight: MdFlight,
  'shopping-bag': MdShoppingBag,
  movie: MdMovie,
  health: MdHealthAndSafety,
  school: MdSchool,
  'trending-up': MdTrendingUp,
  savings: MdSavings,
  subscriptions: MdSubscriptions,
  category: MdCategory,
  // Payment methods
  cash: MdPayments,
  'credit-card': MdCreditCard,
  'debit-card': MdCreditScore,
  apple: FaApplePay,
  google: FaGooglePay,
  bank: MdAccountBalance,
  paypal: FaPaypal,
  crypto: FaBitcoin,
  wallet: MdAccountBalanceWallet,
};

const FALLBACK_ICON: IconType = MdCategory;

export const AVAILABLE_ICON_KEYS: readonly string[] = [
  ...CATEGORY_ICON_KEYS,
  ...PAYMENT_ICON_KEYS,
];

interface AppIconProps {
  iconKey: string;
  size?: number;
  color?: string;
}

export function AppIcon({ iconKey, size = 20, color }: AppIconProps) {
  const IconComponent = ICON_MAP[iconKey] ?? FALLBACK_ICON;
  return <IconComponent size={size} color={color} aria-hidden />;
}
