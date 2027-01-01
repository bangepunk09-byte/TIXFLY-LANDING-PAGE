import { INITIAL_EVENTS } from './mockEvents';
import type {
  CustomCheckoutField,
  EventItem,
  IssuedTicket,
  OrderRecord,
  PaymentMethod,
} from '../types/tixfly';

const EVENTS_KEY = 'tixfly_events_v1';
const ORDERS_KEY = 'tixfly_orders_v1';
const TICKETS_KEY = 'tixfly_tickets_v1';

export function loadEvents(): EventItem[] {
  try {
    const raw = window.localStorage.getItem(EVENTS_KEY);
    if (!raw) {
      window.localStorage.setItem(EVENTS_KEY, JSON.stringify(INITIAL_EVENTS));
      return INITIAL_EVENTS;
    }
    const parsed = JSON.parse(raw) as EventItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(EVENTS_KEY, JSON.stringify(INITIAL_EVENTS));
      return INITIAL_EVENTS;
    }
    let mutated = false;
    const migrated = parsed.map((ev) => {
      if (
        (ev.id === 'evt-jmf-2027' && ev.organizerEmail === 'hello@nusantaralive.example') ||
        (ev.id === 'evt-wcn-2027' && ev.organizerEmail === 'shows@latenightmic.example')
      ) {
        mutated = true;
        return {
          ...ev,
          organizerName: 'Harmoni Live Nusantara',
          organizerEmail: 'organizer@tixfly.id',
        };
      }
      return ev;
    });
    if (mutated) {
      window.localStorage.setItem(EVENTS_KEY, JSON.stringify(migrated));
    }
    return migrated;
  } catch {
    return INITIAL_EVENTS;
  }
}

export function saveEvents(events: EventItem[]): void {
  try {
    window.localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function getEventBySlug(slug: string): EventItem | undefined {
  return loadEvents().find((e) => e.slug === slug);
}

export function getEventById(id: string): EventItem | undefined {
  return loadEvents().find((e) => e.id === id);
}

export function updateEventCheckoutFields(
  eventId: string,
  checkoutFields: CustomCheckoutField[],
): EventItem | undefined {
  const events = loadEvents();
  const idx = events.findIndex((e) => e.id === eventId);
  if (idx === -1) return undefined;
  const updated: EventItem = {
    ...events[idx],
    checkoutFields,
  };
  events[idx] = updated;
  saveEvents(events);
  return updated;
}

export function getAvailableTicketCount(event: EventItem): number {
  return event.tickets.reduce((sum, t) => sum + Math.max(0, t.quota - t.sold), 0);
}

export function getTotalQuota(event: EventItem): number {
  return event.tickets.reduce((sum, t) => sum + t.quota, 0);
}

/* ---------- Orders ---------- */

export function loadOrders(): OrderRecord[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OrderRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrders(orders: OrderRecord[]): void {
  try {
    window.localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // Ignore quota errors
  }
}

export function getOrderById(orderId: string): OrderRecord | undefined {
  return loadOrders().find((o) => o.id === orderId);
}

export function createOrder(order: OrderRecord): OrderRecord {
  const existing = loadOrders();
  saveOrders([order, ...existing]);
  return order;
}

export function updateOrderPaymentMethod(
  orderId: string,
  paymentMethod: PaymentMethod,
  paymentChannel: string,
): OrderRecord | undefined {
  const orders = loadOrders();
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return undefined;
  orders[idx] = { ...orders[idx], paymentMethod, paymentChannel };
  saveOrders(orders);
  return orders[idx];
}

/* ---------- Issued E-Tickets ---------- */

export function loadTickets(): IssuedTicket[] {
  try {
    const raw = window.localStorage.getItem(TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IssuedTicket[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTickets(tickets: IssuedTicket[]): void {
  try {
    window.localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets));
  } catch {
    // Ignore quota errors
  }
}

export function getTicketsByOrderId(orderId: string): IssuedTicket[] {
  return loadTickets().filter((t) => t.orderId === orderId);
}

export function getTicketById(ticketId: string): IssuedTicket | undefined {
  return loadTickets().find((t) => t.id === ticketId);
}

function generateShortCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function generateOrderId(): string {
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `ORD-${stamp}-${generateShortCode(4)}`;
}

/**
 * Atomically marks a pending order as paid, deducts ticket quotas,
 * and mints one unique QR e-ticket per ticket purchased.
 */
export function markOrderPaid(orderId: string): {
  order: OrderRecord;
  tickets: IssuedTicket[];
} | null {
  const orders = loadOrders();
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return null;

  const order = orders[idx];
  if (order.status === 'paid') {
    return { order, tickets: getTicketsByOrderId(order.id) };
  }

  // Update ticket quotas on the event
  const events = loadEvents();
  const evIdx = events.findIndex((e) => e.id === order.eventId);
  if (evIdx !== -1) {
    const ev = events[evIdx];
    const updatedTickets = ev.tickets.map((tier) => {
      const line = order.items.find((i) => i.ticketCategoryId === tier.id);
      if (!line) return tier;
      return { ...tier, sold: Math.min(tier.quota, tier.sold + line.quantity) };
    });
    const remaining = updatedTickets.reduce(
      (sum, t) => sum + Math.max(0, t.quota - t.sold),
      0,
    );
    events[evIdx] = {
      ...ev,
      tickets: updatedTickets,
      status: remaining === 0 ? 'sold-out' : ev.status,
    };
    saveEvents(events);
  }

  // Generate unique QR e-tickets
  const totalInOrder = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const slugPrefix = order.eventSlug
    .split('-')
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 4) || 'EVNT';
  const issuedAt = new Date().toISOString();

  const newTickets: IssuedTicket[] = [];
  let seq = 1;
  for (const line of order.items) {
    for (let i = 0; i < line.quantity; i += 1) {
      const id = `TIX-${slugPrefix}-${generateShortCode(6)}`;
      newTickets.push({
        id,
        qrValue: `TIXFLY|${id}|${order.id}|${order.eventId}|${line.ticketCategoryId}`,
        orderId: order.id,
        eventId: order.eventId,
        eventSlug: order.eventSlug,
        eventTitle: order.eventTitle,
        eventCategory: order.eventCategory,
        eventDate: order.eventDate,
        eventTime: order.eventTime,
        eventVenue: order.eventVenue,
        eventCity: order.eventCity,
        eventCoverImage: order.eventCoverImage,
        eventPosterTheme: order.eventPosterTheme,
        ticketCategoryId: line.ticketCategoryId,
        ticketName: line.ticketName,
        holderName: order.buyer.fullName,
        holderEmail: order.buyer.email,
        jerseySize: order.buyer.jerseySize,
        customMeta: order.buyer.customResponses,
        status: 'valid',
        issuedAt,
        sequenceNumber: seq,
        totalInOrder,
      });
      seq += 1;
    }
  }

  const existingTickets = loadTickets();
  saveTickets([...newTickets, ...existingTickets]);

  const updatedOrder: OrderRecord = {
    ...order,
    status: 'paid',
    paidAt: issuedAt,
    ticketIds: newTickets.map((t) => t.id),
  };
  orders[idx] = updatedOrder;
  saveOrders(orders);

  return { order: updatedOrder, tickets: newTickets };
}

export function markOrderFailed(orderId: string): OrderRecord | null {
  const orders = loadOrders();
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return null;
  const updated: OrderRecord = { ...orders[idx], status: 'failed' };
  orders[idx] = updated;
  saveOrders(orders);
  return updated;
}

