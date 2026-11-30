import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { isAuthed } from './_lib/session.js';

const BUCKET = 'product-images';
const CATEGORIES = ['Interior', 'Exterior', 'Lighting', 'Electronics', 'Care/Detailing'];
const PAYMENT_STATUSES = ['Reserved', 'Paid', 'COD', 'Delivered'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

let _db;
const db = () => {
  if (_db) return _db;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError('Server is missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.', 500);
  _db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return _db;
};

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/** Throw a friendly HttpError for any Supabase/Postgres error. */
function check(error) {
  if (!error) return;
  if (error.code === '23505') throw new HttpError('That SKU is already used by another variant.', 409);
  if (error.code === '23514') throw new HttpError('A value is out of range (prices, stock and quantity cannot be negative).', 400);
  if (error.code === 'P0001') throw new HttpError(error.message, 409); // raise exception from our SQL functions
  console.error(error);
  throw new HttpError(error.message || 'Database error', 500);
}

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const num = (v, { min = 0, int = false, label = 'Number' } = {}) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min) throw new HttpError(`${label} must be ${min} or more.`);
  return int ? Math.round(n) : Math.round(n * 100) / 100;
};

// ---------------------------------------------------------------- handlers
async function bootstrap() {
  const [products, suppliers, orders] = await Promise.all([
    db().from('products').select('*, variants:product_variants(*)').order('created_at', { ascending: false }),
    db().from('suppliers').select('*').order('name'),
    db().from('orders').select('*').order('created_at', { ascending: false }).limit(200),
  ]);
  check(products.error);
  check(suppliers.error);
  check(orders.error);
  return { products: products.data, suppliers: suppliers.data, orders: orders.data };
}

async function saveSupplier(req) {
  const b = await req.json();
  const row = {
    name: text(b.name),
    platform_or_source: text(b.platform_or_source) || 'Direct',
    contact_info: text(b.contact_info),
    lead_time_days: b.lead_time_days === '' || b.lead_time_days == null ? null : num(b.lead_time_days, { int: true, label: 'Lead time' }),
    notes: text(b.notes),
  };
  if (!row.name) throw new HttpError('Supplier name is required.');
  const q = b.id ? db().from('suppliers').update(row).eq('id', b.id) : db().from('suppliers').insert(row);
  const { data, error } = await q.select().single();
  check(error);
  return data;
}

async function deleteSupplier(id) {
  const { error } = await db().from('suppliers').delete().eq('id', id); // products.supplier_id -> set null
  check(error);
  return { ok: true };
}

const storage = () => db().storage.from(BUCKET);

async function removeFile(path) {
  if (!path) return;
  const { error } = await storage().remove([path]);
  if (error) console.error('Could not delete old image', path, error.message);
}

async function saveProduct(req) {
  const form = await req.formData();
  let b;
  try {
    b = JSON.parse(form.get('data'));
  } catch {
    throw new HttpError('Invalid product data.');
  }
  const file = form.get('image');
  const hasFile = file && typeof file === 'object' && file.size > 0;

  // ---- validate
  const name = text(b.name);
  if (!name) throw new HttpError('Product name is required.');
  if (!CATEGORIES.includes(b.category)) throw new HttpError('Choose a valid category.');
  if (!Array.isArray(b.variants) || b.variants.length === 0) throw new HttpError('Add at least one variant.');
  const variants = b.variants.map((v, i) => ({
    id: v.id || null,
    sku: text(v.sku),
    variant_name: text(v.variant_name) || 'Standard',
    cost_price: num(v.cost_price, { label: `Variant ${i + 1} cost price` }),
    selling_price: num(v.selling_price, { label: `Variant ${i + 1} selling price` }),
    stock_qty: num(v.stock_qty, { int: true, label: `Variant ${i + 1} stock` }),
    low_stock_threshold: num(v.low_stock_threshold, { int: true, label: `Variant ${i + 1} low-stock level` }),
  }));
  if (hasFile) {
    if (!IMAGE_TYPES[file.type]) throw new HttpError('Image must be JPG, PNG, WebP or GIF.');
    if (file.size > MAX_IMAGE_BYTES) throw new HttpError('Image is larger than 5 MB.');
  }

  // ---- existing product (for old image cleanup)
  let oldPath = null;
  if (b.id) {
    const { data: existing, error } = await db().from('products').select('image_path').eq('id', b.id).single();
    check(error);
    oldPath = existing.image_path;
  }

  // ---- upload new image (unique path => no CDN cache issues on replace)
  let uploaded = null;
  if (hasFile) {
    const path = `products/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
    const { error } = await storage().upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false,
    });
    if (error) throw new HttpError(`Image upload failed: ${error.message}`, 500);
    uploaded = { path, url: storage().getPublicUrl(path).data.publicUrl };
  }

  try {
    const row = {
      name,
      category: b.category,
      vehicle_compatibility: text(b.vehicle_compatibility) || 'Universal',
      description: text(b.description),
      supplier_id: b.supplier_id || null,
    };
    if (uploaded) Object.assign(row, { image_url: uploaded.url, image_path: uploaded.path });
    else if (b.remove_image) Object.assign(row, { image_url: null, image_path: null });

    let productId = b.id;
    if (productId) {
      const { error } = await db().from('products').update(row).eq('id', productId);
      check(error);
    } else {
      const { data, error } = await db().from('products').insert(row).select('id').single();
      check(error);
      productId = data.id;
    }

    // ---- variants: update existing, delete removed, insert new
    const existingRows = variants.filter((v) => v.id).map((v) => ({ ...v, product_id: productId }));
    const newRows = variants.filter((v) => !v.id).map(({ id, ...v }) => ({ ...v, product_id: productId }));

    if (existingRows.length) {
      const { error } = await db().from('product_variants').upsert(existingRows, { onConflict: 'id' });
      check(error);
    }
    const keep = existingRows.map((v) => v.id);
    let del = db().from('product_variants').delete().eq('product_id', productId);
    if (keep.length) del = del.not('id', 'in', `(${keep.join(',')})`);
    check((await del).error);
    if (newRows.length) check((await db().from('product_variants').insert(newRows)).error);

    // ---- success: remove the replaced / removed image from storage
    if (oldPath && (uploaded || b.remove_image)) await removeFile(oldPath);

    const { data, error } = await db()
      .from('products')
      .select('*, variants:product_variants(*)')
      .eq('id', productId)
      .single();
    check(error);
    return data;
  } catch (err) {
    if (uploaded) await removeFile(uploaded.path); // don't leave orphans if the save failed
    throw err;
  }
}

async function deleteProduct(id) {
  const { data, error } = await db().from('products').select('image_path').eq('id', id).single();
  check(error);
  check((await db().from('products').delete().eq('id', id)).error);
  await removeFile(data.image_path);
  return { ok: true };
}

async function adjustStock(id, req) {
  const { delta } = await req.json();
  const d = Math.trunc(Number(delta));
  if (!Number.isFinite(d) || d === 0 || Math.abs(d) > 1000) throw new HttpError('Invalid stock change.');
  const { data, error } = await db().rpc('adjust_stock', { p_variant_id: id, p_delta: d });
  check(error);
  return { stock_qty: data };
}

async function logOrder(req) {
  const b = await req.json();
  const customer = text(b.customer_name);
  if (!customer) throw new HttpError('Customer name is required.');
  if (!b.variant_id) throw new HttpError('Choose a product variant.');
  if (!PAYMENT_STATUSES.includes(b.payment_status)) throw new HttpError('Choose a payment status.');
  const quantity = num(b.quantity, { min: 1, int: true, label: 'Quantity' });
  const { data, error } = await db().rpc('log_order', {
    p_customer_name: customer,
    p_fb_profile_link: text(b.fb_profile_link),
    p_variant_id: b.variant_id,
    p_quantity: quantity,
    p_payment_status: b.payment_status,
  });
  check(error);
  return data;
}

async function updateOrder(id, req) {
  const { payment_status } = await req.json();
  if (!PAYMENT_STATUSES.includes(payment_status)) throw new HttpError('Choose a payment status.');
  const { data, error } = await db().from('orders').update({ payment_status }).eq('id', id).select().single();
  check(error);
  return data;
}

async function cancelOrder(id) {
  const { error } = await db().rpc('cancel_order', { p_order_id: id });
  check(error);
  return { ok: true };
}

// ---------------------------------------------------------------- router
async function handler(req) {
  try {
    if (!isAuthed(req)) return json({ error: 'Session expired. Please sign in again.' }, 401);
    // Cheap CSRF defence on top of SameSite=Strict: mutations must carry a custom header.
    if (req.method !== 'GET' && req.headers.get('x-requested-with') !== 'fetch') {
      return json({ error: 'Bad request' }, 400);
    }

    const url = new URL(req.url);
    const path = url.pathname.replace(/^[/]api[/]?/, '');
    const [resource, pathId, pathSub] = path.split('/').filter(Boolean);
    // Ids travel in the query string (?id=...&action=...) so every route is a single path segment.
    const id = pathId || url.searchParams.get('id');
    const sub = pathSub || url.searchParams.get('action');
    const m = req.method;

    if (m === 'GET' && resource === 'bootstrap') return json(await bootstrap());

    if (resource === 'suppliers') {
      if (m === 'POST' && !id) return json(await saveSupplier(req));
      if (m === 'DELETE' && id) return json(await deleteSupplier(id));
    }
    if (resource === 'products') {
      if (m === 'POST' && !id) return json(await saveProduct(req));
      if (m === 'DELETE' && id) return json(await deleteProduct(id));
    }
    if (resource === 'variants' && sub === 'stock' && m === 'POST') return json(await adjustStock(id, req));
    if (resource === 'orders') {
      if (m === 'POST' && !id) return json(await logOrder(req));
      if (m === 'PATCH' && id) return json(await updateOrder(id, req));
      if (m === 'DELETE' && id) return json(await cancelOrder(id));
    }

    return json({ error: 'Not found' }, 404);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    return json({ error: err.message || 'Something went wrong' }, status);
  }
}

export default { fetch: handler };
