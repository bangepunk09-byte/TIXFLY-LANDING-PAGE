import type { EmbeddedEventSeatmap } from '../lib/seatmapLocalStore';

export type EventStatus = 'upcoming' | 'ongoing' | 'sold-out' | 'completed';

export type EventCategory =
  | 'Music & Concerts'
  | 'Arena & Sports'
  | 'Brand Activation'
  | 'Exhibitions & Expos'
  | 'Theme Park & Attractions'
  | 'Hybrid & Virtual Events'
  | 'Conference & Seminars'
  | 'Tours & Experiences';

export type EventFormat = 'offline' | 'online' | 'hybrid';

export type CheckoutFieldType =
  | 'text'
  | 'select'
  | 'date'
  | 'tel'
  | 'checkbox'
  | 'textarea';

export interface CustomCheckoutField {
  id: string;
  label: string;
  labelId?: string;
  type: CheckoutFieldType;
  required: boolean;
  enabled?: boolean;
  placeholder?: string;
  placeholderId?: string;
  options?: string[];
  isCategoryDefault?: boolean;
}

export interface CheckoutResponseEntry {
  fieldId: string;
  label: string;
  value: string;
}

export interface TicketCategory {
  id: string;
  name: string;
  description: string;
  price: number;
  quota: number;
  sold: number;
  salesStart: string;
  salesEnd: string;
}

export interface EventScheduleItem {
  time: string;
  title: string;
  stage?: string;
}

export interface EventFaqItem {
  question: string;
  answer: string;
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  category: EventCategory;
  status: EventStatus;
  format: EventFormat;
  date: string; // ISO YYYY-MM-DD
  endDate?: string;
  displayDate: string;
  time: string;
  venue: string;
  city: string;
  coverImage?: string;
  posterTheme?: 'comedy' | 'purple' | 'lime';
  startingPrice: number;
  tickets: TicketCategory[];
  popularityScore: number;
  createdAt: string;
  organizerName: string;
  organizerEmail: string;
  description: string;
  highlights: string[];
  schedule: EventScheduleItem[];
  faqs: EventFaqItem[];
  terms: string[];
  requiredFields?: Array<'fullName' | 'phone' | 'jerseySize' | 'dob'>;
  checkoutFields?: CustomCheckoutField[];
  feeResponsibility: 'creator' | 'buyer';
  activatedAddons: string[];
  addonQuantities?: Record<string, number>;
  paymentChannels?: string[];
  customPaymentNote?: string;
  requestStatus?: 'requested' | 'active';
  setupMode?: 'ticketing' | 'standalone';
  featured?: boolean;
  seatmapLayout?: EmbeddedEventSeatmap;
}

export interface IndustryMeta {
  id: string;
  name: EventCategory;
  shortLabel: string;
  description: string;
  recommendedTools: string[];
}

export interface AddonConfig {
  id: string;
  name: string;
  model: 'fixed_per_event' | 'fixed_per_ticket' | 'fixed_per_person' | 'monthly' | 'custom';
  price: number;
  defaultQuantity?: number;
  minQuantity?: number;
  maxQuantity?: number;
  unitLabel?: string;
  description: string;
  label: string;
  suitableFor: EventCategory[];
  tags: string[];
}

export interface PricingConfig {
  ticketing: {
    model: 'tiered';
    flatThreshold: number; // Ticket price <= 100_000 uses flatFee per ticket
    flatFee: number; // Rp 3.000 per ticket
    aboveRate: number; // 4 (%) per ticket when unitPrice > flatThreshold
    paymentGatewayRate: number;
    paymentGatewayFlat: number;
  };
  addons: Record<string, AddonConfig>;
}

export interface OrganizerAccount {
  id: string;
  authProvider: 'manual' | 'google';
  clientName: string;
  email: string;
  password?: string;
  emailVerified: boolean;
  picName: string;
  pksData?: string;
  pksFileName?: string;
  picWhatsapp: string;
  micrositeUrl: string;
  avatarUrl?: string;
  createdAt: string;
}


export type PaymentMethod = 'qris' | 'va' | 'ewallet' | 'card';

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'expired';

export interface OrderItemLine {
  ticketCategoryId: string;
  ticketName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface BuyerDetails {
  fullName: string;
  email: string;
  phone?: string;
  jerseySize?: string;
  dob?: string;
  customResponses?: CheckoutResponseEntry[];
}

export interface OrderRecord {
  id: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  eventCity: string;
  eventCoverImage?: string;
  eventPosterTheme?: EventItem['posterTheme'];
  eventCategory: EventCategory;
  items: OrderItemLine[];
  buyer: BuyerDetails;
  feeResponsibility: 'creator' | 'buyer';
  subtotal: number;
  platformFee: number;
  gatewayFee: number;
  totalFees: number;
  buyerTotal: number;
  organizerNet: number;
  paymentMethod: PaymentMethod;
  paymentChannel: string;
  status: OrderStatus;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
  ticketIds: string[];
}

export interface IssuedTicket {
  id: string; // e.g. TIX-JMF-9F3K2A
  qrValue: string;
  orderId: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  eventCategory: EventCategory;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  eventCity: string;
  eventCoverImage?: string;
  eventPosterTheme?: EventItem['posterTheme'];
  ticketCategoryId: string;
  ticketName: string;
  holderName: string;
  holderEmail: string;
  jerseySize?: string;
  customMeta?: CheckoutResponseEntry[];
  status: 'valid' | 'checked-in' | 'cancelled';
  issuedAt: string;
  sequenceNumber: number;
  totalInOrder: number;
}

