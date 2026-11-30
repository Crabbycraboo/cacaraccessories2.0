import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { compressImage } from '../lib/image.js';
import { Spinner, useToast } from './ui.jsx';

/**
 * value: { file: File | null, removed: boolean }
 * existingUrl: the product's current image (shown until replaced / removed)
 */
export default function ImageUploader({ existingUrl, value, onChange }) {
  const toast = useToast();
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [objectUrl, setObjectUrl] = useState(null);

  useEffect(() => {
    if (!value.file) return setObjectUrl(null);
    const url = URL.createObjectURL(value.file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [value.file]);

  const preview = objectUrl || (value.removed ? null : existingUrl);

  async function take(file) {
    if (!file) return;
    setBusy(true);
    try {
      onChange({ file: await compressImage(file), removed: false });
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div>
      <span className="label">Product photo</span>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); take(e.dataTransfer.files?.[0]); }}
        className={`relative overflow-hidden rounded-xl border-2 border-dashed transition ${dragging ? 'border-beam-400 bg-beam-500/10' : 'border-ink-500 bg-ink-900'}`}
      >
        {preview ? (
          <div className="relative aspect-[4/3] w-full">
            <img src={preview} alt="Product preview" className="h-full w-full object-contain" />
            {value.file && <span className="chip absolute left-2 top-2 border-beam-500/50 text-beam-300">New photo, saves with product</span>}
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 text-zinc-400 hover:text-white">
            {busy ? <Spinner size={26} /> : <UploadCloud size={30} />}
            <span className="text-sm font-medium">Drop a photo here, or tap to choose</span>
            <span className="text-xs text-ink-400">JPG, PNG or WebP. Resized automatically.</span>
          </button>
        )}
      </div>

      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => take(e.target.files?.[0])} />

      {preview && (
        <div className="mt-2 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <Spinner /> : <ImagePlus size={16} />} Replace photo
          </button>
          <button type="button" className="btn-danger" onClick={() => onChange({ file: null, removed: Boolean(existingUrl) })} aria-label="Remove photo">
            <Trash2 size={16} /> Remove
          </button>
        </div>
      )}
    </div>
  );
}
