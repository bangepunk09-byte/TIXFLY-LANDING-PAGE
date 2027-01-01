import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  ExternalLink,
  LayoutDashboard,
  Lock,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  Search,
  Settings2,
  Ticket,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CmsManagerPanel } from '../components/CmsManagerPanel';
import { useAuthModal } from '../components/LoginModal';
import { PillDropdown } from '../components/PillDropdown';
import { PlatformFeeInfoCard } from '../components/PlatformFeeInfoCard';
import { getCurrentOrganizer } from '../data/auth';
import { loadCmsData, type CmsData } from '../data/cms';
import { useLanguage } from '../lib/i18n';
import { formatIDR } from '../data/pricingConfig';
import {
  clearProvisionWelcomeReceipt,
  loadProvisionWelcomeReceipt,
  type ProvisionWelcomeReceipt,
} from '../data/packageProvisioning';
import {
  loadEvents,
  loadOrders,
  loadTickets,
  saveEvents,
} from '../data/storage';
import type { EventItem, EventStatus, OrganizerAccount } from '../types/tixfly';

type DashboardTab = 'overview' | 'events' | 'orders' | 'attendees' | 'cms';

const TAB_ITEMS: Array<{ id: DashboardTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'events', label: 'My Events', icon: CalendarDays },
  { id: 'orders', label: 'Orders & Revenue', icon: ReceiptText },
  { id: 'attendees', label: 'Attendees & Tickets', icon: Users },
  { id: 'cms', label: 'Content Manager (CMS)', icon: Settings2 },
];

const STATUS_OPTIONS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'sold-out', label: 'Sold Out' },
  { value: 'completed', label: 'Completed' },
];

export function OrganizerDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { openLoginModal, openRegisterModal } = useAuthModal();
  const { isId } = useLanguage();
  const [organizer, setOrganizer] = useState<OrganizerAccount | null>(() =>
    getCurrentOrganizer(),
  );

  const initialTab = (searchParams.get('tab') as DashboardTab | null) ?? 'overview';
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    TAB_ITEMS.some((t) => t.id === initialTab) ? initialTab : 'overview',
  );

  const [events, setEvents] = useState<EventItem[]>(() => loadEvents());
  const [orders, setOrders] = useState(() => loadOrders());
  const [tickets, setTickets] = useState(() => loadTickets());
  const [cms, setCms] = useState<CmsData>(() => loadCmsData());
  const [welcomeReceipt, setWelcomeReceipt] = useState<ProvisionWelcomeReceipt | null>(() =>
    loadProvisionWelcomeReceipt(),
  );

  const [eventSearch, setEventSearch] = useState('');
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      setOrganizer(getCurrentOrganizer());
      setEvents(loadEvents());
      setOrders(loadOrders());
      setTickets(loadTickets());
      setWelcomeReceipt(loadProvisionWelcomeReceipt());
    };
    window.addEventListener('tixfly-auth-change', syncAuth);
    window.addEventListener('tixfly-provisioned', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('tixfly-auth-change', syncAuth);
      window.removeEventListener('tixfly-provisioned', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as DashboardTab | null;
    if (tabParam && TAB_ITEMS.some((t) => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
    if (searchParams.get('provisioned')) {
      setEvents(loadEvents());
      setWelcomeReceipt(loadProvisionWelcomeReceipt());
    }
  }, [searchParams]);

  const switchTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (tab === 'overview') {
      searchParams.delete('tab');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
  };

  const kpis = useMemo(() => {
    const paidOrders = orders.filter((o) => o.status === 'paid');
    const ordersGmv = paidOrders.reduce((s, o) => s + o.subtotal, 0);
    const ordersFees = paidOrders.reduce((s, o) => s + o.platformFee, 0);
    const catalogSold = events.reduce(
      (sum, ev) => sum + ev.tickets.reduce((tSum, t) => tSum + t.sold, 0),
      0,
    );
    const catalogQuota = events.reduce(
      (sum, ev) => sum + ev.tickets.reduce((tSum, t) => tSum + t.quota, 0),
      0,
    );
    return {
      totalEvents: events.length,
      catalogSold,
      catalogQuota,
      paidOrdersCount: paidOrders.length,
      ordersGmv,
      ordersFees,
      issuedTickets: tickets.length,
    };
  }, [events, orders, tickets]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q),
    );
  }, [events, eventSearch]);

  const filteredTickets = useMemo(() => {
    const q = attendeeSearch.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        t.holderName.toLowerCase().includes(q) ||
        t.holderEmail.toLowerCase().includes(q) ||
        t.eventTitle.toLowerCase().includes(q),
    );
  }, [tickets, attendeeSearch]);

  const handleUpdateEventStatus = (eventId: string, status: EventStatus) => {
    const next = events.map((e) => (e.id === eventId ? { ...e, status } : e));
    setEvents(next);
    saveEvents(next);
    toast.success(`Event status updated to "${status}".`);
  };

  const handleDeleteEvent = (eventId: string) => {
    const next = events.filter((e) => e.id !== eventId);
    setEvents(next);
    saveEvents(next);
    setPendingDeleteId(null);
    toast.success('Event removed from catalog.');
  };

  const activeModuleIds = useMemo(() => {
    const set = new Set<string>();
    events.forEach((ev) => {
      (ev.activatedAddons ?? []).forEach((id) => set.add(id));
    });
    return set;
  }, [events]);

  const primaryEvent = events[0];

  if (!organizer) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[128px]">
        <div className="mx-auto max-w-lg px-4">
          <div className="tixfly-card p-8 text-center">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-purple text-brand dark:text-lime">
              <Lock className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold text-ink">
              Organizer Workspace
            </h1>
            <p className="mt-2 text-sm text-muted">
              Log in or register your organizer account to manage events, revenue, attendees, and the website Content Manager (CMS).
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={openLoginModal}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
              >
                <span>Log In</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={openRegisterModal}
                className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
              >
                Register Account
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[104px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Workspace Header */}
        <div className="flex flex-col justify-between gap-5 border-b border-border pb-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              Organizer &amp; Admin Workspace
            </p>
            <h1 className="mt-1 text-[clamp(1.85rem,3.2vw,2.65rem)] font-extrabold tracking-[-0.03em] text-ink">
              {organizer.clientName}
            </h1>
            <p className="mt-1 text-sm text-muted">
              PIC: {organizer.picName} · {organizer.email} · Microsite:{' '}
              <span className="font-semibold text-ink">{organizer.micrositeUrl}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{isId ? 'Lihat Website Publik' : 'View Public Site'}</span>
            </Link>
            <Link
              to="/ticket-builder"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand dark:hover:text-lime"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Ticket Builder</span>
            </Link>
            <Link
              to="/create-event"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white shadow-xs hover:bg-brand-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isId ? 'Buat Event' : 'Create Event'}</span>
            </Link>
          </div>
        </div>

        {/* Workspace Tab Switcher */}
        <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-full border border-border bg-surface2/75 p-1.5 w-fit">
          {TAB_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`relative inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-white' : 'text-ink/80 hover:text-brand'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="organizer-nav-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Body */}
        <div className="mt-8">
          {/* ---------- 1. Overview ---------- */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {welcomeReceipt && (
                <div className="flex flex-col justify-between gap-4 rounded-[22px] border border-brand/35 bg-soft-purple/55 p-5 sm:flex-row sm:items-center sm:p-6">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                      {welcomeReceipt.isUpgrade
                        ? isId
                          ? 'Modul Baru Berhasil Diaktifkan'
                          : 'New Modules Unlocked'
                        : isId
                          ? 'Pembayaran Diterima · Dashboard Langsung Jadi'
                          : 'Package Active · Workspace Ready'}
                    </p>
                    <h2 className="mt-1 text-lg font-extrabold text-ink">
                      {welcomeReceipt.eventTitle}
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                      {welcomeReceipt.addonBillingMode === 'revenue_deduction' &&
                      (welcomeReceipt.addonTotal ?? 0) > 0
                        ? isId
                          ? `Kode ${welcomeReceipt.orderId} · Add-on (${formatIDR(welcomeReceipt.addonTotal ?? 0)}) dipotong dari revenue penjualan tiket (Rp0 di awal).`
                          : `Order ${welcomeReceipt.orderId} · Add-ons (${formatIDR(welcomeReceipt.addonTotal ?? 0)}) deducted from ticket revenue (Rp0 upfront).`
                        : isId
                          ? `Invoice ${welcomeReceipt.orderId} selesai (${formatIDR(welcomeReceipt.totalDuePaid)}). ${welcomeReceipt.activatedAddons.length > 0 ? `${welcomeReceipt.activatedAddons.length} modul aktif & siap dipakai.` : 'Sistem ticketing & QR sudah aktif.'}`
                          : `Order ${welcomeReceipt.orderId} settled (${formatIDR(welcomeReceipt.totalDuePaid)}). ${welcomeReceipt.activatedAddons.length} active module(s) ready.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {welcomeReceipt.eventSlug && (
                      <Link
                        to={`/events/${welcomeReceipt.eventSlug}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Buka Halaman Event' : 'Open Live Event'}</span>
                      </Link>
                    )}
                    <Link
                      to="/ticket-builder"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink hover:border-brand"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ticket Builder</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        clearProvisionWelcomeReceipt();
                        setWelcomeReceipt(null);
                      }}
                      className="h-9 px-2 text-xs font-bold text-muted hover:text-ink"
                    >
                      {isId ? 'Tutup' : 'Dismiss'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="tixfly-card p-5">
                  <div className="flex items-center justify-between text-muted">
                    <span className="text-xs font-bold uppercase tracking-wider">Events Live</span>
                    <CalendarDays className="h-4 w-4 text-brand dark:text-lime" />
                  </div>
                  <p className="mt-2.5 text-3xl font-extrabold text-ink tabular-nums">
                    <AnimatedNumber value={kpis.totalEvents} />
                  </p>
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    {kpis.catalogSold.toLocaleString('id-ID')} / {kpis.catalogQuota.toLocaleString('id-ID')} tickets sold
                  </p>
                </div>

                <div className="tixfly-card p-5">
                  <div className="flex items-center justify-between text-muted">
                    <span className="text-xs font-bold uppercase tracking-wider">Checkout GMV</span>
                    <TrendingUp className="h-4 w-4 text-brand dark:text-lime" />
                  </div>
                  <p className="mt-2.5 text-3xl font-extrabold text-ink tabular-nums">
                    <AnimatedNumber value={kpis.ordersGmv} format={(v) => formatIDR(Math.round(v))} />
                  </p>
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    {kpis.paidOrdersCount} paid guest checkout orders
                  </p>
                </div>

                <div className="tixfly-card p-5">
                  <div className="flex items-center justify-between text-muted">
                    <span className="text-xs font-bold uppercase tracking-wider">Tiered Fees</span>
                    <ReceiptText className="h-4 w-4 text-brand dark:text-lime" />
                  </div>
                  <p className="mt-2.5 text-3xl font-extrabold text-brand tabular-nums dark:text-lime">
                    <AnimatedNumber value={kpis.ordersFees} format={(v) => formatIDR(Math.round(v))} />
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Flat Rp3.000 (≤100k) · 4% (&gt;100k)
                  </p>
                </div>

                <div className="tixfly-card p-5">
                  <div className="flex items-center justify-between text-muted">
                    <span className="text-xs font-bold uppercase tracking-wider">QR E-Tickets</span>
                    <QrCode className="h-4 w-4 text-brand dark:text-lime" />
                  </div>
                  <p className="mt-2.5 text-3xl font-extrabold text-ink tabular-nums">
                    <AnimatedNumber value={kpis.issuedTickets} />
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Minted locally from paid checkouts
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
                <div className="tixfly-card p-6">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
                    <h2 className="text-base font-extrabold text-ink">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => switchTab('orders')}
                      className="text-xs font-bold text-brand hover:underline dark:text-lime"
                    >
                      View all →
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <div className="py-10 text-center">
                      <Ticket className="mx-auto h-7 w-7 text-muted/60" />
                      <p className="mt-2 text-sm font-semibold text-ink">No guest orders yet</p>
                      <p className="mt-1 text-xs text-muted">
                        Complete a test ticket purchase on any event page to see live revenue and QR passes here.
                      </p>
                      <Link
                        to="/events"
                        className="mt-4 inline-flex h-9 items-center rounded-full border border-border bg-surface2 px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
                      >
                        Browse Events
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {orders.slice(0, 5).map((order) => (
                        <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                          <div className="min-w-0">
                            <p className="font-bold text-ink truncate">{order.eventTitle}</p>
                            <p className="text-xs text-muted truncate">
                              {order.id} · {order.buyer.fullName}
                            </p>
                          </div>
                          <div className="text-right tabular-nums">
                            <p className="font-extrabold text-ink">{formatIDR(order.buyerTotal)}</p>
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                order.status === 'paid'
                                  ? 'bg-soft-lime text-[#2D6A00] dark:text-lime'
                                  : 'bg-surface2 text-muted'
                              }`}
                            >
                              {order.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-5">
                  <PlatformFeeInfoCard />

                  <div className="rounded-[22px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-6 text-white">
                    <p className="text-xs font-bold uppercase tracking-wider text-lime">
                      Full Site Control
                    </p>
                    <h2 className="mt-1.5 text-lg font-extrabold">
                      Customize Landing Page &amp; Content
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-white/80">
                      Update Hero banners, copywriting, About banner, modular add-ons, Blog articles, and Case Studies without touching code.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTab('cms')}
                      className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-lime text-xs font-extrabold text-black transition-transform hover:scale-[1.01]"
                    >
                      <Settings2 className="h-4 w-4" />
                      <span>Open Content Manager</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Provisioned Modules & Purchase Bridge */}
              <div className="tixfly-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h2 className="text-base font-extrabold text-ink">
                      {isId ? 'Modul TixFly & Jembatan Upgrade' : 'Active Modules & Package Upgrades'}
                    </h2>
                    <p className="text-xs text-muted">
                      {isId
                        ? `${activeModuleIds.size} modul aktif di workspace kamu · Tambah modul kapan saja lewat Purchase.`
                        : `${activeModuleIds.size} module(s) active in your workspace · Unlock additional modules anytime.`}
                    </p>
                  </div>
                  <Link
                    to={primaryEvent ? `/purchase?eventId=${primaryEvent.id}` : '/purchase'}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-xs font-extrabold text-black hover:scale-[1.01]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Beli / Tambah Modul' : 'Purchase Module'}</span>
                  </Link>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {Object.values(cms.addons).slice(0, 6).map((addon) => {
                    const isUnlocked = activeModuleIds.has(addon.id);
                    return (
                      <div
                        key={addon.id}
                        className="flex flex-col justify-between rounded-[16px] border border-border bg-surface2/45 p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-extrabold text-ink">{addon.name}</h3>
                            <span
                              className={`text-[11px] font-bold ${
                                isUnlocked ? 'text-emerald-600 dark:text-lime' : 'text-muted'
                              }`}
                            >
                              {isUnlocked
                                ? isId
                                  ? 'Aktif'
                                  : 'Active'
                                : addon.model === 'fixed_per_person'
                                  ? `${formatIDR(addon.price)}/org`
                                  : formatIDR(addon.price)}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                            {addon.description}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[11px] font-bold">
                          {isUnlocked ? (
                            <Link
                              to={
                                addon.id === 'qrCheckin'
                                  ? '/ticket-builder'
                                  : '/organizer?tab=events'
                              }
                              className="text-brand hover:underline dark:text-lime"
                            >
                              {isId ? 'Buka Alat Modul →' : 'Open Module Tool →'}
                            </Link>
                          ) : (
                            <Link
                              to={
                                primaryEvent
                                  ? `/purchase?eventId=${primaryEvent.id}&module=${addon.id}`
                                  : `/purchase?module=${addon.id}`
                              }
                              className="text-ink hover:text-brand dark:hover:text-lime"
                            >
                              {isId ? 'Beli & Aktifkan →' : 'Purchase & Unlock →'}
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ---------- 2. My Events ---------- */}
          {activeTab === 'events' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="relative flex w-full max-w-sm items-center">
                  <Search className="pointer-events-none absolute left-4 h-4 w-4 text-muted" />
                  <input
                    type="text"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    placeholder="Search events by title, city, or category..."
                    className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </label>

                <Link
                  to="/create-event"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-xs font-bold text-white hover:bg-brand-hover"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Event</span>
                </Link>
              </div>

              <div className="grid gap-4">
                {filteredEvents.map((ev) => {
                  const sold = ev.tickets.reduce((s, t) => s + t.sold, 0);
                  const quota = ev.tickets.reduce((s, t) => s + t.quota, 0);
                  const pct = quota > 0 ? Math.min(100, Math.round((sold / quota) * 100)) : 0;

                  return (
                    <div key={ev.id} className="tixfly-card p-5">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-soft-purple px-2.5 py-0.5 text-[11px] font-bold text-brand dark:text-lime">
                              {ev.category}
                            </span>
                            <span className="text-xs font-medium text-muted tabular-nums">
                              {ev.displayDate} · {ev.time}
                            </span>
                          </div>
                          <h3 className="mt-2 text-lg font-extrabold text-ink truncate">
                            {ev.title}
                          </h3>
                          <p className="text-xs text-muted">
                            {ev.venue}, {ev.city} · Starting from {formatIDR(ev.startingPrice)}
                          </p>

                          <div className="mt-3 max-w-md">
                            <div className="mb-1 flex justify-between text-[11px] font-semibold text-muted tabular-nums">
                              <span>Tickets sold</span>
                              <span>{sold.toLocaleString('id-ID')} / {quota.toLocaleString('id-ID')} ({pct}%)</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-surface2">
                              <div
                                className="h-full rounded-full bg-brand transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {ev.activatedAddons && ev.activatedAddons.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {ev.activatedAddons.map((id) => (
                                <span
                                  key={id}
                                  className="rounded-full bg-soft-lime px-2.5 py-0.5 text-[10px] font-bold text-[#2D6A00] dark:text-lime"
                                >
                                  Add-on: {id}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <div className="w-[140px]">
                            <PillDropdown
                              value={ev.status}
                              onChange={(st) => handleUpdateEventStatus(ev.id, st as EventStatus)}
                              ariaLabel={`Change status for ${ev.title}`}
                              variant="surface"
                              options={STATUS_OPTIONS}
                            />
                          </div>
                          <Link
                            to={`/events/${ev.slug}`}
                            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Live Page</span>
                          </Link>

                          {pendingDeleteId === ev.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteEvent(ev.id)}
                                className="h-11 rounded-full bg-red-500 px-4 text-xs font-bold text-white"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="h-11 rounded-full border border-border px-3 text-xs font-semibold text-ink"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(ev.id)}
                              aria-label={`Remove ${ev.title}`}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-muted hover:border-red-500/40 hover:text-red-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------- 3. Orders & Revenue ---------- */}
          {activeTab === 'orders' && (
            <div className="tixfly-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-5">
                <div>
                  <h2 className="text-base font-extrabold text-ink">Orders &amp; Revenue Ledger</h2>
                  <p className="text-xs text-muted">
                    Synced with guest checkout purchases using TixFly&apos;s 2-tier platform fee model.
                  </p>
                </div>
                <span className="rounded-full bg-soft-purple px-3 py-1 text-xs font-bold text-brand dark:text-lime tabular-nums">
                  {orders.length} orders
                </span>
              </div>

              {orders.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-sm font-semibold text-ink">No orders recorded yet.</p>
                  <p className="mt-1 text-xs text-muted">
                    Try purchasing a ticket via guest checkout to inspect order fee breakdowns here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-border bg-surface2/60 uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-5 py-3.5 font-bold">Order ID</th>
                        <th className="px-5 py-3.5 font-bold">Event</th>
                        <th className="px-5 py-3.5 font-bold">Buyer</th>
                        <th className="px-5 py-3.5 font-bold text-right">Subtotal</th>
                        <th className="px-5 py-3.5 font-bold text-right">Tiered Fee</th>
                        <th className="px-5 py-3.5 font-bold text-right">Grand Total</th>
                        <th className="px-5 py-3.5 font-bold">Status</th>
                        <th className="px-5 py-3.5 font-bold text-right">Pass</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {orders.map((order) => (
                        <tr key={order.id} className="hover:bg-surface2/35">
                          <td className="px-5 py-3.5 font-bold text-ink tabular-nums">{order.id}</td>
                          <td className="px-5 py-3.5 font-semibold text-ink">{order.eventTitle}</td>
                          <td className="px-5 py-3.5 text-muted">
                            {order.buyer.fullName}
                            <br />
                            <span className="text-[11px]">{order.buyer.email}</span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-ink">
                            {formatIDR(order.subtotal)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-brand dark:text-lime">
                            {formatIDR(order.platformFee)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-extrabold tabular-nums text-ink">
                            {formatIDR(order.buyerTotal)}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                order.status === 'paid'
                                  ? 'bg-soft-lime text-[#2D6A00] dark:text-lime'
                                  : order.status === 'failed'
                                    ? 'bg-red-500/15 text-red-500'
                                    : 'bg-surface2 text-muted'
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {order.status === 'paid' ? (
                              <Link
                                to={`/ticket/${order.id}`}
                                className="font-bold text-brand hover:underline dark:text-lime"
                              >
                                View QR
                              </Link>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ---------- 4. Attendees & Tickets ---------- */}
          {activeTab === 'attendees' && (
            <div className="space-y-4">
              <label className="relative flex w-full max-w-sm items-center">
                <Search className="pointer-events-none absolute left-4 h-4 w-4 text-muted" />
                <input
                  type="text"
                  value={attendeeSearch}
                  onChange={(e) => setAttendeeSearch(e.target.value)}
                  placeholder="Search ticket ID, attendee, email..."
                  className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </label>

              <div className="tixfly-card overflow-hidden">
                {filteredTickets.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-sm font-semibold text-ink">No issued e-tickets found.</p>
                    <p className="mt-1 text-xs text-muted">
                      Paid orders automatically mint unique QR passes tracked here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[740px] text-left text-xs">
                      <thead className="border-b border-border bg-surface2/60 uppercase tracking-wider text-muted">
                        <tr>
                          <th className="px-5 py-3.5 font-bold">Ticket ID</th>
                          <th className="px-5 py-3.5 font-bold">Attendee</th>
                          <th className="px-5 py-3.5 font-bold">Event</th>
                          <th className="px-5 py-3.5 font-bold">Tier</th>
                          <th className="px-5 py-3.5 font-bold">Status</th>
                          <th className="px-5 py-3.5 font-bold text-right">Pass</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredTickets.map((t) => (
                          <tr key={t.id} className="hover:bg-surface2/35">
                            <td className="px-5 py-3.5 font-bold text-brand tabular-nums dark:text-lime">
                              {t.id}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-ink">{t.holderName}</p>
                              <p className="text-[11px] text-muted">{t.holderEmail}</p>
                            </td>
                            <td className="px-5 py-3.5 font-medium text-ink">{t.eventTitle}</td>
                            <td className="px-5 py-3.5 text-muted">{t.ticketName}</td>
                            <td className="px-5 py-3.5">
                              <span className="rounded-full bg-soft-lime px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#2D6A00] dark:text-lime">
                                {t.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <Link
                                to={`/ticket/${t.id}`}
                                className="font-bold text-brand hover:underline dark:text-lime"
                              >
                                Open E-Ticket
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- 5. Content Manager (CMS) ---------- */}
          {activeTab === 'cms' && (
            <CmsManagerPanel cms={cms} onChange={setCms} />
          )}
        </div>
      </div>
    </main>
  );
}
