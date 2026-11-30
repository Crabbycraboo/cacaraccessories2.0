import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useToast } from '../components/ui.jsx';

const byCreated = (a, b) => new Date(a.created_at) - new Date(b.created_at);
const normalize = (d) => ({
  ...d,
  products: d.products.map((p) => ({ ...p, variants: [...(p.variants || [])].sort(byCreated) })),
});

export function useInventory() {
  const toast = useToast();
  const [data, setData] = useState({ products: [], suppliers: [], orders: [] });
  const [loading, setLoading] = useState(true);
  const dataRef = useRef(data);
  dataRef.current = data;

  const refresh = useCallback(async () => {
    try {
      setData(normalize(await api.bootstrap()));
    } catch (e) {
      if (e.status !== 401) toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Instant +/- : update the UI first, then confirm with the server. */
  const adjustStock = useCallback(
    async (variantId, delta) => {
      const patch = (fn) =>
        setData((d) => ({
          ...d,
          products: d.products.map((p) => ({
            ...p,
            variants: p.variants.map((v) => (v.id === variantId ? fn(v) : v)),
          })),
        }));
      const current = dataRef.current.products.flatMap((p) => p.variants).find((v) => v.id === variantId);
      if (!current || current.stock_qty + delta < 0) return;
      patch((v) => ({ ...v, stock_qty: v.stock_qty + delta }));
      try {
        const { stock_qty } = await api.adjustStock(variantId, delta);
        patch((v) => ({ ...v, stock_qty }));
      } catch (e) {
        toast(e.message, 'error');
        refresh();
      }
    },
    [refresh, toast],
  );

  return { ...data, loading, refresh, adjustStock };
}
