import { useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from './components/Footer';
import { CreateEventModalProvider, useCreateEventModal } from './components/CreateEventModal';
import { AuthModalProvider, useAuthModal } from './components/LoginModal';
import { Navbar } from './components/Navbar';
import { PageTransitionProvider, RouteTransition } from './components/PageTransition';
import { PHOTO_SIM_PRELOAD_ASSETS } from './components/PhotoTaggingLiveDemo';
import { preloadImages } from './components/SmoothImage';
import { PAYMENT_CHANNELS } from './data/paymentChannels';
import { TIXFLY_PRODUCTS } from './data/products';
import { useCmsData } from './hooks/useCmsData';
import { LanguageProvider } from './lib/i18n';
import { BlogPage } from './pages/BlogPage';
import { CaseStudyPage } from './pages/CaseStudyPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { EventWorldPage } from './pages/EventWorldPage';
import { EventsPage } from './pages/EventsPage';
import { HomePage } from './pages/HomePage';
import { AboutPage, ContactPage, IndustriesPage, SolutionsPage } from './pages/InfoPage';
import { OrganizerDashboardPage } from './pages/OrganizerDashboardPage';
import { PaymentPage } from './pages/PaymentPage';
import { ProductPage } from './pages/ProductPage';
import { TicketBuilderPage } from './pages/TicketBuilderPage';
import { TicketPage } from './pages/TicketPage';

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

function AssetPreloader() {
  const cms = useCmsData();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      preloadImages([
        ...PAYMENT_CHANNELS.map((c) => c.logoSrc),
        '/assets/payment-logos/jenius.svg?v=2',
        '/assets/payment-logos/maybank.svg?v=2',
        '/assets/payment-logos/btn.svg?v=2',
        ...cms.heroSlides.map((s) => s.image),
        ...TIXFLY_PRODUCTS.map((p) => p.heroImage),
        ...PHOTO_SIM_PRELOAD_ASSETS,
      ]);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [cms.heroSlides]);

  return null;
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

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <PageTransitionProvider>
          <CreateEventModalProvider>
          <AuthModalProvider>
            <ScrollToTop />
            <AssetPreloader />
            <Toaster position="top-right" richColors />
            <div className="flex min-h-screen flex-col bg-bg text-ink">
          <Navbar />
          <RouteTransition>
            <Routes>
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

              {/* Tahap 2 routes — Event Detail, Guest Checkout & E-Ticket */}
              <Route path="/events/:slug" element={<EventDetailPage />} />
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
          </RouteTransition>
          <Footer />
        </div>
        </AuthModalProvider>
        </CreateEventModalProvider>
        </PageTransitionProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
