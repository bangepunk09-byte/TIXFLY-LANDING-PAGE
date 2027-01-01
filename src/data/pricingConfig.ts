import type { AddonConfig, EventCategory, EventFormat, PricingConfig } from '../types/tixfly';

/**
 * Centralized TixFly pricing & add-on recommendation configuration.
 * Platform Fee (Tiering):
 *  - Rp0 ticket (free): Rp0
 *  - Rp1 – Rp100.000: Flat Rp3.000 / ticket
 *  - Above Rp100.000: 4% / ticket
 */
export const DEFAULT_MICROSITE_URL = 'https://event.tixfly.id';

export const pricingConfig: PricingConfig = {
  ticketing: {
    model: 'tiered',
    flatThreshold: 100_000,
    flatFee: 3_000,
    aboveRate: 4,
    paymentGatewayRate: 0.7,
    paymentGatewayFlat: 2_500,
  },
  addons: {
    qrCheckin: {
      id: 'qrCheckin',
      name: 'Advanced QR Check-in',
      model: 'fixed_per_event',
      price: 750_000,
      description: 'High-speed multi-device scanning with offline sync.',
      label: 'All Offline Events',
      suitableFor: [
        'Music & Concerts',
        'Arena & Sports',
        'Brand Activation',
        'Exhibitions & Expos',
        'Theme Park & Attractions',
        'Conference & Seminars',
        'Tours & Experiences',
      ],
      tags: ['Offline', 'Fast Entry', 'High Traffic'],
    },
    multipleGates: {
      id: 'multipleGates',
      name: 'Multiple Gate Management',
      model: 'fixed_per_event',
      price: 1_500_000,
      description: 'Zone-based entry routing and real-time gate load balancing.',
      label: 'Festivals & Large Venues',
      suitableFor: [
        'Music & Concerts',
        'Arena & Sports',
        'Exhibitions & Expos',
        'Theme Park & Attractions',
      ],
      tags: ['Large Scale', 'Multi-Zone', 'Crowd Flow'],
    },
    racePackCollection: {
      id: 'racePackCollection',
      name: 'Race Pack Collection (RPC)',
      model: 'fixed_per_ticket',
      price: 5_000,
      description: 'Jersey sizing, bib assignment, and queue verification.',
      label: 'Sports & Running',
      suitableFor: ['Arena & Sports'],
      tags: ['Running', 'Bib & Jersey', 'Sports'],
    },
    bagDrop: {
      id: 'bagDrop',
      name: 'Bag Drop Management',
      model: 'fixed_per_event',
      price: 1_250_000,
      description: 'Tagless digital locker and bag claim pairing.',
      label: 'Sports & Outdoor',
      suitableFor: ['Arena & Sports', 'Music & Concerts'],
      tags: ['Running', 'Outdoor', 'Luggage'],
    },
    posSystem: {
      id: 'posSystem',
      name: 'POS System',
      model: 'fixed_per_event',
      price: 2_000_000,
      description: 'Cashless on-site merchandise and F&B sales terminals.',
      label: 'Concerts, Expos & Parks',
      suitableFor: [
        'Music & Concerts',
        'Exhibitions & Expos',
        'Theme Park & Attractions',
        'Brand Activation',
        'Tours & Experiences',
      ],
      tags: ['Cashless', 'F&B', 'Merchandise'],
    },
    manPower: {
      id: 'manPower',
      name: 'Man Power',
      model: 'fixed_per_person',
      price: 350_000,
      defaultQuantity: 10,
      minQuantity: 1,
      maxQuantity: 250,
      unitLabel: 'orang',
      description: 'Trained on-site crew, gate marshals, ushers, and operational runners billed per person.',
      label: 'On-Site Crew & Ushers',
      suitableFor: [
        'Music & Concerts',
        'Arena & Sports',
        'Exhibitions & Expos',
        'Brand Activation',
        'Conference & Seminars',
        'Theme Park & Attractions',
      ],
      tags: ['On-Site Crew', 'Per Person', 'Usher & Gate'],
    },
    gamification: {
      id: 'gamification',
      name: 'Gamification',
      model: 'fixed_per_event',
      price: 1_750_000,
      description: 'Booth check-in quests, points, and reward redemptions.',
      label: 'Brand & Expo Engagement',
      suitableFor: ['Brand Activation', 'Exhibitions & Expos', 'Music & Concerts'],
      tags: ['Interactive', 'Booth Quests', 'Rewards'],
    },
    sessionManagement: {
      id: 'sessionManagement',
      name: 'Session Management',
      model: 'fixed_per_event',
      price: 1_500_000,
      description: 'Multi-track room capacity and speaker schedule control.',
      label: 'Conferences & Hybrid',
      suitableFor: ['Conference & Seminars', 'Hybrid & Virtual Events'],
      tags: ['Multi-Track', 'Workshops', 'Speakers'],
    },
    certificateManagement: {
      id: 'certificateManagement',
      name: 'Certificate Management',
      model: 'fixed_per_ticket',
      price: 3_500,
      description: 'Automated digital certificates triggered by check-in.',
      label: 'Seminars & Workshops',
      suitableFor: ['Conference & Seminars', 'Hybrid & Virtual Events'],
      tags: ['Automated PDF', 'Attendance', 'Education'],
    },
    customBranding: {
      id: 'customBranding',
      name: 'Custom Branding',
      model: 'fixed_per_event',
      price: 3_000_000,
      description: 'White-label event page, email domain, and ticket design.',
      label: 'Corporate & Flagship',
      suitableFor: [
        'Brand Activation',
        'Music & Concerts',
        'Conference & Seminars',
        'Tours & Experiences',
      ],
      tags: ['White-Label', 'Enterprise', 'Microsite'],
    },
    advancedAnalytics: {
      id: 'advancedAnalytics',
      name: 'Advanced Analytics',
      model: 'monthly',
      price: 1_200_000,
      description: 'Cohort retention, attribution, and exportable BI feeds.',
      label: 'Data-Driven Organizers',
      suitableFor: [
        'Brand Activation',
        'Exhibitions & Expos',
        'Conference & Seminars',
        'Hybrid & Virtual Events',
        'Music & Concerts',
      ],
      tags: ['Reports', 'Attribution', 'BI Export'],
    },
    ticketHandover: {
      id: 'ticketHandover',
      name: 'Ticket Handover & Verification',
      model: 'fixed_per_event',
      price: 1_500_000,
      description: 'Verified booking handover with masked ID check, KTP KYC, and timed payment claim.',
      label: 'Concerts, Banks & Corporate',
      suitableFor: [
        'Music & Concerts',
        'Conference & Seminars',
        'Brand Activation',
        'Arena & Sports',
      ],
      tags: ['Anti-Scalping', 'Identity KYC', 'Claim Flow'],
    },
    photoTagging: {
      id: 'photoTagging',
      name: 'AI Photo Tagging (Face & BIB)',
      model: 'fixed_per_event',
      price: 2_250_000,
      description: 'Automated selfie face-match & BIB OCR indexing with instant personal gallery & direct HD download.',
      label: 'Marathons, Concerts & Brand Expos',
      suitableFor: [
        'Arena & Sports',
        'Music & Concerts',
        'Brand Activation',
        'Tours & Experiences',
      ],
      tags: ['AI Face Match', 'BIB OCR', 'HD Download'],
    },
  },
};

export function formatIDR(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

export function getUnitFeeMeta(unitPrice: number): {
  type: 'free' | 'flat' | 'percent';
  unitFee: number;
  label: string;
} {
  if (unitPrice <= 0) {
    return { type: 'free', unitFee: 0, label: 'Free (Rp0 fee)' };
  }
  if (unitPrice <= pricingConfig.ticketing.flatThreshold) {
    return {
      type: 'flat',
      unitFee: pricingConfig.ticketing.flatFee,
      label: `Flat ${formatIDR(pricingConfig.ticketing.flatFee)}/tiket`,
    };
  }
  const unitFee = Math.round(unitPrice * (pricingConfig.ticketing.aboveRate / 100));
  return {
    type: 'percent',
    unitFee,
    label: `${pricingConfig.ticketing.aboveRate}%/tiket (${formatIDR(unitFee)})`,
  };
}

export function calculateUnitPlatformFee(unitPrice: number): number {
  return getUnitFeeMeta(unitPrice).unitFee;
}

export function calculateLinePlatformFee(unitPrice: number, quantity: number): number {
  if (quantity <= 0 || unitPrice <= 0) return 0;
  return calculateUnitPlatformFee(unitPrice) * quantity;
}

export function calculateTieredOrderFees(
  lines: Array<{ unitPrice: number; quantity: number }>,
) {
  let subtotal = 0;
  let ticketCount = 0;
  let platformFee = 0;
  let flatTicketCount = 0;
  let percentTicketCount = 0;

  for (const line of lines) {
    const price = Math.max(0, line.unitPrice);
    const qty = Math.max(0, line.quantity);
    if (qty === 0) continue;

    subtotal += price * qty;
    ticketCount += qty;

    const meta = getUnitFeeMeta(price);
    platformFee += meta.unitFee * qty;
    if (meta.type === 'flat') flatTicketCount += qty;
    if (meta.type === 'percent') percentTicketCount += qty;
  }

  if (subtotal <= 0 || ticketCount <= 0) {
    return {
      subtotal: 0,
      ticketCount: 0,
      platformFee: 0,
      gatewayFee: 0,
      totalFees: 0,
      flatTicketCount: 0,
      percentTicketCount: 0,
    };
  }

  const gatewayFee = Math.round(
    subtotal * (pricingConfig.ticketing.paymentGatewayRate / 100) +
      pricingConfig.ticketing.paymentGatewayFlat,
  );

  return {
    subtotal,
    ticketCount,
    platformFee,
    gatewayFee,
    totalFees: platformFee + gatewayFee,
    flatTicketCount,
    percentTicketCount,
  };
}

/**
 * Legacy-compatible helper using the new 2-tier model.
 */
export function calculateTicketFees(subtotal: number, ticketCount: number) {
  if (subtotal <= 0 || ticketCount <= 0) {
    return { platformFee: 0, gatewayFee: 0, totalFees: 0 };
  }
  const approxUnitPrice = subtotal / ticketCount;
  const result = calculateTieredOrderFees([
    { unitPrice: approxUnitPrice, quantity: ticketCount },
  ]);
  return {
    platformFee: result.platformFee,
    gatewayFee: result.gatewayFee,
    totalFees: result.totalFees,
  };
}

export interface CalculatorDraftTier {
  id: string;
  name: string;
  price: string;
  quantity: string;
}

export interface CalculatorDraft {
  tiers: CalculatorDraftTier[];
  feeBearer: 'organizer' | 'buyer';
  updatedAt: number;
}

const CALCULATOR_DRAFT_KEY = 'tixfly_calculator_draft_v2';

export function saveCalculatorDraft(draft: Omit<CalculatorDraft, 'updatedAt'>): void {
  try {
    const payload: CalculatorDraft = {
      ...draft,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(CALCULATOR_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCalculatorDraft(): CalculatorDraft | null {
  try {
    const raw = window.localStorage.getItem(CALCULATOR_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CalculatorDraft;
    if (!Array.isArray(parsed?.tiers) || parsed.tiers.length === 0) return null;
    if (parsed.feeBearer !== 'organizer' && parsed.feeBearer !== 'buyer') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearCalculatorDraft(): void {
  try {
    window.localStorage.removeItem(CALCULATOR_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Deterministic recommendation engine based on add-on suitability labels,
 * event format, and expected audience scale.
 */
export function recommendAddonsForEvent(
  category: EventCategory,
  format: EventFormat = 'offline',
  scale: 'small' | 'medium' | 'large' = 'medium',
  customAddons?: AddonConfig[],
): {
  recommended: Array<AddonConfig & { reason: string }>;
  optional: AddonConfig[];
} {
  const all = customAddons && customAddons.length > 0
    ? customAddons
    : Object.values(pricingConfig.addons);
  const recommended: Array<AddonConfig & { reason: string }> = [];
  const optional: AddonConfig[] = [];

  const offlineOnlyIds = new Set([
    'qrCheckin',
    'multipleGates',
    'bagDrop',
    'racePackCollection',
    'posSystem',
    'manPower',
  ]);

  for (const addon of all) {
    const matchesCategory = addon.suitableFor.includes(category);
    const isOfflineOnly = offlineOnlyIds.has(addon.id);

    if (format === 'online' && isOfflineOnly) {
      optional.push(addon);
      continue;
    }

    if (addon.id === 'multipleGates' && scale === 'small' && !matchesCategory) {
      optional.push(addon);
      continue;
    }

    const isSmartOnlinePick =
      format === 'online' &&
      (addon.id === 'customBranding' || addon.id === 'advancedAnalytics');

    if (
      matchesCategory ||
      isSmartOnlinePick ||
      (addon.id === 'multipleGates' && scale === 'large' && format !== 'online')
    ) {
      const reason = isSmartOnlinePick && !matchesCategory
        ? 'Top pick for online events'
        : addon.id === 'multipleGates' && scale === 'large'
          ? 'Essential for large audience entry flow'
          : format === 'online'
            ? `Recommended for online ${category}`
            : `Recommended for ${category}`;
      recommended.push({ ...addon, reason });
    } else {
      optional.push(addon);
    }
  }

  return { recommended, optional };
}

