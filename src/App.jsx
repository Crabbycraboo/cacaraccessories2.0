import { useEffect, useState } from 'react';
import { Gauge, LayoutDashboard, LogOut, Package, Plus, Receipt, ShoppingCart, Truck } from 'lucide-react';
import { auth } from './lib/api.js';
import { BRAND } from './lib/config.js';
import { useInventory } from './hooks/useInventory.js';
import Dashboard from './components/Dashboard.jsx';
import InventoryTable from './components/InventoryTable.jsx';
import Login from './components/Login.jsx';
import OrderModal from './components/OrderModal.jsx';
import OrdersTab from './components/OrdersTab.jsx';
import ProductModal from './components/ProductModal.jsx';
import SuppliersManager from './components/SuppliersManager.jsx';
import { FullSpinner, ToastProvider } from './components/ui.jsx';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'orders', label: 'Orders', icon: Receipt },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
];

export default function App() {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}

function Root() {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    auth.check().then((r) => setStatus(r.authenticated ? 'in' : 'out'));
    const expired = () => setStatus('out');
    window.addEventListener('auth:expired', expired);
    return () => window.removeEventListener('auth:expired', expired);
  }, []);

  if (status === 'loading') return <FullSpinner />;
  if (status === 'out') return <Login onSuccess={() => setStatus('in')} />;
  return (
    <Admin
      onLogout={async () => {
        await auth.logout();
        setStatus('out');
      }}
    />
  );
}

function Admin({ onLogout }) {
  const inv = useInventory();
  const [tab, setTab] = useState('dashboard');
  const [productModal, setProductModal] = useState({ open: false, product: null });
  const [orderModal, setOrderModal] = useState({ open: false, variantId: null });

  const openProduct = (product = null) => setProductModal({ open: true, product });
  const openOrder = (variantId = null) => setOrderModal({ open: true, variantId });

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-4 pb-28 sm:pb-12">
      <header className="sticky top-0 z-30 -mx-4 border-b border-ink-600 bg-ink-950/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex items-center gap-3 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-beam-500/15 text-beam-400 ring-1 ring-beam-500/40"><Gauge size={20} /></span>
          <h1 className="text-xl font-semibold">{BRAND}</h1>

          <nav className="ml-6 hidden gap-1 sm:flex" aria-label="Main">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${tab === id ? 'bg-ink-600 text-white' : 'text-zinc-400 hover:bg-ink-700 hover:text-white'}`}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button className="btn-ghost" onClick={() => openOrder()}><ShoppingCart size={16} /><span className="hidden sm:inline">Log order</span></button>
            <button className="btn-primary" onClick={() => openProduct()}><Plus size={16} /><span className="hidden sm:inline">Add product</span></button>
            <button className="btn-icon" onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </header>

      <main className="pt-6">
        {inv.loading ? (
          <FullSpinner />
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard products={inv.products} suppliers={inv.suppliers} onEdit={openProduct} />}
            {tab === 'inventory' && (
              <InventoryTable
                products={inv.products}
                suppliers={inv.suppliers}
                onEdit={openProduct}
                onSell={openOrder}
                onAdjust={inv.adjustStock}
                onChanged={inv.refresh}
                onAdd={() => openProduct()}
              />
            )}
            {tab === 'orders' && <OrdersTab orders={inv.orders} onChanged={inv.refresh} onNew={() => openOrder()} />}
            {tab === 'suppliers' && <SuppliersManager suppliers={inv.suppliers} products={inv.products} onChanged={inv.refresh} />}
          </>
        )}
      </main>

      {/* mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-ink-600 bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden" aria-label="Main">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${tab === id ? 'text-beam-400' : 'text-zinc-400'}`}>
            <Icon size={20} /> {label}
          </button>
        ))}
      </nav>

      {productModal.open && (
        <ProductModal
          product={productModal.product}
          suppliers={inv.suppliers}
          onClose={() => setProductModal({ open: false, product: null })}
          onSaved={() => { setProductModal({ open: false, product: null }); inv.refresh(); }}
        />
      )}
      {orderModal.open && (
        <OrderModal
          products={inv.products}
          initialVariantId={orderModal.variantId}
          onClose={() => setOrderModal({ open: false, variantId: null })}
          onSaved={() => { setOrderModal({ open: false, variantId: null }); inv.refresh(); }}
        />
      )}
    </div>
  );
}
