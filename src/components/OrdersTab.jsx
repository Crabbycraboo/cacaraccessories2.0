import { ExternalLink, Receipt, Undo2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { PAYMENT_STATUSES } from '../lib/config.js';
import { php, shortDate } from '../lib/format.js';
import { Empty, useToast } from './ui.jsx';

const tone = {
  Reserved: 'text-amber-300',
  Paid: 'text-emerald-300',
  COD: 'text-beam-300',
  Delivered: 'text-zinc-300',
};

export default function OrdersTab({ orders, onChanged, onNew }) {
  const toast = useToast();

  async function setStatus(o, status) {
    try {
      await api.updateOrder(o.id, status);
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function cancel(o) {
    if (!confirm(`Cancel ${o.customer_name}'s order and return ${o.quantity} unit(s) to stock?`)) return;
    try {
      await api.cancelOrder(o.id);
      toast('Order cancelled. Stock restored.');
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Orders</h2>
        <button className="btn-primary" onClick={onNew}>Log order</button>
      </div>

      {orders.length === 0 ? (
        <Empty icon={Receipt} title="No orders yet">Log an order when a Facebook customer commits. Stock updates automatically.</Empty>
      ) : (
        <div className="space-y-2">
          {orders.map((o) => (
            <article key={o.id} className="panel flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex items-center gap-2 font-semibold text-white">
                  {o.customer_name}
                  {o.fb_profile_link && (
                    <a href={o.fb_profile_link} target="_blank" rel="noopener noreferrer" className="text-beam-400 hover:text-beam-300" aria-label="Open Facebook profile"><ExternalLink size={14} /></a>
                  )}
                </p>
                <p className="truncate text-sm text-zinc-400">{o.item_label || 'Deleted item'} × {o.quantity}</p>
                <p className="text-xs text-ink-400">{shortDate(o.created_at)}</p>
              </div>
              <p className="font-display text-xl font-semibold text-white">{php(o.total_price)}</p>
              <select className={`input w-auto py-1.5 font-semibold ${tone[o.payment_status]}`} value={o.payment_status} onChange={(e) => setStatus(o, e.target.value)} aria-label="Payment status">
                {PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <button className="btn-ghost px-2.5 py-1.5" onClick={() => cancel(o)} title="Cancel order and restock"><Undo2 size={14} /> Cancel</button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
