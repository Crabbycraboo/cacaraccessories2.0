import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { CATEGORIES, COMPAT_PRESETS } from '../lib/config.js';
import { margin, php, tags } from '../lib/format.js';
import ImageUploader from './ImageUploader.jsx';
import { Field, Modal, Spinner, useToast } from './ui.jsx';

const blankVariant = () => ({
  key: crypto.randomUUID(),
  id: null,
  sku: '',
  variant_name: 'Standard',
  cost_price: '',
  selling_price: '',
  stock_qty: 0,
  low_stock_threshold: 5,
});

export default function ProductModal({ product, suppliers, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(product);

  const [form, setForm] = useState({
    name: product?.name ?? '',
    category: product?.category ?? CATEGORIES[0],
    vehicle_compatibility: product?.vehicle_compatibility ?? 'Universal',
    description: product?.description ?? '',
    supplier_id: product?.supplier_id ?? '',
  });
  const [img, setImg] = useState({ file: null, removed: false });
  const [variants, setVariants] = useState(
    product?.variants?.length ? product.variants.map((v) => ({ ...v, key: v.id })) : [blankVariant()],
  );
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setVar = (key, k, val) => setVariants((l) => l.map((v) => (v.key === key ? { ...v, [k]: val } : v)));

  const compat = tags(form.vehicle_compatibility);
  const toggleCompat = (t) => {
    const next = compat.some((c) => c.toLowerCase() === t.toLowerCase())
      ? compat.filter((c) => c.toLowerCase() !== t.toLowerCase())
      : [...compat, t];
    setForm((f) => ({ ...f, vehicle_compatibility: next.join(', ') }));
  };

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) return toast('Enter a product name.', 'error');
    setBusy(true);
    try {
      await api.saveProduct(
        {
          id: product?.id,
          ...form,
          supplier_id: form.supplier_id || null,
          remove_image: img.removed,
          variants: variants.map(({ key, created_at, product_id, ...v }) => v),
        },
        img.file,
      );
      toast(editing ? 'Product updated.' : 'Product added.');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      onClose={busy ? () => {} : onClose}
      size="xl"
      title={editing ? 'Edit product' : 'Add product'}
      subtitle={editing ? product.name : 'One product can have several variants, each with its own price and stock.'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button form="product-form" className="btn-primary min-w-32" disabled={busy}>
            {busy ? <Spinner /> : editing ? 'Save changes' : 'Add product'}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <ImageUploader existingUrl={product?.image_url} value={img} onChange={setImg} />

        <div className="space-y-4">
          <Field label="Product name">
            <input className="input" value={form.name} onChange={set('name')} placeholder="e.g. LED headlight bulb H4" required />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <select className="input" value={form.category} onChange={set('category')}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Supplier">
              <select className="input" value={form.supplier_id} onChange={set('supplier_id')}>
                <option value="">No supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.platform_or_source})</option>)}
              </select>
            </Field>
          </div>

          <div>
            <Field label="Vehicle compatibility" hint="Separate models with commas, or tap a shortcut.">
              <input className="input" value={form.vehicle_compatibility} onChange={set('vehicle_compatibility')} placeholder="Universal, Montero, Vios" />
            </Field>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COMPAT_PRESETS.map((t) => {
                const on = compat.some((c) => c.toLowerCase() === t.toLowerCase());
                return (
                  <button type="button" key={t} onClick={() => toggleCompat(t)} className={`chip transition ${on ? 'border-beam-500 bg-beam-500/15 text-beam-300' : 'hover:border-ink-400'}`}>
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="Description (used in Facebook posts)">
            <textarea className="input min-h-20" value={form.description} onChange={set('description')} placeholder="Short selling points, material, warranty…" />
          </Field>
        </div>

        {/* ---- variants ---- */}
        <section className="lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Variants</h3>
            <button type="button" className="btn-ghost" onClick={() => setVariants((l) => [...l, blankVariant()])}>
              <Plus size={16} /> Add variant
            </button>
          </div>

          <div className="space-y-3">
            {variants.map((v, i) => {
              const m = margin(v.cost_price, v.selling_price);
              return (
                <div key={v.key} className="rounded-xl border border-ink-600 bg-ink-900/70 p-3">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
                    <Field label="Variant name" className="col-span-2">
                      <input className="input" value={v.variant_name} onChange={(e) => setVar(v.key, 'variant_name', e.target.value)} placeholder="Standard, H4 socket, Large…" />
                    </Field>
                    <Field label="SKU" className="col-span-2">
                      <input className="input" value={v.sku ?? ''} onChange={(e) => setVar(v.key, 'sku', e.target.value)} placeholder="Optional" />
                    </Field>
                    <Field label="Cost (₱)">
                      <input type="number" min="0" step="0.01" inputMode="decimal" className="input" value={v.cost_price} onChange={(e) => setVar(v.key, 'cost_price', e.target.value)} required />
                    </Field>
                    <Field label="Selling price (₱)">
                      <input type="number" min="0" step="0.01" inputMode="decimal" className="input" value={v.selling_price} onChange={(e) => setVar(v.key, 'selling_price', e.target.value)} required />
                    </Field>
                    <Field label="Stock">
                      <input type="number" min="0" step="1" inputMode="numeric" className="input" value={v.stock_qty} onChange={(e) => setVar(v.key, 'stock_qty', e.target.value)} required />
                    </Field>
                    <Field label="Low-stock at">
                      <input type="number" min="0" step="1" inputMode="numeric" className="input" value={v.low_stock_threshold} onChange={(e) => setVar(v.key, 'low_stock_threshold', e.target.value)} required />
                    </Field>
                    <div className="col-span-2 flex items-end justify-between gap-3 md:col-span-4">
                      <p className="pb-2 text-sm text-zinc-400">
                        Profit per unit:{' '}
                        <span className={m.amount < 0 ? 'font-semibold text-red-400' : 'font-semibold text-emerald-400'}>
                          {php(m.amount)} ({m.pct.toFixed(1)}%)
                        </span>
                      </p>
                      <button type="button" className="btn-danger" disabled={variants.length === 1} onClick={() => setVariants((l) => l.filter((x) => x.key !== v.key))} aria-label={`Remove variant ${i + 1}`}>
                        <Trash2 size={15} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </form>
    </Modal>
  );
}
