import { useMemo, useState } from 'react';
import { ChevronDown, Clock, Package, Pencil, Phone, Plus, Trash2, Truck } from 'lucide-react';
import { api } from '../lib/api.js';
import { SUPPLIER_SOURCES } from '../lib/config.js';
import { Empty, Field, Modal, Spinner, useToast } from './ui.jsx';

function SupplierModal({ supplier, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({
    name: supplier?.name ?? '',
    platform_or_source: supplier?.platform_or_source ?? 'Shopee',
    contact_info: supplier?.contact_info ?? '',
    lead_time_days: supplier?.lead_time_days ?? '',
    notes: supplier?.notes ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.saveSupplier({ id: supplier?.id, ...f });
      toast(supplier ? 'Supplier updated.' : 'Supplier added.');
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
      title={supplier ? 'Edit supplier' : 'Add supplier'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button form="supplier-form" className="btn-primary min-w-28" disabled={busy}>{busy ? <Spinner /> : 'Save supplier'}</button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={submit} className="space-y-4">
        <Field label="Supplier name"><input className="input" value={f.name} onChange={set('name')} required autoFocus /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Platform or source">
            <input className="input" list="sources" value={f.platform_or_source} onChange={set('platform_or_source')} />
            <datalist id="sources">{SUPPLIER_SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Lead time (days)">
            <input type="number" min="0" inputMode="numeric" className="input" value={f.lead_time_days} onChange={set('lead_time_days')} />
          </Field>
        </div>
        <Field label="Contact info"><input className="input" value={f.contact_info} onChange={set('contact_info')} placeholder="Phone, shop link, chat handle…" /></Field>
        <Field label="Notes"><textarea className="input min-h-20" value={f.notes} onChange={set('notes')} placeholder="Minimum order, shipping fee, quality notes…" /></Field>
      </form>
    </Modal>
  );
}

export default function SuppliersManager({ suppliers, products, onChanged }) {
  const toast = useToast();
  const [modal, setModal] = useState({ open: false, supplier: null });
  const [open, setOpen] = useState(() => new Set());

  const linked = useMemo(() => {
    const map = {};
    for (const p of products) if (p.supplier_id) (map[p.supplier_id] ||= []).push(p);
    return map;
  }, [products]);

  async function remove(s) {
    const n = linked[s.id]?.length || 0;
    if (!confirm(`Delete ${s.name}?${n ? ` ${n} linked product(s) will be kept but lose their supplier.` : ''}`)) return;
    try {
      await api.deleteSupplier(s.id);
      toast('Supplier deleted.');
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const toggle = (id) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Suppliers</h2>
        <button className="btn-primary" onClick={() => setModal({ open: true, supplier: null })}><Plus size={16} /> Add supplier</button>
      </div>

      {suppliers.length === 0 ? (
        <Empty icon={Truck} title="No suppliers yet">Track where each product comes from, how long restocks take, and how to reach them.</Empty>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {suppliers.map((s) => {
            const items = linked[s.id] || [];
            const isOpen = open.has(s.id);
            return (
              <article key={s.id} className="panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-xl font-semibold">{s.name}</h3>
                    <span className="chip mt-1 border-beam-500/40 text-beam-300">{s.platform_or_source}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button className="btn-icon" onClick={() => setModal({ open: true, supplier: s })} aria-label={`Edit ${s.name}`}><Pencil size={16} /></button>
                    <button className="btn-icon hover:text-red-300" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Trash2 size={16} /></button>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-sm text-zinc-400">
                  {s.contact_info && <p className="flex items-center gap-2"><Phone size={14} />{s.contact_info}</p>}
                  {s.lead_time_days != null && <p className="flex items-center gap-2"><Clock size={14} />{s.lead_time_days} day lead time</p>}
                  {s.notes && <p className="pt-1 text-zinc-300">{s.notes}</p>}
                </div>
                <button onClick={() => toggle(s.id)} className="mt-3 flex w-full items-center justify-between rounded-lg border border-ink-600 bg-ink-900/60 px-3 py-2 text-sm text-zinc-300 hover:border-ink-400" aria-expanded={isOpen}>
                  <span className="flex items-center gap-2"><Package size={14} />{items.length} linked product{items.length === 1 ? '' : 's'}</span>
                  <ChevronDown size={16} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <ul className="mt-2 space-y-1.5">
                    {items.length === 0 && <li className="px-1 text-sm text-ink-400">Link this supplier when you add or edit a product.</li>}
                    {items.map((p) => (
                      <li key={p.id} className="flex items-center gap-2.5 rounded-lg bg-ink-900/60 p-1.5">
                        {p.image_url ? <img src={p.image_url} alt="" className="h-9 w-9 rounded-md object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-md bg-ink-800 text-ink-400"><Package size={15} /></span>}
                        <span className="min-w-0 flex-1 truncate text-sm text-white">{p.name}</span>
                        <span className="text-xs text-zinc-400">{p.variants.reduce((n, v) => n + v.stock_qty, 0)} in stock</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}

      {modal.open && (
        <SupplierModal supplier={modal.supplier} onClose={() => setModal({ open: false, supplier: null })} onSaved={() => { setModal({ open: false, supplier: null }); onChanged(); }} />
      )}
    </div>
  );
}
