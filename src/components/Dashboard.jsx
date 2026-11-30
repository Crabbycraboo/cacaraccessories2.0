import { useMemo } from 'react';
import { AlertTriangle, Boxes, Clock, Package, Phone, TrendingUp, Wallet } from 'lucide-react';
import { isLow, num, php } from '../lib/format.js';
import { Empty } from './ui.jsx';

function Kpi({ icon: Icon, label, value, note }) {
  return (
    <div className="panel relative overflow-hidden p-4">
      <div className="flex items-center gap-2 text-sm text-zinc-400">
        <Icon size={16} className="text-beam-400" /> {label}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold tracking-wide text-white sm:text-4xl">{value}</p>
      {note && <p className="mt-1 text-xs text-ink-400">{note}</p>}
    </div>
  );
}

export default function Dashboard({ products, suppliers, onEdit }) {
  const supplierById = useMemo(() => Object.fromEntries(suppliers.map((s) => [s.id, s])), [suppliers]);

  const k = useMemo(() => {
    let cost = 0, revenue = 0, units = 0, variants = 0;
    for (const p of products) for (const v of p.variants) {
      cost += v.cost_price * v.stock_qty;
      revenue += v.selling_price * v.stock_qty;
      units += v.stock_qty;
      variants += 1;
    }
    return { cost, revenue, units, variants };
  }, [products]);

  const low = useMemo(
    () =>
      products
        .flatMap((p) => p.variants.filter(isLow).map((v) => ({ ...v, product: p, supplier: supplierById[p.supplier_id] })))
        .sort((a, b) => a.stock_qty - b.stock_qty),
    [products, supplierById],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Package} label="Unique products" value={num(products.length)} note={`${num(k.variants)} variants · ${num(k.units)} units`} />
        <Kpi icon={Wallet} label="Stock value (cost)" value={php(k.cost)} note="Cost price × stock" />
        <Kpi icon={TrendingUp} label="Projected revenue" value={php(k.revenue)} note={`If all stock sells · profit ${php(k.revenue - k.cost)}`} />
        <Kpi icon={AlertTriangle} label="Needs reordering" value={num(low.length)} note={low.length ? 'Variants at or below their limit' : 'All stocked up'} />
      </div>

      <section>
        <h2 className="mb-3 text-2xl font-semibold">Low stock</h2>
        {low.length === 0 ? (
          <Empty icon={Boxes} title="Nothing to reorder">Variants show up here when stock falls to their low-stock level.</Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {low.map((v) => (
              <button key={v.id} onClick={() => onEdit(v.product)} className="panel group flex gap-3 p-3 text-left transition hover:border-ink-400">
                {v.product.image_url ? (
                  <img src={v.product.image_url} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-ink-900 object-cover" />
                ) : (
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-ink-900 text-ink-400"><Package size={22} /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white">{v.product.name}</p>
                  <p className="truncate text-sm text-zinc-400">{v.variant_name}{v.sku ? ` · ${v.sku}` : ''}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className={`rounded-md px-1.5 py-0.5 font-semibold ${v.stock_qty === 0 ? 'bg-red-500/15 text-red-300' : 'bg-amber-400/15 text-amber-300'}`}>
                      {v.stock_qty === 0 ? 'Out of stock' : `${v.stock_qty} left`} (reorder at {v.low_stock_threshold})
                    </span>
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-zinc-400">
                    {v.supplier ? (
                      <>
                        <span className="text-zinc-200">{v.supplier.name}</span>
                        <span>{v.supplier.platform_or_source}</span>
                        {v.supplier.lead_time_days != null && <span className="inline-flex items-center gap-1"><Clock size={11} />{v.supplier.lead_time_days}d lead</span>}
                        {v.supplier.contact_info && <span className="inline-flex items-center gap-1"><Phone size={11} />{v.supplier.contact_info}</span>}
                      </>
                    ) : (
                      <span>No supplier linked</span>
                    )}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
