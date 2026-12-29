import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CATEGORY_CHECKOUT_TEMPLATES,
  getDefaultCheckoutFieldsForCategory,
} from '../data/checkoutFormTemplates';
import { useLanguage } from '../lib/i18n';
import type {
  CheckoutFieldType,
  CustomCheckoutField,
  EventCategory,
} from '../types/tixfly';

interface CheckoutFormBuilderProps {
  category: EventCategory;
  fields: CustomCheckoutField[];
  onChange: (nextFields: CustomCheckoutField[]) => void;
  compact?: boolean;
}

const FIELD_TYPES: Array<{ id: CheckoutFieldType; labelEn: string; labelId: string }> = [
  { id: 'text', labelEn: 'Short Text', labelId: 'Teks Singkat' },
  { id: 'select', labelEn: 'Dropdown Options', labelId: 'Pilihan Dropdown' },
  { id: 'tel', labelEn: 'Phone Number', labelId: 'Nomor HP' },
  { id: 'date', labelEn: 'Date Picker', labelId: 'Tanggal' },
  { id: 'checkbox', labelEn: 'Consent Checkbox', labelId: 'Checkbox Persetujuan' },
  { id: 'textarea', labelEn: 'Long Note', labelId: 'Catatan Panjang' },
];

export function CheckoutFormBuilder({
  category,
  fields,
  onChange,
  compact = false,
}: CheckoutFormBuilderProps) {
  const { isId } = useLanguage();
  const template =
    CATEGORY_CHECKOUT_TEMPLATES[category] ??
    CATEGORY_CHECKOUT_TEMPLATES['Music & Concerts'];

  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<CheckoutFieldType>('text');
  const [newOptionsRaw, setNewOptionsRaw] = useState('');
  const [newPlaceholder, setNewPlaceholder] = useState('');
  const [newRequired, setNewRequired] = useState(false);

  const toggleFieldEnabled = (id: string) => {
    onChange(
      fields.map((f) => (f.id === id ? { ...f, enabled: !(f.enabled ?? true) } : f)),
    );
  };

  const toggleFieldRequired = (id: string) => {
    onChange(
      fields.map((f) => (f.id === id ? { ...f, required: !f.required } : f)),
    );
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const copy = [...fields];
    const [picked] = copy.splice(idx, 1);
    copy.splice(target, 0, picked);
    onChange(copy);
  };

  const removeField = (id: string) => {
    onChange(fields.filter((f) => f.id !== id));
    toast.success(isId ? 'Field custom dihapus.' : 'Custom field removed.');
  };

  const handleAddCustomField = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) {
      toast.error(isId ? 'Isi nama field custom dulu.' : 'Please enter a custom field label.');
      return;
    }

    let parsedOptions: string[] | undefined;
    if (newType === 'select') {
      parsedOptions = newOptionsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsedOptions.length < 2) {
        toast.error(
          isId
            ? 'Masukkan minimal 2 pilihan dipisahkan koma (misal: Reguler, VIP).'
            : 'Enter at least 2 comma-separated dropdown options.',
        );
        return;
      }
    }

    const created: CustomCheckoutField = {
      id: `custom_${Date.now().toString(36)}`,
      label: trimmed,
      labelId: trimmed,
      type: newType,
      required: newRequired,
      enabled: true,
      placeholder: newPlaceholder.trim() || undefined,
      placeholderId: newPlaceholder.trim() || undefined,
      options: parsedOptions,
      isCategoryDefault: false,
    };

    onChange([...fields, created]);
    setNewLabel('');
    setNewOptionsRaw('');
    setNewPlaceholder('');
    setNewRequired(false);
    toast.success(
      isId
        ? `Field "${trimmed}" ditambahkan ke form beli tiket!`
        : `Added "${trimmed}" to ticket checkout form!`,
    );
  };

  const handleResetCategoryDefaults = () => {
    onChange(getDefaultCheckoutFieldsForCategory(category));
    toast.success(
      isId
        ? `Form dikembalikan ke template unik ${category}.`
        : `Form reset to unique ${category} template.`,
    );
  };

  const activeCount = fields.filter((f) => f.enabled ?? true).length;

  return (
    <div
      className={`rounded-[20px] border border-border bg-surface2/55 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${template.accentBgClass} ${template.accentTextClass} ${template.accentBorderClass}`}
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              {isId ? template.badgeId : template.badgeEn}
            </span>
            <span className="text-[11px] font-semibold text-muted tabular-nums">
              {activeCount} / {fields.length} {isId ? 'field aktif' : 'active fields'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {isId
              ? 'Aktifkan/matikan field bawaan kategori ini atau tambahkan pertanyaan custom Anda sendiri.'
              : 'Toggle unique category fields or add your own custom attendee questions.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetCategoryDefaults}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[11px] font-bold text-ink transition-colors hover:border-brand/50"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>{isId ? 'Reset Default Kategori' : 'Reset Category Default'}</span>
        </button>
      </div>

      {/* Existing Fields List */}
      <div className="mt-3.5 space-y-2">
        {fields.map((field, idx) => {
          const isEnabled = field.enabled ?? true;
          const displayLabel = isId ? field.labelId ?? field.label : field.label;
          const typeMeta = FIELD_TYPES.find((t) => t.id === field.type);

          return (
            <div
              key={field.id}
              className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors ${
                isEnabled
                  ? 'border-border bg-surface'
                  : 'border-border/60 bg-surface/40 opacity-55'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={() => toggleFieldEnabled(field.id)}
                  aria-label={`Toggle ${displayLabel}`}
                  className="h-4 w-4 shrink-0 cursor-pointer accent-[#6043E8]"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-ink">{displayLabel}</p>
                    {!field.isCategoryDefault && (
                      <span className="rounded-md bg-lime/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#2D6A00] dark:text-lime">
                        Custom
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted">
                    {isId ? typeMeta?.labelId : typeMeta?.labelEn}
                    {field.options && field.options.length > 0
                      ? ` · ${field.options.slice(0, 3).join(', ')}${field.options.length > 3 ? '…' : ''}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => toggleFieldRequired(field.id)}
                  className={`h-7 rounded-full px-2.5 text-[10px] font-bold transition-colors disabled:opacity-40 ${
                    field.required
                      ? 'bg-brand text-white'
                      : 'border border-border bg-surface2 text-muted hover:text-ink'
                  }`}
                >
                  {field.required ? (isId ? 'Wajib' : 'Required') : isId ? 'Opsional' : 'Optional'}
                </button>

                <button
                  type="button"
                  onClick={() => moveField(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Move field up"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface2 text-muted hover:text-ink disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveField(idx, 1)}
                  disabled={idx === fields.length - 1}
                  aria-label="Move field down"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface2 text-muted hover:text-ink disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>

                {!field.isCategoryDefault && (
                  <button
                    type="button"
                    onClick={() => removeField(field.id)}
                    aria-label="Delete custom field"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Custom Field Bar */}
      <div className="mt-4 rounded-2xl border border-dashed border-brand/40 bg-surface p-3.5">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand dark:text-lime">
          {isId ? '+ Tambah Pertanyaan Custom' : '+ Add Custom Field'}
        </p>

        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder={
              isId
                ? 'Nama field (misal: ID Member / Ukuran Kaos)'
                : 'Field label (e.g. Member ID / Allergies)'
            }
            className="h-9 rounded-xl border border-border bg-surface2/60 px-3 text-xs font-semibold text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
          />

          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as CheckoutFieldType)}
            className="h-9 rounded-xl border border-border bg-surface2/60 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
          >
            {FIELD_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {isId ? t.labelId : t.labelEn}
              </option>
            ))}
          </select>

          {newType === 'select' ? (
            <input
              type="text"
              value={newOptionsRaw}
              onChange={(e) => setNewOptionsRaw(e.target.value)}
              placeholder={
                isId
                  ? 'Pilihan dipisah koma: VIP Lounge, Reguler, Vegetarian'
                  : 'Comma-separated options: Option A, Option B, Option C'
              }
              className="h-9 rounded-xl border border-border bg-surface2/60 px-3 text-xs font-semibold text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none sm:col-span-2"
            />
          ) : newType !== 'checkbox' && newType !== 'date' ? (
            <input
              type="text"
              value={newPlaceholder}
              onChange={(e) => setNewPlaceholder(e.target.value)}
              placeholder={
                isId
                  ? 'Contoh placeholder isian (opsional)'
                  : 'Helper placeholder text (optional)'
              }
              className="h-9 rounded-xl border border-border bg-surface2/60 px-3 text-xs font-semibold text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none sm:col-span-2"
            />
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={newRequired}
              onChange={(e) => setNewRequired(e.target.checked)}
              className="h-4 w-4 accent-[#6043E8]"
            />
            <span>{isId ? 'Wajib diisi pembeli' : 'Required for buyers'}</span>
          </label>

          <button
            type="button"
            onClick={handleAddCustomField}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white transition-colors hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Tambah ke Form' : 'Add Field'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
