/** Shows cents whenever the amount has them (Shopify prices like 39.95 must never be rounded). */
export function formatMoney(amount: string, currencyCode: string) {
  const n = Number.parseFloat(amount);
  if (Number.isNaN(n)) return amount;
  const whole = Number.isInteger(n);
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(n);
}
