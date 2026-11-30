export function php(value) {
  const n = Number(value) || 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export const num = (n) => new Intl.NumberFormat('en-PH').format(Number(n) || 0);

/** Profit per unit in PHP and as a % of selling price. */
export function margin(cost, sell) {
  const c = Number(cost) || 0;
  const s = Number(sell) || 0;
  const amount = s - c;
  return { amount, pct: s > 0 ? (amount / s) * 100 : 0 };
}

export const shortDate = (iso) =>
  new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const tags = (s) => (s || '').split(',').map((t) => t.trim()).filter(Boolean);

export const isLow = (v) => v.stock_qty <= v.low_stock_threshold;
