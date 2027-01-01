import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Briefcase,
  Image as ImageIcon,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CMS_IMAGE_PRESETS,
  resetCmsData,
  saveCmsData,
  type CmsBlogArticle,
  type CmsBlogCategory,
  type CmsCaseStudy,
  type CmsData,
  type CmsHeroSlide,
  type CmsPartnerLogo,
  type CmsSolutionIllustrations,
} from '../data/cms';
import { formatIDR } from '../data/pricingConfig';
import type { AddonConfig, EventCategory } from '../types/tixfly';
import { CmsImageUploadField } from './CmsImageUploadField';
import { PillDropdown } from './PillDropdown';

type CmsSubTab = 'hero' | 'logos' | 'illustrations' | 'copy' | 'addons' | 'blog' | 'cases';

const SUB_TABS: Array<{ id: CmsSubTab; label: string; icon: typeof ImageIcon }> = [
  { id: 'hero', label: 'Hero Banners', icon: ImageIcon },
  { id: 'logos', label: 'Trusted By Logos', icon: Award },
  { id: 'illustrations', label: 'Solutions Art', icon: Sparkles },
  { id: 'copy', label: 'Banners & Copy', icon: Type },
  { id: 'addons', label: 'Modular Add-ons', icon: Layers },
  { id: 'blog', label: 'Blog Articles', icon: BookOpen },
  { id: 'cases', label: 'Case Studies', icon: Briefcase },
];

const BLOG_CATEGORY_OPTS = [
  { value: 'Ticketing', label: 'Ticketing' },
  { value: 'Operations', label: 'Operations' },
  { value: 'Growth', label: 'Growth' },
  { value: 'Product', label: 'Product' },
];

const ADDON_MODEL_OPTS = [
  { value: 'fixed_per_event', label: 'Per Event' },
  { value: 'fixed_per_person', label: 'Per Person' },
  { value: 'fixed_per_ticket', label: 'Per Ticket' },
  { value: 'monthly', label: 'Monthly' },
];

const EVENT_CATEGORIES: EventCategory[] = [
  'Music & Concerts',
  'Arena & Sports',
  'Brand Activation',
  'Exhibitions & Expos',
  'Theme Park & Attractions',
  'Hybrid & Virtual Events',
  'Conference & Seminars',
  'Tours & Experiences',
];

export function CmsManagerPanel({
  cms,
  onChange,
}: {
  cms: CmsData;
  onChange: (next: CmsData) => void;
}) {
  const [subTab, setSubTab] = useState<CmsSubTab>('hero');
  const [confirmReset, setConfirmReset] = useState(false);

  const commit = (next: CmsData, message = 'Changes saved & synced live.') => {
    saveCmsData(next);
    onChange(next);
    toast.success(message);
  };

  const handleResetAll = () => {
    const fresh = resetCmsData();
    onChange(fresh);
    setConfirmReset(false);
    toast.success('All website content restored to defaults.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-border bg-surface p-4 sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
            Website &amp; Content Manager (CMS)
          </p>
          <p className="mt-1 text-xs text-muted">
            Upload banners, client logos, Solutions illustrations, blog covers, and case study photos — all changes sync live without editing code.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {confirmReset ? (
            <>
              <button
                type="button"
                onClick={handleResetAll}
                className="h-9 rounded-full bg-red-500 px-4 text-xs font-bold text-white hover:bg-red-600"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2/60 px-4 text-xs font-semibold text-ink transition-colors hover:border-red-500/40 hover:text-red-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface2/80 p-1.5">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-brand text-white shadow-xs'
                  : 'text-ink/80 hover:text-brand'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'hero' && (
        <HeroSlidesEditor
          slides={cms.heroSlides}
          onSave={(heroSlides) => commit({ ...cms, heroSlides }, 'Hero banners updated live.')}
        />
      )}

      {subTab === 'logos' && (
        <TrustedLogosEditor
          logos={cms.trustedLogos}
          onSave={(trustedLogos) => commit({ ...cms, trustedLogos }, 'Trusted By logos updated live.')}
        />
      )}

      {subTab === 'illustrations' && (
        <SolutionsIllustrationsEditor
          illustrations={cms.solutionIllustrations}
          onSave={(solutionIllustrations) =>
            commit({ ...cms, solutionIllustrations }, 'Solutions illustrations updated live.')
          }
        />
      )}

      {subTab === 'copy' && (
        <SiteCopyEditor
          copy={cms.siteCopy}
          onSave={(siteCopy) => commit({ ...cms, siteCopy }, 'CTA banner, About banner & copywriting updated live.')}
        />
      )}

      {subTab === 'addons' && (
        <AddonsEditor
          addons={cms.addons}
          onSave={(addons) => commit({ ...cms, addons }, 'Modular add-ons synced to Solutions & Wizard.')}
        />
      )}

      {subTab === 'blog' && (
        <BlogEditor
          articles={cms.blogArticles}
          onSave={(blogArticles) => commit({ ...cms, blogArticles }, 'Blog articles updated live.')}
        />
      )}

      {subTab === 'cases' && (
        <CaseStudiesEditor
          studies={cms.caseStudies}
          onSave={(caseStudies) => commit({ ...cms, caseStudies }, 'Case studies updated live.')}
        />
      )}
    </div>
  );
}

/* ---------- 1. Hero Banners Editor ---------- */

function HeroSlidesEditor({
  slides,
  onSave,
}: {
  slides: CmsHeroSlide[];
  onSave: (next: CmsHeroSlide[]) => void;
}) {
  const [draft, setDraft] = useState<CmsHeroSlide[]>(slides);

  const updateSlide = (idx: number, patch: Partial<CmsHeroSlide>) => {
    setDraft((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addSlide = () => {
    setDraft((prev) => [
      ...prev,
      {
        id: `slide-${Date.now().toString(36)}`,
        headline: 'New Event Experience Banner',
        description: 'Describe your flagship campaign or ticketing launch headline here.',
        image: CMS_IMAGE_PRESETS[0].url,
      },
    ]);
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    const copy = [...draft];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setDraft(copy);
  };

  const removeSlide = (idx: number) => {
    if (draft.length <= 1) {
      toast.error('At least one hero banner slide is required.');
      return;
    }
    setDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-extrabold text-ink">
          Homepage Hero Banners ({draft.length})
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={addSlide}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Banner Slide</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save &amp; Publish</span>
          </button>
        </div>
      </div>

      {draft.map((slide, idx) => (
        <div key={slide.id} className="tixfly-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-soft-purple px-3 py-0.5 text-[11px] font-bold text-brand dark:text-lime">
              Slide {idx + 1}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveSlide(idx, -1)}
                aria-label="Move up"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-ink disabled:opacity-35"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === draft.length - 1}
                onClick={() => moveSlide(idx, 1)}
                aria-label="Move down"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-ink disabled:opacity-35"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeSlide(idx)}
                aria-label="Remove slide"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <CmsImageUploadField
            label="Hero Banner Image"
            value={slide.image}
            onChange={(image) => updateSlide(idx, { image })}
            recommendedSize="1920 × 1080 px"
            recommendedRatio="16:9"
            formats="JPG, WebP, PNG"
            maxSizeMB={2}
            previewAspect="video"
          />

          <div className="grid gap-3">
            <label className="block">
              <span className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
                <span>Headline</span>
                <span className="text-[10px] font-medium normal-case text-muted/80">
                  Tekan Enter untuk atur penggalan baris
                </span>
              </span>
              <textarea
                rows={2}
                value={slide.headline}
                onChange={(e) => updateSlide(idx, { headline: e.target.value })}
                className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
                <span>Description</span>
                <span className="text-[10px] font-medium normal-case text-muted/80">
                  Tekan Enter untuk atur penggalan baris
                </span>
              </span>
              <textarea
                rows={3}
                value={slide.description}
                onChange={(e) => updateSlide(idx, { description: e.target.value })}
                className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- 2. Trusted By Client Logos Editor ---------- */

function TrustedLogosEditor({
  logos,
  onSave,
}: {
  logos: CmsPartnerLogo[];
  onSave: (next: CmsPartnerLogo[]) => void;
}) {
  const [draft, setDraft] = useState<CmsPartnerLogo[]>(logos);

  const updateLogo = (idx: number, patch: Partial<CmsPartnerLogo>) => {
    setDraft((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const addLogo = () => {
    setDraft((prev) => [
      {
        id: `partner-${Date.now().toString(36)}`,
        name: 'New Client Brand',
        category: 'Event Partner',
      },
      ...prev,
    ]);
  };

  const moveLogo = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    const copy = [...draft];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setDraft(copy);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-ink">
            &ldquo;Trusted By&rdquo; Client Logos ({draft.length})
          </h3>
          <p className="text-xs text-muted">
            Add unlimited client logos shown in the Hero marquee strip.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={addLogo}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Client Logo</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Logos</span>
          </button>
        </div>
      </div>

      {/* Spec Recommendation Card */}
      <div className="rounded-[16px] border border-brand/25 bg-soft-purple/55 p-4 text-xs text-ink">
        <p className="font-extrabold text-brand dark:text-lime">
          Rekomendasi Spesifikasi Logo Client (Trusted By)
        </p>
        <p className="mt-1 leading-relaxed text-muted">
          Format <strong className="text-ink">PNG atau SVG transparan</strong> dengan warna <strong className="text-ink">putih / monochrome terang</strong> (agar terbaca jelas di background hero gelap) · Ukuran ideal <strong className="text-ink">240 × 80 px</strong> (min. tinggi 80 px) · Rasio <strong className="text-ink">3:1 landscape</strong> · Ukuran file maks. <strong className="text-ink">0.5 MB</strong> per logo. Jika belum upload gambar, nama client otomatis ditampilkan sebagai wordmark teks.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {draft.map((logo, idx) => (
          <div key={logo.id} className="tixfly-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-brand dark:text-lime">
                Logo #{idx + 1}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveLogo(idx, -1)}
                  aria-label="Move up"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-ink disabled:opacity-35"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.length - 1}
                  onClick={() => moveLogo(idx, 1)}
                  aria-label="Move down"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-ink disabled:opacity-35"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Delete ${logo.name}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                  Brand Name
                </span>
                <input
                  type="text"
                  value={logo.name}
                  onChange={(e) => updateLogo(idx, { name: e.target.value })}
                  className="h-9 w-full rounded-[10px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                  Category / Role
                </span>
                <input
                  type="text"
                  value={logo.category}
                  onChange={(e) => updateLogo(idx, { category: e.target.value })}
                  className="h-9 w-full rounded-[10px] border border-border bg-surface2/55 px-3 text-xs text-ink focus:border-brand focus:outline-none"
                />
              </label>
            </div>

            <CmsImageUploadField
              value={logo.logoUrl}
              onChange={(logoUrl) => updateLogo(idx, { logoUrl })}
              onReset={() => updateLogo(idx, { logoUrl: undefined })}
              resetLabel="Use Text"
              recommendedSize="240 × 80 px"
              recommendedRatio="3:1"
              formats="SVG, PNG, WebP transparan"
              maxSizeMB={0.5}
              previewAspect="logo"
              darkPreview
              compact
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 3. Solutions Illustrations Editor ---------- */

const ILLUSTRATION_SLOTS: Array<{
  key: keyof CmsSolutionIllustrations;
  title: string;
  desc: string;
}> = [
  {
    key: 'hero',
    title: 'Solutions Hero Illustration',
    desc: 'Appears on the right side of the top Solutions hero section.',
  },
  {
    key: 'ecosystem',
    title: '01 · Ticketing Ecosystem Illustration',
    desc: 'Appears beside the Core Ticketing pillar.',
  },
  {
    key: 'discovery',
    title: '02 · Event Discovery Catalog Illustration',
    desc: 'Appears beside the Public Marketplace pillar.',
  },
  {
    key: 'addons',
    title: '03 · Modular Add-ons Illustration',
    desc: 'Appears beside the Operational Suite pillar.',
  },
];

function SolutionsIllustrationsEditor({
  illustrations,
  onSave,
}: {
  illustrations: CmsSolutionIllustrations;
  onSave: (next: CmsSolutionIllustrations) => void;
}) {
  const [draft, setDraft] = useState<CmsSolutionIllustrations>(illustrations);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-ink">
            Solutions Page Illustrations
          </h3>
          <p className="text-xs text-muted">
            Upload custom transparent artwork to replace any default SVG illustration on /solutions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Illustrations</span>
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {ILLUSTRATION_SLOTS.map((slot) => (
          <div key={slot.key} className="tixfly-card p-5 space-y-3">
            <div>
              <p className="text-sm font-extrabold text-ink">{slot.title}</p>
              <p className="mt-0.5 text-xs text-muted">{slot.desc}</p>
            </div>
            <CmsImageUploadField
              value={draft[slot.key]}
              onChange={(url) => setDraft({ ...draft, [slot.key]: url })}
              onReset={() => setDraft({ ...draft, [slot.key]: undefined })}
              resetLabel="Use Default SVG"
              recommendedSize="800 × 600 px"
              recommendedRatio="4:3"
              formats="SVG, PNG, WebP transparan"
              maxSizeMB={1}
              previewAspect="illustration"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 4. Site Copywriting & About Banner Editor ---------- */

function SiteCopyEditor({
  copy,
  onSave,
}: {
  copy: CmsData['siteCopy'];
  onSave: (next: CmsData['siteCopy']) => void;
}) {
  const [draft, setDraft] = useState(copy);

  return (
    <div className="tixfly-card space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h3 className="text-base font-extrabold text-ink">
            CTA Banner, About Us Banner &amp; Copywriting
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            Customize both the bottom homepage CTA banner and the About Us rounded header banner via image upload.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Banners &amp; Copy</span>
        </button>
      </div>

      <div className="space-y-4">
        <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
          Homepage CTA Banner (Bottom Purple Card)
        </p>

        <CmsImageUploadField
          label="CTA Banner Background Image (Optional)"
          value={draft.ctaBannerImage}
          onChange={(ctaBannerImage) => setDraft({ ...draft, ctaBannerImage })}
          onReset={() => setDraft({ ...draft, ctaBannerImage: undefined })}
          resetLabel="Use Default Gradient"
          recommendedSize="1600 × 480 px"
          recommendedRatio="10:3 (wide banner)"
          formats="JPG, WebP, PNG"
          maxSizeMB={1.5}
          previewAspect="banner"
          darkPreview
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>CTA Headline</span>
              <span className="text-[10px] font-medium normal-case text-muted/80">
                Tekan Enter untuk atur penggalan baris
              </span>
            </span>
            <textarea
              rows={2}
              value={draft.ctaHeadline}
              onChange={(e) => setDraft({ ...draft, ctaHeadline: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>CTA Description</span>
              <span className="text-[10px] font-medium normal-case text-muted/80">
                Tekan Enter untuk atur penggalan baris
              </span>
            </span>
            <textarea
              rows={3}
              value={draft.ctaDescription}
              onChange={(e) => setDraft({ ...draft, ctaDescription: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              CTA Button Label
            </span>
            <input
              type="text"
              value={draft.ctaButtonLabel}
              onChange={(e) => setDraft({ ...draft, ctaButtonLabel: e.target.value })}
              className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3.5 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              Footer Tagline
            </span>
            <input
              type="text"
              value={draft.footerTagline}
              onChange={(e) => setDraft({ ...draft, footerTagline: e.target.value })}
              className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3.5 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="border-t border-border pt-5 space-y-4">
        <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
          About Us Page &amp; Rounded Banner
        </p>

        <CmsImageUploadField
          label="About Us Header Banner Image"
          value={draft.aboutBannerImage}
          onChange={(aboutBannerImage) => setDraft({ ...draft, aboutBannerImage })}
          recommendedSize="1600 × 600 px"
          recommendedRatio="8:3 (panoramic)"
          formats="JPG, WebP, PNG"
          maxSizeMB={1.5}
          previewAspect="banner"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              Banner Label
            </span>
            <input
              type="text"
              value={draft.aboutTagline}
              onChange={(e) => setDraft({ ...draft, aboutTagline: e.target.value })}
              className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3.5 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              Banner Subtitle
            </span>
            <textarea
              rows={2}
              value={draft.aboutSubline}
              onChange={(e) => setDraft({ ...draft, aboutSubline: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>About Headline</span>
              <span className="text-[10px] font-medium normal-case text-muted/80">
                Tekan Enter untuk atur penggalan baris
              </span>
            </span>
            <textarea
              rows={2}
              value={draft.aboutHeadline}
              onChange={(e) => setDraft({ ...draft, aboutHeadline: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              About Lead Paragraph
            </span>
            <textarea
              rows={3}
              value={draft.aboutLead}
              onChange={(e) => setDraft({ ...draft, aboutLead: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

/* ---------- 5. Modular Add-ons Editor ---------- */

function AddonsEditor({
  addons,
  onSave,
}: {
  addons: AddonConfig[];
  onSave: (next: AddonConfig[]) => void;
}) {
  const [draft, setDraft] = useState<AddonConfig[]>(addons);

  const updateAddon = (idx: number, patch: Partial<AddonConfig>) => {
    setDraft((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const addAddon = () => {
    setDraft((prev) => [
      {
        id: `custom_${Date.now().toString(36)}`,
        name: 'New Modular Add-on',
        model: 'fixed_per_event',
        price: 1_000_000,
        description: 'Describe what this modular add-on provides for organizers.',
        label: 'All Events',
        suitableFor: ['Music & Concerts', 'Exhibitions & Expos'],
        tags: ['Modular', 'New'],
      },
      ...prev,
    ]);
  };

  const toggleCategory = (idx: number, cat: EventCategory) => {
    setDraft((prev) =>
      prev.map((a, i) => {
        if (i !== idx) return a;
        const has = a.suitableFor.includes(cat);
        return {
          ...a,
          suitableFor: has
            ? a.suitableFor.filter((c) => c !== cat)
            : [...a.suitableFor, cat],
        };
      }),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-extrabold text-ink">
          Modular Add-ons Catalog ({draft.length})
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={addAddon}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Module</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save &amp; Sync</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4">
        {draft.map((addon, idx) => (
          <div key={addon.id} className="tixfly-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-bold text-brand dark:text-lime tabular-nums">
                {addon.id} · {formatIDR(addon.price)}
              </p>
              <button
                type="button"
                onClick={() => setDraft((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`Remove ${addon.name}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                  Module Name
                </span>
                <input
                  type="text"
                  value={addon.name}
                  onChange={(e) => updateAddon(idx, { name: e.target.value })}
                  className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                  Price (IDR)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={String(addon.price)}
                  onChange={(e) =>
                    updateAddon(idx, { price: Number(e.target.value.replace(/\D/g, '')) || 0 })
                  }
                  className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                />
              </label>

              <div>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                  Billing Model
                </span>
                <PillDropdown
                  value={addon.model}
                  onChange={(model) => updateAddon(idx, { model: model as AddonConfig['model'] })}
                  ariaLabel="Billing model"
                  variant="surface"
                  options={ADDON_MODEL_OPTS}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                  Suitability Label
                </span>
                <input
                  type="text"
                  value={addon.label}
                  onChange={(e) => updateAddon(idx, { label: e.target.value })}
                  className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                  Tags (comma separated)
                </span>
                <input
                  type="text"
                  value={addon.tags.join(', ')}
                  onChange={(e) =>
                    updateAddon(idx, {
                      tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                    })
                  }
                  className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Description
              </span>
              <input
                type="text"
                value={addon.description}
                onChange={(e) => updateAddon(idx, { description: e.target.value })}
                className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </label>

            <div>
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Recommended For Categories (Wizard Logic)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_CATEGORIES.map((cat) => {
                  const selected = addon.suitableFor.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(idx, cat)}
                      className={`h-7 rounded-full border px-2.5 text-[11px] font-semibold transition-colors ${
                        selected
                          ? 'border-brand bg-soft-purple text-brand dark:text-lime'
                          : 'border-border bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 6. Blog Articles Editor ---------- */

function BlogEditor({
  articles,
  onSave,
}: {
  articles: CmsBlogArticle[];
  onSave: (next: CmsBlogArticle[]) => void;
}) {
  const [draft, setDraft] = useState<CmsBlogArticle[]>(articles);

  const updateArticle = (idx: number, patch: Partial<CmsBlogArticle>) => {
    setDraft((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const addArticle = () => {
    const newItem: CmsBlogArticle = {
      id: `post-${Date.now().toString(36)}`,
      category: 'Ticketing',
      title: 'New Event Guide Article',
      excerpt: 'Write a concise summary that shows on the blog card grid.',
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      readTime: '3 min read',
      author: 'TixFly Editorial',
      image: CMS_IMAGE_PRESETS[1].url,
      imageAlt: 'Event guide cover',
      content: ['Write your article paragraph here. Separate multiple paragraphs with blank lines.'],
    };
    setDraft((prev) => [newItem, ...prev]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-extrabold text-ink">
          Blog Articles ({draft.length})
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={addArticle}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Article</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Publish Blog</span>
          </button>
        </div>
      </div>

      {draft.map((article, idx) => (
        <div key={article.id} className="tixfly-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-brand dark:text-lime">
              {article.category} · {article.date}
            </span>
            <button
              type="button"
              onClick={() => setDraft((prev) => prev.filter((_, i) => i !== idx))}
              aria-label={`Delete ${article.title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <CmsImageUploadField
            label="Article Cover Image"
            value={article.image}
            onChange={(image) => updateArticle(idx, { image })}
            recommendedSize="1280 × 720 px"
            recommendedRatio="16:9"
            formats="JPG, WebP, PNG"
            maxSizeMB={1.5}
            previewAspect="video"
          />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Title
              </span>
              <input
                type="text"
                value={article.title}
                onChange={(e) => updateArticle(idx, { title: e.target.value })}
                className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
              />
            </label>
            <div>
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Category
              </span>
              <PillDropdown
                value={article.category}
                onChange={(category) => updateArticle(idx, { category: category as CmsBlogCategory })}
                ariaLabel="Blog category"
                variant="surface"
                options={BLOG_CATEGORY_OPTS}
              />
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Read Time
              </span>
              <input
                type="text"
                value={article.readTime}
                onChange={(e) => updateArticle(idx, { readTime: e.target.value })}
                className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              Excerpt
            </span>
            <input
              type="text"
              value={article.excerpt}
              onChange={(e) => updateArticle(idx, { excerpt: e.target.value })}
              className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              Body Paragraphs (blank line separates paragraphs)
            </span>
            <textarea
              rows={3}
              value={article.content.join('\n\n')}
              onChange={(e) =>
                updateArticle(idx, {
                  content: e.target.value.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
                })
              }
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-xs text-ink focus:border-brand focus:outline-none"
            />
          </label>
        </div>
      ))}
    </div>
  );
}

/* ---------- 7. Case Studies Editor ---------- */

function CaseStudiesEditor({
  studies,
  onSave,
}: {
  studies: CmsCaseStudy[];
  onSave: (next: CmsCaseStudy[]) => void;
}) {
  const [draft, setDraft] = useState<CmsCaseStudy[]>(studies);

  const updateStudy = (idx: number, patch: Partial<CmsCaseStudy>) => {
    setDraft((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-extrabold text-ink">
          Portfolio Case Studies ({draft.length})
        </h3>
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Case Studies</span>
        </button>
      </div>

      {draft.map((study, idx) => (
        <div key={study.slug} className="tixfly-card p-5 space-y-4">
          <p className="text-xs font-bold text-brand dark:text-lime">
            /case-studies/{study.slug}
          </p>

          <CmsImageUploadField
            label="Case Study Hero Cover Image"
            value={study.heroImage}
            onChange={(heroImage) => updateStudy(idx, { heroImage })}
            recommendedSize="1600 × 900 px"
            recommendedRatio="16:9"
            formats="JPG, WebP, PNG"
            maxSizeMB={1.5}
            previewAspect="video"
          />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Event Title
              </span>
              <input
                type="text"
                value={study.title}
                onChange={(e) => updateStudy(idx, { title: e.target.value })}
                className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Client
              </span>
              <input
                type="text"
                value={study.client}
                onChange={(e) => updateStudy(idx, { client: e.target.value })}
                className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Date &amp; Time Range
              </span>
              <input
                type="text"
                value={study.date}
                onChange={(e) => updateStudy(idx, { date: e.target.value })}
                className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
              Summary
            </span>
            <textarea
              rows={2}
              value={study.summary}
              onChange={(e) => updateStudy(idx, { summary: e.target.value })}
              className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-xs text-ink focus:border-brand focus:outline-none"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Challenge
              </span>
              <textarea
                rows={2}
                value={study.challenge}
                onChange={(e) => updateStudy(idx, { challenge: e.target.value })}
                className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                Solution
              </span>
              <textarea
                rows={2}
                value={study.solution}
                onChange={(e) => updateStudy(idx, { solution: e.target.value })}
                className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}
