export interface CurrencyFormatOptions {
  currency: string;
  decimals: number;
}

export function formatCurrency(amount: number, opts: CurrencyFormatOptions): string {
  const { currency, decimals } = opts;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(decimals)}`;
  }
}
