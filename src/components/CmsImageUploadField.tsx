import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImagePlus, RotateCcw, Upload } from 'lucide-react';
import { toast } from 'sonner';

interface CmsImageUploadFieldProps {
  label?: string;
  value?: string;
  onChange: (dataUrl: string) => void;
  onReset?: () => void;
  resetLabel?: string;
  recommendedSize: string;
  recommendedRatio: string;
  formats?: string;
  maxSizeMB?: number;
  previewAspect?: 'video' | 'banner' | 'logo' | 'square' | 'illustration';
  darkPreview?: boolean;
  accept?: string;
  compact?: boolean;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

async function compressIfLargePhoto(file: File): Promise<string> {
  // Preserve transparency and crisp vector geometry for SVG, PNG, and WebP
  if (file.type === 'image/svg+xml' || file.type === 'image/png' || file.type === 'image/webp') {
    return readAsDataUrl(file);
  }
  const dataUrl = await readAsDataUrl(file);
  // Only resize JPEGs larger than ~350KB
  if (file.size < 350_000) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1600;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function CmsImageUploadField({
  label,
  value,
  onChange,
  onReset,
  resetLabel = 'Restore Default',
  recommendedSize,
  recommendedRatio,
  formats = 'JPG, PNG, WebP',
  maxSizeMB = 2,
  previewAspect = 'video',
  darkPreview = false,
  accept = 'image/png,image/jpeg,image/webp,image/svg+xml',
  compact = false,
}: CmsImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const processFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file.');
      return;
    }
    const maxBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(`File too large. Maximum allowed size is ${maxSizeMB} MB.`);
      return;
    }
    try {
      const url = await compressIfLargePhoto(file);
      onChange(url);
      toast.success(`Uploaded "${file.name}". Remember to click Save.`);
    } catch {
      toast.error('Could not process image file. Please try another image.');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void processFile(file);
  };

  const aspectClass =
    previewAspect === 'banner'
      ? 'aspect-[16/6]'
      : previewAspect === 'logo'
        ? 'h-16 w-40'
        : previewAspect === 'square'
          ? 'h-20 w-20'
          : previewAspect === 'illustration'
            ? 'aspect-[4/3] max-h-36'
            : 'aspect-[16/9]';

  const compactPreviewClass =
    previewAspect === 'square'
      ? 'h-14 w-14'
      : previewAspect === 'logo'
        ? 'h-12 w-28'
        : previewAspect === 'banner'
          ? 'h-12 w-28'
          : previewAspect === 'illustration'
            ? 'h-14 w-20'
            : 'h-14 w-[100px]';

  const renderPreview = (boxClassName: string) => (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[12px] border border-border flex items-center justify-center ${boxClassName} ${
        darkPreview ? 'bg-[#171236] p-2' : 'bg-surface'
      }`}
    >
      {value ? (
        <img
          src={value}
          alt={label || 'Uploaded preview'}
          referrerPolicy="no-referrer"
          className={
            previewAspect === 'logo' || previewAspect === 'illustration'
              ? 'max-h-full max-w-full object-contain'
              : 'h-full w-full object-cover'
          }
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-0.5 text-muted/65">
          <ImagePlus className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
          {!compact && <span className="text-[10px] font-semibold">No Image</span>}
        </div>
      )}
    </div>
  );

  const renderButtons = () => (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="sr-only"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-hover"
      >
        <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{value ? 'Replace Image' : 'Upload Image'}</span>
      </button>

      {onReset && value && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-3 text-xs font-semibold text-muted transition-colors hover:border-red-500/40 hover:text-red-500"
        >
          <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{resetLabel}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      {label && (
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">
          {label}
        </span>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-[16px] border border-dashed p-3 transition-colors ${
          compact
            ? 'flex flex-col gap-2.5'
            : 'flex flex-col gap-3 sm:flex-row sm:items-center'
        } ${
          dragging
            ? 'border-brand bg-soft-purple/40'
            : 'border-border bg-surface2/45 hover:border-brand/45'
        }`}
      >
        {compact ? (
          <>
            <div className="flex items-center gap-3">
              {renderPreview(compactPreviewClass)}
              <div className="min-w-0 flex-1">{renderButtons()}</div>
            </div>
            <p className="text-[11px] leading-snug text-muted">
              <strong className="text-ink">Rekomendasi:</strong> {recommendedSize} · rasio{' '}
              <strong className="text-ink">{recommendedRatio}</strong> · {formats} · maks. {maxSizeMB} MB
            </p>
          </>
        ) : (
          <>
            {renderPreview(
              `${aspectClass} ${
                previewAspect === 'logo' || previewAspect === 'square' ? '' : 'w-full sm:w-44'
              }`,
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {renderButtons()}
              <p className="text-[11px] leading-relaxed text-muted">
                <strong className="text-ink">Rekomendasi:</strong> {recommendedSize} · rasio{' '}
                <strong className="text-ink">{recommendedRatio}</strong> · {formats} · maks. {maxSizeMB} MB
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
