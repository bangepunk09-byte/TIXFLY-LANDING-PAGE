import { findOrganizerByEmail, getCurrentOrganizer, registerOrganizerAccount } from './auth';
import { DEFAULT_SELECTED_PAYMENT_IDS } from './paymentChannels';
import {
  DEFAULT_MICROSITE_URL,
  clearCalculatorDraft,
  pricingConfig,
} from './pricingConfig';
import { loadEvents, saveEvents } from './storage';
import {
  clearEventEmbedDraft,
  loadEventEmbedDraft,
  type EmbeddedEventSeatmap,
} from '../lib/seatmapLocalStore';
import type {
  AddonConfig,
  EventCategory,
  EventFormat,
  EventItem,
  OrganizerAccount,
  PaymentMethod,
} from '../types/tixfly';

const PACKAGE_ORDERS_KEY = 'tixfly_package_orders_v1';
const PROVISION_WELCOME_KEY = 'tixfly_provision_welcome_v1';

export interface PackageTierInput {
  id: string;
  name: string;
  price: number;
  quota: number;
}

export interface PackageOrderRecord {
  id: string;
  status: 'pending' | 'paid';
  setupMode: 'ticketing' | 'standalone';
  existingEventId?: string;
  clientName: string;
  picName: string;
  email: string;
  picWhatsapp: string;
  eventTitle: string;
  category: EventCategory;
  format: EventFormat;
  venue: string;
  city: string;
  startDate: string;
  endDate: string;
  tiers: PackageTierInput[];
  feeResponsibility: 'creator' | 'buyer';
  selectedAddons: string[];
  addonQuantities?: Record<string, number>;
  paymentChannels: string[];
  paymentMethod: PaymentMethod;
  addonTotal: number;
  addonBillingMode?: 'revenue_deduction' | 'upfront';
  totalDueNow: number;
  coverImage?: string;
  customSlug?: string;
  description?: string;
  terms?: string[];
  displayTime?: string;
  posterTheme?: 'purple' | 'lime';
  highlights?: string[];
  schedule?: EventItem['schedule'];
  seatmapLayout?: EmbeddedEventSeatmap | null;
  createdAt: string;
  paidAt?: string;
  provisionedOrganizerId?: string;
  provisionedEventId?: string;
  provisionedEventSlug?: string;
}

export interface ProvisionWelcomeReceipt {
  orderId: string;
  clientName: string;
  eventTitle: string;
  eventSlug?: string;
  eventId?: string;
  activatedAddons: string[];
  addonQuantities?: Record<string, number>;
  setupMode: 'ticketing' | 'standalone';
  addonTotal?: number;
  addonBillingMode?: 'revenue_deduction' | 'upfront';
  totalDuePaid: number;
  isUpgrade?: boolean;
  createdAt: string;
}

/** Map public Product page slugs to modular Add-On IDs used across pricingConfig & Dashboard */
export const PRODUCT_SLUG_TO_ADDON_IDS: Record<string, string[]> = {
  'tixfly-close-loop': ['posSystem', 'qrCheckin'],
  posfly: ['posSystem'],
  'tixfly-seatmap': [],
  'tixfly-gamification': ['gamification'],
  'ticket-handover': ['ticketHandover'],
  'photo-tagging': ['photoTagging'],
  'anti-forgery': ['qrCheckin', 'ticketHandover'],
  'tixfly-sport-mode': ['racePackCollection', 'bagDrop', 'qrCheckin'],
};

export function loadPackageOrders(): PackageOrderRecord[] {
  try {
    const raw = window.localStorage.getItem(PACKAGE_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PackageOrderRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePackageOrders(list: PackageOrderRecord[]): void {
  try {
    window.localStorage.setItem(PACKAGE_ORDERS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function getPackageOrderById(id: string): PackageOrderRecord | undefined {
  return loadPackageOrders().find((o) => o.id === id);
}

export function getAddonUnitQuantity(
  addon: AddonConfig,
  totalTicketQuota: number,
  addonQuantities?: Record<string, number>,
): number {
  if (addon.model === 'fixed_per_ticket') {
    return Math.max(1, totalTicketQuota);
  }
  if (addon.model === 'fixed_per_person') {
    const min = addon.minQuantity ?? 1;
    const max = addon.maxQuantity ?? 500;
    const raw = addonQuantities?.[addon.id] ?? addon.defaultQuantity ?? min;
    return Math.max(min, Math.min(max, Math.round(Number(raw) || min)));
  }
  return 1;
}

export function calculateAddonLineCost(
  addon: AddonConfig,
  totalTicketQuota: number,
  addonQuantities?: Record<string, number>,
): number {
  if (addon.model === 'fixed_per_ticket' || addon.model === 'fixed_per_person') {
    return addon.price * getAddonUnitQuantity(addon, totalTicketQuota, addonQuantities);
  }
  return addon.price;
}

export function calculateAddonBundleTotal(
  addonIds: string[],
  totalTicketQuota: number,
  addonsCatalog: Record<string, AddonConfig> = pricingConfig.addons,
  addonQuantities?: Record<string, number>,
): number {
  return addonIds.reduce((sum, id) => {
    const addon = addonsCatalog[id];
    if (!addon) return sum;
    return sum + calculateAddonLineCost(addon, totalTicketQuota, addonQuantities);
  }, 0);
}

export function createPackageOrder(
  input: Omit<PackageOrderRecord, 'id' | 'status' | 'createdAt'>,
): PackageOrderRecord {
  const record: PackageOrderRecord = {
    ...input,
    id: `PKG-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 5)
      .toUpperCase()}`,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const existing = loadPackageOrders();
  savePackageOrders([record, ...existing]);
  return record;
}

export function updatePackageOrderPaymentMethod(
  orderId: string,
  method: PaymentMethod,
): PackageOrderRecord | undefined {
  const all = loadPackageOrders();
  const idx = all.findIndex((o) => o.id === orderId);
  if (idx === -1) return undefined;
  const updated: PackageOrderRecord = { ...all[idx], paymentMethod: method };
  all[idx] = updated;
  savePackageOrders(all);
  return updated;
}

export function loadProvisionWelcomeReceipt(): ProvisionWelcomeReceipt | null {
  try {
    const raw = window.localStorage.getItem(PROVISION_WELCOME_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ProvisionWelcomeReceipt;
  } catch {
    return null;
  }
}

export function clearProvisionWelcomeReceipt(): void {
  try {
    window.localStorage.removeItem(PROVISION_WELCOME_KEY);
  } catch {
    // Ignore storage issues
  }
}

/**
 * Bridge Engine: Converts a paid PackageOrderRecord into an immediately ready
 * Organizer session + Active Event + Unlocked Modular Add-Ons in the Dashboard.
 */
export function provisionPackageOrder(orderId: string): {
  order: PackageOrderRecord;
  organizer: OrganizerAccount;
  event: EventItem;
} | null {
  const allOrders = loadPackageOrders();
  const orderIdx = allOrders.findIndex((o) => o.id === orderId);
  if (orderIdx === -1) return null;

  const order = allOrders[orderIdx];
  const existingEvents = loadEvents();

  // 1. Ensure Organizer account exists and is auto-signed in (zero manual setup friction)
  const currentSession = getCurrentOrganizer();
  const matchedExisting = findOrganizerByEmail(order.email);
  const organizer =
    currentSession && currentSession.email.toLowerCase() === order.email.trim().toLowerCase()
      ? currentSession
      : matchedExisting
        ? registerOrganizerAccount({
            ...matchedExisting,
            clientName: order.clientName.trim() || matchedExisting.clientName,
            picName: order.picName.trim() || matchedExisting.picName,
            picWhatsapp: order.picWhatsapp.trim() || matchedExisting.picWhatsapp,
          })
        : registerOrganizerAccount({
            authProvider: 'manual',
            clientName: order.clientName.trim() || `${order.eventTitle} Org`,
            email: order.email.trim().toLowerCase(),
            emailVerified: true,
            picName: order.picName.trim() || 'Event Lead',
            picWhatsapp: order.picWhatsapp.trim() || '081200000000',
            micrositeUrl: DEFAULT_MICROSITE_URL,
          });

  // 2. Provision either an upgrade on an existing event OR a fresh ready-to-launch Event
  const embeddedSeatmap = loadEventEmbedDraft();
  let targetEvent: EventItem | undefined = order.existingEventId
    ? existingEvents.find((ev) => ev.id === order.existingEventId)
    : undefined;

  let isUpgrade = false;

  if (targetEvent) {
    isUpgrade = true;
    const mergedAddons = Array.from(
      new Set([...(targetEvent.activatedAddons ?? []), ...order.selectedAddons]),
    );
    const mergedQuantities =
      targetEvent.addonQuantities || order.addonQuantities
        ? { ...(targetEvent.addonQuantities ?? {}), ...(order.addonQuantities ?? {}) }
        : undefined;
    targetEvent = {
      ...targetEvent,
      activatedAddons: mergedAddons,
      addonQuantities: mergedQuantities,
      requestStatus: 'active',
    };
    const nextEvents = existingEvents.map((ev) =>
      ev.id === targetEvent!.id ? targetEvent! : ev,
    );
    saveEvents(nextEvents);
  } else {
    const slugBase = (order.customSlug || order.eventTitle)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const eventId = order.provisionedEventId || `evt-${Date.now().toString(36)}`;
    const slug =
      order.provisionedEventSlug ||
      `${slugBase || 'tixfly-event'}-${Date.now().toString(36).slice(-4)}`;

    const builtTickets =
      order.setupMode === 'standalone'
        ? []
        : order.tiers
            .filter((t) => t.name.trim() && t.quota > 0)
            .map((t, idx) => ({
              id: `${eventId}-t${idx + 1}`,
              name: t.name.trim(),
              description: `Access pass for ${t.name.trim()}.`,
              price: Math.max(0, t.price),
              quota: Math.max(1, t.quota),
              sold: 0,
              salesStart: new Date().toISOString().slice(0, 10),
              salesEnd: order.endDate || order.startDate,
            }));

    const startingPrice =
      builtTickets.length > 0 ? Math.min(...builtTickets.map((t) => t.price)) : 0;

    targetEvent = {
      id: eventId,
      slug,
      title: order.eventTitle.trim() || `${organizer.clientName} Live Event`,
      category: order.category,
      status: 'upcoming',
      format: order.format,
      date: order.startDate,
      endDate: order.endDate,
      displayDate: order.startDate,
      time: order.displayTime || '18:00 - 23:00 WIB',
      venue: order.venue.trim() || 'Main Venue',
      city: order.city.trim() || 'Jakarta',
      coverImage: order.coverImage,
      posterTheme: order.posterTheme ?? 'purple',
      startingPrice,
      tickets: builtTickets,
      popularityScore: 88,
      createdAt: new Date().toISOString().slice(0, 10),
      organizerName: organizer.clientName,
      organizerEmail: organizer.email,
      description:
        order.description?.trim() ||
        `Powered by TixFly (${order.selectedAddons.length > 0 ? `${order.selectedAddons.length} active modules` : 'Core Ticketing'}). Instant unique QR & Dashboard synced.`,
      highlights:
        order.highlights && order.highlights.length > 0
          ? order.highlights
          : [
              'Provisioned automatically from TixFly Package Checkout',
              'Instant unique QR e-ticket & real-time Organizer Dashboard',
              `Microsite: ${organizer.micrositeUrl}`,
            ],
      schedule:
        order.schedule && order.schedule.length > 0
          ? order.schedule
          : [{ time: 'Doors Open', title: 'QR Check-in & Gate Scan', stage: order.venue || 'Main Gate' }],
      faqs: [
        {
          question: 'Do I need an account to buy tickets?',
          answer: 'No. TixFly uses zero-login guest checkout with instant e-ticket QR delivery.',
        },
      ],
      terms:
        order.terms && order.terms.length > 0
          ? order.terms
          : ['Tickets are valid for single-entry QR verification unless stated otherwise.'],
      feeResponsibility: order.feeResponsibility,
      activatedAddons: order.selectedAddons,
      addonQuantities: order.addonQuantities,
      paymentChannels:
        order.paymentChannels.length > 0
          ? order.paymentChannels
          : DEFAULT_SELECTED_PAYMENT_IDS,
      requestStatus: 'active',
      setupMode: order.setupMode,
      seatmapLayout:
        order.setupMode === 'ticketing'
          ? order.seatmapLayout !== undefined
            ? order.seatmapLayout ?? undefined
            : embeddedSeatmap ?? undefined
          : undefined,
    };

    // Only prepend if not already created for this order
    const alreadyExists = existingEvents.some((ev) => ev.id === targetEvent!.id);
    if (!alreadyExists) {
      saveEvents([targetEvent, ...existingEvents]);
    }
    clearCalculatorDraft();
    clearEventEmbedDraft();
  }

  // 3. Mark package order as paid & store provisioned pointers
  const paidOrder: PackageOrderRecord = {
    ...order,
    status: 'paid',
    paidAt: new Date().toISOString(),
    provisionedOrganizerId: organizer.id,
    provisionedEventId: targetEvent.id,
    provisionedEventSlug: targetEvent.slug,
  };
  allOrders[orderIdx] = paidOrder;
  savePackageOrders(allOrders);

  // 4. Write welcome banner receipt for OrganizerDashboardPage
  try {
    const receipt: ProvisionWelcomeReceipt = {
      orderId: paidOrder.id,
      clientName: organizer.clientName,
      eventTitle: targetEvent.title,
      eventSlug: targetEvent.slug,
      eventId: targetEvent.id,
      activatedAddons: targetEvent.activatedAddons ?? [],
      addonQuantities: targetEvent.addonQuantities,
      setupMode: order.setupMode,
      addonTotal: order.addonTotal,
      addonBillingMode: order.addonBillingMode ?? 'upfront',
      totalDuePaid: order.totalDueNow,
      isUpgrade,
      createdAt: paidOrder.paidAt!,
    };
    window.localStorage.setItem(PROVISION_WELCOME_KEY, JSON.stringify(receipt));
  } catch {
    // Ignore storage issues
  }

  return { order: paidOrder, organizer, event: targetEvent };
}
