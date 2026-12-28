import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  QrCode,
  ShieldAlert,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { formatIDR } from '../data/pricingConfig';
import {
  getOrderById,
  markOrderFailed,
  markOrderPaid,
  updateOrderPaymentMethod,
} from '../data/storage';
import type { OrderRecord, PaymentMethod } from '../types/tixfly';

const VA_BANKS = ['BCA Virtual Account', 'Mandiri Virtual Account', 'BNI Virtual Account', 'BRI Virtual Account'];
const EWALLETS = ['GoPay', 'OVO', 'DANA', 'ShopeePay'];

const METHOD_TABS: { id: PaymentMethod; label: string; Icon: typeof QrCode }[] = [
  { id: 'qris', label: 'QRIS', Icon: QrCode },
  { id: 'va', label: 'Virtual Account', Icon: Landmark },
  { id: 'ewallet', label: 'E-Wallet', Icon: Smartphone },
  { id: 'card', label: 'Card', Icon: CreditCard },
];

export function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState<OrderRecord | undefined>(() =>
    orderId ? getOrderById(orderId) : undefined,
  );
  const [processing, setProcessing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);

  useEffect(() => {
    if (!order || order.status !== 'pending') return;
    const calcRemaining = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    };
    calcRemaining();
    const id = window.setInterval(calcRemaining, 1000);
    return () => window.clearInterval(id);
  }, [order]);

  const vaNumber = useMemo(() => {
    if (!order) return '880109230001234';
    const hash = order.id
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return `8801 ${String(1000 + (hash % 8999))} ${String(2000 + ((hash * 7) % 7999))} ${String(100 + ((hash * 13) % 899))}`;
  }, [order]);

  if (!order) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[120px]">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <div className="tixfly-card p-10">
            <h1 className="text-2xl font-extrabold text-ink">Order Not Found</h1>
            <p className="mt-2 text-sm text-muted">
              We could not locate this checkout session in your browser storage.
            </p>
            <Link
              to="/events"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Browse Events</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleMethodChange = (method: PaymentMethod) => {
    const channel =
      method === 'qris'
        ? 'QRIS Instant'
        : method === 'va'
          ? VA_BANKS[0]
          : method === 'ewallet'
            ? EWALLETS[0]
            : 'Visa / Mastercard';
    const updated = updateOrderPaymentMethod(order.id, method, channel);
    if (updated) setOrder(updated);
  };

  const handleChannelChange = (channel: string) => {
    const updated = updateOrderPaymentMethod(order.id, order.paymentMethod, channel);
    if (updated) setOrder(updated);
  };

  const copyText = (value: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    toast.success(`${label} copied.`);
  };

  const handleSimulateSuccess = () => {
    setProcessing(true);
    window.setTimeout(() => {
      const result = markOrderPaid(order.id);
      setProcessing(false);
      if (result) {
        toast.success('Payment confirmed! Your QR e-tickets are ready.');
        navigate(`/ticket/${result.order.id}`);
      } else {
        toast.error('Could not finalize order.');
      }
    }, 950);
  };

  const handleSimulateFail = () => {
    const updated = markOrderFailed(order.id);
    if (updated) {
      setOrder(updated);
      toast.error('Payment simulation cancelled.');
    }
  };

  if (order.status === 'paid') {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[120px]">
        <div className="mx-auto max-w-xl px-4 text-center">
          <div className="tixfly-card p-8 sm:p-10">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-soft-lime text-[#2D6A00] dark:text-lime">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold text-ink">Payment Already Confirmed</h1>
            <p className="mt-2 text-sm text-muted">
              Order <strong className="text-ink">{order.id}</strong> has been paid and your QR e-tickets are ready.
            </p>
            <Link
              to={`/ticket/${order.id}`}
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white hover:bg-brand-hover"
            >
              <span>View My E-Tickets</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[104px]">
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/events/${order.eventSlug}`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Event</span>
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full bg-soft-purple px-4 py-1.5 text-xs font-bold text-brand tabular-nums dark:text-white">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Complete within {mm}:{ss}</span>
          </div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Payment Method Simulator */}
          <div className="tixfly-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                  Order {order.id}
                </p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
                  Complete Payment
                </h1>
              </div>

              <p className="text-2xl font-extrabold text-ink tabular-nums">
                {formatIDR(order.buyerTotal)}
              </p>
            </div>

            {order.status === 'failed' && (
              <div className="mt-5 flex items-start gap-3 rounded-[16px] border border-red-500/30 bg-soft-red p-4 text-xs text-ink">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                <div>
                  <p className="font-bold">Previous payment attempt failed or cancelled.</p>
                  <p className="mt-0.5 text-muted">
                    You can retry the payment simulation below using any method.
                  </p>
                </div>
              </div>
            )}

            {/* Method Selector Pills */}
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {METHOD_TABS.map((tab) => {
                const Icon = tab.Icon;
                const active = order.paymentMethod === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleMethodChange(tab.id)}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-full border text-xs font-semibold transition-all ${
                      active
                        ? 'border-brand bg-brand text-white shadow-xs'
                        : 'border-border bg-surface2/60 text-ink hover:border-brand/40'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Method Panel */}
            <div className="mt-6 rounded-[20px] border border-border bg-surface2/55 p-6">
              {order.paymentMethod === 'qris' && (
                <div className="flex flex-col items-center text-center">
                  <div className="rounded-[20px] border border-border bg-white p-4 shadow-sm">
                    <QRCodeSVG
                      value={`TIXFLY-QRIS|${order.id}|${order.buyerTotal}`}
                      size={180}
                      level="M"
                    />
                  </div>
                  <p className="mt-4 text-sm font-bold text-ink">
                    Scan with any QRIS-supported app
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
                    Supports GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin&apos; by Mandiri, and other mobile banking apps.
                  </p>
                </div>
              )}

              {order.paymentMethod === 'va' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {VA_BANKS.map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => handleChannelChange(bank)}
                        className={`h-9 rounded-full border px-4 text-xs font-semibold transition-colors ${
                          order.paymentChannel === bank
                            ? 'border-brand bg-soft-purple text-brand dark:text-white'
                            : 'border-border bg-surface text-ink hover:border-brand/40'
                        }`}
                      >
                        {bank.replace(' Virtual Account', '')}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-[16px] border border-border bg-surface p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      {order.paymentChannel}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <p className="text-xl font-extrabold tracking-wide text-ink tabular-nums">
                        {vaNumber}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyText(vaNumber.replace(/\s/g, ''), 'Virtual Account number')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {order.paymentMethod === 'ewallet' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {EWALLETS.map((wallet) => (
                      <button
                        key={wallet}
                        type="button"
                        onClick={() => handleChannelChange(wallet)}
                        className={`h-9 rounded-full border px-4 text-xs font-semibold transition-colors ${
                          order.paymentChannel === wallet
                            ? 'border-brand bg-soft-purple text-brand dark:text-white'
                            : 'border-border bg-surface text-ink hover:border-brand/40'
                        }`}
                      >
                        {wallet}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs leading-relaxed text-muted">
                    A simulated push payment request to <strong className="text-ink">{order.paymentChannel}</strong> is ready. Use the confirmation button below to complete this prototype payment.
                  </p>
                </div>
              )}

              {order.paymentMethod === 'card' && (
                <div className="space-y-3">
                  <div className="rounded-[16px] border border-border bg-surface p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Sandbox Test Card
                    </p>
                    <p className="mt-1.5 text-base font-extrabold tracking-widest text-ink tabular-nums">
                      4242 •••• •••• 4242
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Exp 12/29 · CVV 424 · No real card charged
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Sandbox simulation controls */}
            <div className="mt-6 rounded-[18px] border border-brand/25 bg-soft-purple/50 p-4">
              <div className="flex items-start gap-2.5 text-xs text-ink">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-lime" />
                <p className="leading-relaxed">
                  <strong>Interactive Payment Simulation:</strong> Click confirm below to simulate a verified payment, update ticket quotas, and mint your unique QR e-tickets.
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleSimulateSuccess}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover disabled:opacity-70"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying Payment...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Confirm Payment (Simulate)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleSimulateFail}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-surface px-5 text-xs font-semibold text-muted transition-colors hover:border-red-500/40 hover:text-red-500 disabled:opacity-50"
                >
                  Simulate Failed
                </button>
              </div>
            </div>
          </div>

          {/* Right: Order Breakdown */}
          <aside className="tixfly-card p-6 sm:p-7">
            <h2 className="text-base font-extrabold text-ink">Order Details</h2>
            <p className="mt-1 text-xs text-muted">{order.eventTitle}</p>
            <p className="mt-0.5 text-xs text-muted tabular-nums">
              {order.eventDate} · {order.eventVenue}, {order.eventCity}
            </p>

            <div className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm">
              {order.items.map((line) => (
                <div key={line.ticketCategoryId} className="flex justify-between gap-3">
                  <span className="text-ink/90">
                    {line.quantity}× {line.ticketName}
                  </span>
                  <span className="shrink-0 font-bold text-ink tabular-nums">
                    {formatIDR(line.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-muted">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatIDR(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>
                  Fees {order.feeResponsibility === 'creator' ? '(covered by host)' : ''}
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {order.feeResponsibility === 'creator'
                    ? 'Rp0'
                    : formatIDR(order.totalFees)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm font-bold text-ink">
                <span>Total</span>
                <span className="text-xl font-extrabold text-brand tabular-nums dark:text-lime">
                  {formatIDR(order.buyerTotal)}
                </span>
              </div>
            </div>

            <div className="mt-5 rounded-[14px] bg-surface2/70 p-4 text-xs">
              <p className="font-bold text-ink">Delivered to</p>
              <p className="mt-1 text-muted">{order.buyer.fullName}</p>
              <p className="text-muted">{order.buyer.email}</p>
              {order.buyer.jerseySize && (
                <p className="mt-1 text-muted">Jersey Size: {order.buyer.jerseySize}</p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
