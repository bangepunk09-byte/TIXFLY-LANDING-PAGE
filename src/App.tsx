import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Toaster } from 'sonner';
import { CardSpotlightTracker } from './components/CardSpotlightTracker';
import { Footer } from './components/Footer';
import { CreateEventModalProvider, useCreateEventModal } from './components/CreateEventModal';
import { EventPurchaseModalProvider, useEventPurchaseModal } from './components/EventPurchaseModal';
import { LiveEventAuthProvider } from './components/LiveEventAuthContext';
import { AuthModalProvider, useAuthModal } from './components/LoginModal';
import { Navbar } from './components/Navbar';
import { PageTransitionProvider, RouteTransition } from './components/PageTransition';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { recordWebPageView } from './data/webAnalytics';
import { LanguageProvider } from './lib/i18n';
import { HomePage } from './pages/HomePage';

const BlogPage = lazy(() => import('./pages/BlogPage').then((m) => ({ default: m.BlogPage })));
const CaseStudyPage = lazy(() => import('./pages/CaseStudyPage').then((m) => ({ default: m.CaseStudyPage })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const EventWorldPage = lazy(() => import('./pages/EventWorldPage').then((m) => ({ default: m.EventWorldPage })));
const EventsPage = lazy(() => import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })));
const AboutPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.ContactPage })));
const IndustriesPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.IndustriesPage })));
const SolutionsPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.SolutionsPage })));
const OrganizerDashboardPage = lazy(() =>
  import('./pages/OrganizerDashboardPage').then((m) => ({ default: m.OrganizerDashboardPage })),
);
const PaymentPage = lazy(() => import('./pages/PaymentPage').then((m) => ({ default: m.PaymentPage })));
const ProductPage = lazy(() => import('./pages/ProductPage').then((m) => ({ default: m.ProductPage })));
const TicketBuilderPage = lazy(() =>
  import('./pages/TicketBuilderPage').then((m) => ({ default: m.TicketBuilderPage })),
);
const TicketPage = lazy(() => import('./pages/TicketPage').then((m) => ({ default: m.TicketPage })));
const GateScannerPage = lazy(() =>
  import('./pages/GateScannerPage').then((m) => ({ default: m.GateScannerPage })),
);

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if (hash) {
      const id = requestAnimationFrame(() => {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        }
      });
      return () => cancelAnimationFrame(id);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash]);

  return null;
}

function WebAnalyticsTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    recordWebPageView(pathname);
  }, [pathname]);
  return null;
}

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center bg-bg">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

function LoginRouteTrigger() {
  const { openLoginModal } = useAuthModal();
  useEffect(() => {
    openLoginModal();
  }, [openLoginModal]);
  return <HomePage />;
}

function RegisterRouteTrigger() {
  const { openRegisterModal } = useAuthModal();
  useEffect(() => {
    openRegisterModal();
  }, [openRegisterModal]);
  return <HomePage />;
}

function CreateEventRouteTrigger() {
  const { openCreateEventModal } = useCreateEventModal();
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const modulesRaw = searchParams.get('modules');
    openCreateEventModal({
      product: searchParams.get('product') || undefined,
      module: searchParams.get('module') || undefined,
      modules: modulesRaw ? modulesRaw.split(',').filter(Boolean) : undefined,
      eventId: searchParams.get('eventId') || undefined,
      mode: searchParams.get('mode') === 'standalone' ? 'standalone' : undefined,
      seatmap: searchParams.get('seatmap') === 'embed',
    });
  }, [openCreateEventModal, searchParams]);
  return <HomePage />;
}

function EventDetailRouteTrigger() {
  const { slug } = useParams();
  const { openEventPurchaseModal } = useEventPurchaseModal();
  useEffect(() => {
    if (slug) {
      openEventPurchaseModal(slug, { onCloseNavigateTo: '/events' });
    }
  }, [slug, openEventPurchaseModal]);
  return <EventsPage />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
    <LanguageProvider>
      <BrowserRouter>
        <PageTransitionProvider>
          <EventPurchaseModalProvider>
          <CreateEventModalProvider>
          <LiveEventAuthProvider>
          <AuthModalProvider>
            <ScrollToTop />
            <ScrollProgressBar />
            <CardSpotlightTracker />
            <WebAnalyticsTracker />
            <Toaster position="top-right" richColors />
            <AppChrome />
        </AuthModalProvider>
        </LiveEventAuthProvider>
        </CreateEventModalProvider>
        </EventPurchaseModalProvider>
        </PageTransitionProvider>
      </BrowserRouter>
    </LanguageProvider>
    </MotionConfig>
  );
}

function AppChrome() {
  const { pathname } = useLocation();
  const isStandaloneScanner = pathname.startsWith('/gate-scanner');

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      {!isStandaloneScanner && <Navbar />}
      <RouteTransition>
        <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Standalone Mobile Gate Scanner App (opened via phone QR scan) */}
          <Route path="/gate-scanner/:passId" element={<GateScannerPage />} />

          {/* Tahap 1 — Public Website & Event Catalog */}
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/products" element={<ProductPage />} />
          <Route path="/products/:slug" element={<ProductPage />} />
          <Route path="/solutions" element={<SolutionsPage />} />
          <Route path="/industries" element={<IndustriesPage />} />
          <Route path="/case-studies" element={<CaseStudyPage />} />
          <Route path="/case-studies/:slug" element={<CaseStudyPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Tahap 2 routes — Event Purchase Full Popup, Guest Checkout & E-Ticket */}
          <Route path="/events/:slug" element={<EventDetailRouteTrigger />} />
          <Route path="/checkout/:eventId" element={<CheckoutPage />} />
          <Route path="/payment/:orderId" element={<PaymentPage />} />
          <Route path="/ticket/:ticketId" element={<TicketPage />} />

          {/* Tahap 3 routes — Organizer Auth & Popup Event Creation */}
          <Route path="/login" element={<LoginRouteTrigger />} />
          <Route path="/register" element={<RegisterRouteTrigger />} />
          <Route path="/create-event" element={<CreateEventRouteTrigger />} />
          <Route path="/organizer/onboarding" element={<Navigate to="/create-event" replace />} />

          {/* Tahap 4 routes — Organizer Dashboard & Content Manager (CMS) */}
          <Route path="/organizer/*" element={<OrganizerDashboardPage />} />

          {/* Legacy simulator route redirected to home */}
          <Route path="/simulator" element={<Navigate to="/" replace />} />

          {/* Public 3D Event World Builder & Estimator Game */}
          <Route path="/event-world" element={<EventWorldPage />} />

          {/* Package Checkout -> Popup Modal Auto-Provisioning */}
          <Route path="/purchase" element={<CreateEventRouteTrigger />} />

          {/* Print-Ready Ticket Artwork & Barcode Builder */}
          <Route path="/ticket-builder" element={<TicketBuilderPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </RouteTransition>
      {!isStandaloneScanner && <Footer />}
    </div>
  );
}
