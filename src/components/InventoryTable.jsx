import { useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, Minus, Package, Pencil, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { CATEGORIES } from '../lib/config.js';
import { buildFbPost, copyText } from '../lib/fbPost.js';
import { isLow, margin, num, php, tags } from '../lib/format.js';
import { Empty, useToast } from './ui.jsx';

export default function InventoryTable({ products, suppliers, onEdit, onSell, onAdjust, onChanged, onAdd }) {
  const toast = useToast();
  const [open, setOpen] = useState(() => new Set());
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [copied, setCopied] = useState(null);

  const supplierById = useMemo(() => Object.fromEntries(suppliers.map((s) => [s.id, s])), [suppliers]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => {
      if (cat !== 'All' && p.category !== cat) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        (p.vehicle_compatibility || '').toLowerCase().includes(term) ||
        p.variants.some((v) => (v.sku || '').toLowerCase().includes(term) || v.variant_name.toLowerCase().includes(term))
      );
    });
  }, [products, q, cat]);

  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  async function copyPost(p) {
    const ok = await copyText(buildFbPost(p));
    if (!ok) return toast('Could not copy. Your browser blocked clipboard access.', 'error');
    setCopied(p.id);
    toast('Facebook post copied. Paste it into your page.');
    setTimeout(() => setCopied((c) => (c === p.id ? null : c)), 2000);
  }

  async function remove(p) {
    if (!confirm(`Delete "${p.name}" and all its variants? Past orders are kept. This cannot be undone.`)) return;
    try {
      await api.deleteProduct(p.id);
      toast('Product deleted.');
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  if (products.length === 0) {
    return (
      <Empty icon={Package} title="No products yet">
        Add your first product with its photo and variants.
        <span className="mt-4 block"><button className="btn-primary" onClick={onAdd}><Plus size={16} /> Add product</button></span>
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input className="input pl-9" placeholder="Search name, vehicle, SKU or variant" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {['All', ...CATEGORIES].map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip shrink-0 px-3 py-1.5 text-sm transition ${cat === c ? 'border-beam-500 bg-beam-500/15 text-beam-300' : 'hover:border-ink-400'}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 && <Empty title="No matches">Try a different search or category.</Empty>}

      <div className="space-y-3">
        {rows.map((p) => {
          const isOpen = open.has(p.id);
          const total = p.variants.reduce((n, v) => n + v.stock_qty, 0);
          const lowCount = p.variants.filter(isLow).length;
          const supplier = supplierById[p.supplier_id];
          return (
            <article key={p.id} className="panel overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
                <button onClick={() => toggle(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} variants of ${p.name}`}>
                  <ChevronDown size={18} className={`shrink-0 text-zinc-400 transition-transform ${isOpen ? '' : '-rotate-90'}`} />
                  {p.image_url ? (
                    <img src={p.image_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg bg-ink-900 object-cover" />
                  ) : (
                    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-ink-900 text-ink-400"><Package size={22} /></span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-white">{p.name}</p>
                    <p className="text-sm text-zinc-400">{p.category}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {tags(p.vehicle_compatibility).map((t) => <span key={t} className="chip">{t}</span>)}
                      {supplier && <span className="chip border-beam-500/40 text-beam-300">{supplier.name}</span>}
                    </div>
                  </div>
                </button>

                <div className="ml-auto flex items-center gap-3 sm:ml-0">
                  <div className="min-w-16 text-right">
                    <p className="font-display text-2xl font-semibold leading-none text-white">{num(total)}</p>
                    <p className="mt-1 text-xs text-zinc-400">in stock</p>
                    {lowCount > 0 && <p className="mt-1 text-xs font-semibold text-amber-300">{lowCount} low</p>}
                  </div>
                  <div className="flex gap-1.5">
                    <button className="btn-icon" onClick={() => copyPost(p)} title="Copy Facebook post" aria-label={`Copy Facebook post for ${p.name}`}>
                      {copied === p.id ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                    </button>
                    <button className="btn-icon" onClick={() => onSell(p.variants.find((v) => v.stock_qty > 0)?.id ?? null)} title="Log order" aria-label={`Log order for ${p.name}`}>
                      <ShoppingCart size={16} />
                    </button>
                    <button className="btn-icon" onClick={() => onEdit(p)} title="Edit" aria-label={`Edit ${p.name}`}><Pencil size={16} /></button>
                    <button className="btn-icon hover:text-red-300" onClick={() => remove(p)} title="Delete" aria-label={`Delete ${p.name}`}><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-ink-600 bg-ink-900/60">
                  <div className="hidden grid-cols-[1.4fr_1fr_1fr_1.2fr_1.3fr_auto] gap-3 px-4 py-2 text-xs text-ink-400 md:grid">
                    <span>Variant / SKU</span><span>Cost</span><span>Selling</span><span>Profit</span><span>Stock</span><span />
                  </div>
                  {p.variants.map((v) => {
                    const m = margin(v.cost_price, v.selling_price);
                    const low = isLow(v);
                    return (
                      <div key={v.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-2 border-t border-ink-700 px-4 py-3 md:grid-cols-[1.4fr_1fr_1fr_1.2fr_1.3fr_auto]">
                        <div className="col-span-2 md:col-span-1">
                          <p className="font-medium text-white">{v.variant_name}</p>
                          <p className="text-xs text-zinc-400">{v.sku || 'No SKU'}</p>
                        </div>
                        <p className="text-sm"><span className="mr-1 text-xs text-ink-400 md:hidden">Cost</span>{php(v.cost_price)}</p>
                        <p className="text-sm text-white"><span className="mr-1 text-xs text-ink-400 md:hidden">Sell</span>{php(v.selling_price)}</p>
                        <p className={`text-sm font-semibold ${m.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                          {php(m.amount)} <span className="font-normal opacity-80">({m.pct.toFixed(1)}%)</span>
                        </p>
                        <div className="flex items-center gap-2">
                          <button className="btn-icon h-8 w-8" onClick={() => onAdjust(v.id, -1)} disabled={v.stock_qty <= 0} aria-label="Remove one from stock"><Minus size={14} /></button>
                          <span className={`min-w-9 text-center font-display text-xl font-semibold ${v.stock_qty === 0 ? 'text-red-400' : low ? 'text-amber-300' : 'text-white'}`}>{v.stock_qty}</span>
                          <button className="btn-icon h-8 w-8" onClick={() => onAdjust(v.id, 1)} aria-label="Add one to stock"><Plus size={14} /></button>
                        </div>
                        <div className="col-span-2 flex justify-end md:col-span-1">
                          <button className="btn-ghost px-2.5 py-1.5" onClick={() => onSell(v.id)} disabled={v.stock_qty <= 0}><ShoppingCart size={14} /> Sell</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
