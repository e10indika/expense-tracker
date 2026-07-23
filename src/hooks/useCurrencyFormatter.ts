import { useMemo } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { formatCurrency } from '@/utils/currency';
import { DEFAULT_SETTINGS } from '@/models/settings';

export function useCurrencyFormatter(): (amount: number) => string {
  const { data } = useSettings();
  const currency = data?.currency ?? DEFAULT_SETTINGS.currency;
  const decimals = data?.decimalPrecision ?? DEFAULT_SETTINGS.decimalPrecision;

  return useMemo(
    () => (amount: number) => formatCurrency(amount, { currency, decimals }),
    [currency, decimals],
  );
}
