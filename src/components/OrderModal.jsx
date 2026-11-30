import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { api } from '../lib/api.js';
import { PAYMENT_STATUSES } from '../lib/config.js';
import { php } from '../lib/format.js';
import { Field, Modal, Spinner, useToast } from './ui.jsx';

export default function OrderModal({ products, initialVariantId, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    customer_name: '',
    fb_profile_link: '',
    variant_id: initialVariantId || '',
    quantity: 1,
    payment_status: 'Reserved',
  });
  const [busy, setBusy] = useState(false);

  const variant = useMemo(
    () => products.flatMap((p) => p.variants.map((v) => ({ ...v, product: p }))).find((v) => v.id === form.variant_id),
    [products, form.variant_id],
  );
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const qty = Math.max(1, Number(form.quantity) || 1);
  const tooMany = variant && qty > variant.stock_qty;

  async function submit(e) {
    e.preventDefault();
    if (!variant) return toast('Choose a product variant.', 'error');
    setBusy(true);
    try {
      await api.logOrder({ ...form, quantity: qty });
      toast('Order logged. Stock updated.');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      onClose={busy ? () => {} : onClose}
      size="md"
      title="Log Facebook order"
      subtitle="Stock is deducted as soon as you save."
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button form="order-form" className="btn-primary min-w-32" disabled={busy || !variant || tooMany}>
            {busy ? <Spinner /> : 'Log order'}
          </button>
        </>
      }
    >
      <form id="order-form" onSubmit={submit} className="space-y-4">
        <Field label="Customer name">
          <input className="input" value={form.customer_name} onChange={set('customer_name')} required autoFocus />
        </Field>
        <Field label="Facebook profile link (optional)">
          <input className="input" type="url" value={form.fb_profile_link} onChange={set('fb_profile_link')} placeholder="https://facebook.com/…" />
        </Field>

        <Field label="Product and variant">
          <select className="input" value={form.variant_id} onChange={set('variant_id')} required>
            <option value="">Choose…</option>
            {products.map((p) => (
              <optgroup key={p.id} label={p.name}>
                {p.variants.map((v) => (
                  <option key={v.id} value={v.id} disabled={v.stock_qty <= 0}>
                    {v.variant_name} · {php(v.selling_price)} · {v.stock_qty > 0 ? `${v.stock_qty} in stock` : 'sold out'}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="label">Quantity</span>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-icon" onClick={() => setForm((f) => ({ ...f, quantity: Math.max(1, qty - 1) }))} aria-label="Decrease quantity"><Minus size={16} /></button>
              <input type="number" min="1" className="input text-center" value={form.quantity} onChange={set('quantity')} />
              <button type="button" className="btn-icon" onClick={() => setForm((f) => ({ ...f, quantity: qty + 1 }))} aria-label="Increase quantity"><Plus size={16} /></button>
            </div>
          </div>
          <Field label="Payment status">
            <select className="input" value={form.payment_status} onChange={set('payment_status')}>
              {PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>

        {variant && (
          <div className={`rounded-lg border px-3 py-2.5 text-sm ${tooMany ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-ink-500 bg-ink-900 text-zinc-300'}`}>
            {tooMany ? (
              <>Only {variant.stock_qty} left in stock.</>
            ) : (
              <>
                Total: <span className="font-display text-xl font-semibold text-white">{php(variant.selling_price * qty)}</span>
                <span className="text-zinc-400"> · {variant.stock_qty - qty} left after this order</span>
              </>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
