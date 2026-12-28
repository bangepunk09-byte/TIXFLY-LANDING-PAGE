import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from './components/Footer';
import { AuthModalProvider, useAuthModal } from './components/LoginModal';
import { Navbar } from './components/Navbar';
import { PageTransitionProvider, RouteTransition } from './components/PageTransition';
import { LanguageProvider } from './lib/i18n';
import { BlogPage } from './pages/BlogPage';
import { CaseStudyPage } from './pages/CaseStudyPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { EventSimulatorPage } from './pages/EventSimulatorPage';
import { EventsPage } from './pages/EventsPage';
import { HomePage } from './pages/HomePage';
import { AboutPage, ContactPage, IndustriesPage, SolutionsPage } from './pages/InfoPage';
import { OrganizerDashboardPage } from './pages/OrganizerDashboardPage';
import { PaymentPage } from './pages/PaymentPage';
import { TicketPage } from './pages/TicketPage';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = requestAnimationFrame(() => {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        }
      });
      return () => cancelAnimationFrame(id);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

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

export default function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <PageTransitionProvider>
          <AuthModalProvider>
            <ScrollToTop />
            <Toaster position="top-right" richColors />
            <div className="flex min-h-screen flex-col bg-bg text-ink">
          <Navbar />
          <RouteTransition>
            <Routes>
              {/* Tahap 1 — Public Website & Event Catalog */}
              <Route path="/" element={<HomePage />} />
              <Route path="/events" element={<EventsPage />} />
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

              {/* Tahap 3 routes — Organizer Auth & Personalized Setup */}
              <Route path="/login" element={<LoginRouteTrigger />} />
              <Route path="/register" element={<RegisterRouteTrigger />} />
              <Route path="/create-event" element={<CreateEventPage />} />
              <Route path="/organizer/onboarding" element={<Navigate to="/create-event" replace />} />

              {/* Tahap 4 routes — Organizer Dashboard & Content Manager (CMS) */}
              <Route path="/organizer/*" element={<OrganizerDashboardPage />} />

              {/* Live Event Simulator Studio (Auth-Protected) */}
              <Route path="/simulator" element={<EventSimulatorPage />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </RouteTransition>
          <Footer />
        </div>
        </AuthModalProvider>
        </PageTransitionProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
