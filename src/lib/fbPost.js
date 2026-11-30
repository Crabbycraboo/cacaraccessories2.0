import { FB_POST_FOOTER } from './config.js';
import { php } from './format.js';

/** Clean, emoji-formatted Facebook listing text for one product. */
export function buildFbPost(product) {
  const variants = product.variants || [];
  const out = [`🚗 ${product.name}`, ''];

  if (product.vehicle_compatibility) out.push(`✅ Fits: ${product.vehicle_compatibility}`);
  if (product.description?.trim()) out.push('', product.description.trim());
  out.push('');

  if (variants.length === 1) {
    const v = variants[0];
    out.push(`💰 Price: ${php(v.selling_price)}${v.stock_qty <= 0 ? ' (sold out)' : ''}`);
  } else if (variants.length > 1) {
    out.push('📦 Options:');
    variants.forEach((v) => out.push(`• ${v.variant_name} – ${php(v.selling_price)}${v.stock_qty <= 0 ? ' (sold out)' : ''}`));
  }

  out.push('', FB_POST_FOOTER);
  return out.join('\n');
}

export async function copyText(str) {
  try {
    await navigator.clipboard.writeText(str);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}
