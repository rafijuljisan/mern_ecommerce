import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Star, X } from 'lucide-react';
import { uploadProductImage } from '@/api/products';
import Panel from '@/components/ui/Panel';
import { MAX_IMAGES } from '@/config/products';
import { useToast } from '@/hooks/useToast';
import { assetUrl } from '@/lib/assets';
import { parseApiError } from '@/lib/errors';
import { moveItem, reorder, uid } from '@/lib/productModel';
import { cn } from '@/lib/utils';

export default function MediaPanel({ form, errors, update }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const dragFrom = useRef(null);
  const [uploading, setUploading] = useState(0);
  const [overIndex, setOverIndex] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [zoneActive, setZoneActive] = useState(false);

  const images = form.images;
  const remaining = MAX_IMAGES - images.length;

  const upload = async (fileList) => {
    const all = [...fileList].filter((file) => file.type.startsWith('image/'));
    if (all.length === 0) return;

    const files = all.slice(0, Math.max(0, remaining));
    if (files.length < all.length) toast.error(`You can add up to ${MAX_IMAGES} images. ${all.length - files.length} file(s) were skipped.`);
    if (files.length === 0) return;

    setUploading(files.length);
    const added = [];

    for (const file of files) {
      try {
        const result = await uploadProductImage(file, 'products');
        added.push({ _k: uid(), file: result.file, alt: '' });
      } catch (error) {
        toast.error(`${file.name}: ${parseApiError(error, 'Upload failed.').message}`);
      } finally {
        setUploading((count) => count - 1);
      }
    }

    if (added.length > 0) update((current) => ({ images: [...current.images, ...added] }));
  };

  const remove = (key) =>
    update((current) => {
      const removed = current.images.find((image) => image._k === key);
      return {
        images: current.images.filter((image) => image._k !== key),
        // A variant can no longer point at an image that is gone.
        variants: current.variants.map((variant) => (removed && variant.imageFile === removed.file ? { ...variant, imageFile: '' } : variant)),
      };
    });

  const makeMain = (index) => update((current) => ({ images: reorder(current.images, index, 0) }));
  const move = (index, direction) => update((current) => ({ images: moveItem(current.images, index, direction) }));
  const setAlt = (key, alt) => update((current) => ({ images: current.images.map((image) => (image._k === key ? { ...image, alt } : image)) }));

  return (
    <Panel
      title="Images"
      name="images"
      description={`${images.length}/${MAX_IMAGES}. The first image is the main image: drag to reorder, or use the arrows.`}
      action={
        <button
          type="button"
          disabled={remaining <= 0}
          onClick={() => fileRef.current?.click()}
          className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ImagePlus className="size-3.5" aria-hidden="true" />
          Add images
        </button>
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple
        className="hidden"
        onChange={(event) => {
          upload(event.target.files);
          event.target.value = '';
        }}
      />

      <div
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault();
            setZoneActive(true);
          }
        }}
        onDragLeave={() => setZoneActive(false)}
        onDrop={(event) => {
          setZoneActive(false);
          if (event.dataTransfer.files?.length) {
            event.preventDefault();
            upload(event.dataTransfer.files);
          }
        }}
        className={cn('rounded-md', zoneActive && 'bg-primary-50 ring-2 ring-primary-400')}
      >
        {images.length === 0 && uploading === 0 ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-1.5 rounded-md border-2 border-dashed border-slate-300 px-4 py-10 text-slate-400 transition hover:border-primary-400 hover:text-primary-600"
          >
            <ImagePlus className="size-7" aria-hidden="true" />
            <span className="text-sm font-semibold">Drop images here or click to upload</span>
            <span className="text-xs">JPG, PNG, WebP, GIF or AVIF</span>
          </button>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3">
            {images.map((image, index) => (
              <li
                key={image._k}
                onDragOver={(event) => {
                  if (dragFrom.current !== null) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setOverIndex(index);
                  }
                }}
                onDrop={(event) => {
                  if (dragFrom.current === null) return;
                  event.preventDefault();
                  event.stopPropagation();
                  const from = dragFrom.current;
                  dragFrom.current = null;
                  setDragIndex(null);
                  setOverIndex(null);
                  update((current) => ({ images: reorder(current.images, from, index) }));
                }}
                className="group min-w-0"
              >
                <div
                  draggable
                  onDragStart={(event) => {
                    dragFrom.current = index;
                    setDragIndex(index);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', String(index)); // required by Firefox
                  }}
                  onDragEnd={() => {
                    dragFrom.current = null;
                    setDragIndex(null);
                    setOverIndex(null);
                  }}
                  className={cn(
                    'relative aspect-square cursor-grab overflow-hidden rounded border bg-slate-50 transition active:cursor-grabbing',
                    index === 0 ? 'border-primary-500 ring-1 ring-primary-500' : 'border-slate-200',
                    dragIndex === index && 'opacity-40',
                    dragIndex !== null && dragIndex !== index && overIndex === index && 'ring-2 ring-primary-400 ring-offset-1'
                  )}
                >
                  <img src={assetUrl(image.file, 'md')} alt={image.alt} draggable={false} className="size-full object-cover" />

                  {index === 0 && (
                    <span className="absolute left-1 top-1 rounded bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Main</span>
                  )}

                  <div className="absolute inset-x-1 bottom-1 flex justify-between opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      aria-label="Move image left"
                      title="Move left"
                      className="flex size-6 items-center justify-center rounded bg-white/95 text-slate-600 shadow hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === images.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label="Move image right"
                      title="Move right"
                      className="flex size-6 items-center justify-center rounded bg-white/95 text-slate-600 shadow hover:text-primary-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>

                  <div className="absolute right-1 top-1 flex gap-1 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                    {index !== 0 && (
                      <button
                        type="button"
                        onClick={() => makeMain(index)}
                        aria-label="Make main image"
                        title="Make main image"
                        className="flex size-6 items-center justify-center rounded bg-white/95 text-slate-600 shadow hover:text-amber-500"
                      >
                        <Star className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(image._k)}
                      aria-label="Remove image"
                      title="Remove image"
                      className="flex size-6 items-center justify-center rounded bg-white/95 text-slate-600 shadow hover:text-red-600"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  value={image.alt}
                  maxLength={255}
                  onChange={(event) => setAlt(image._k, event.target.value)}
                  placeholder="Alt text"
                  aria-label={`Alt text for image ${index + 1}`}
                  className="mt-1 h-7 w-full rounded border border-slate-200 px-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500/30"
                />
              </li>
            ))}

            {Array.from({ length: uploading }, (_, i) => (
              <li key={`uploading-${i}`} className="flex aspect-square items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50">
                <Loader2 className="size-5 animate-spin text-primary-500" aria-hidden="true" />
              </li>
            ))}
          </ul>
        )}
      </div>

      {errors.images && <p className="mt-2 text-xs font-medium text-red-600">{errors.images}</p>}
    </Panel>
  );
}