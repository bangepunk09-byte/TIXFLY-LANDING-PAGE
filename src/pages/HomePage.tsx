import { useMemo } from 'react';
import { HeroSection } from '../components/HeroSection';
import {
  EventCatalogPreview,
  EventIndustriesSection,
  HowItWorksSection,
  OrganizerCtaSection,
} from '../components/LandingSections';
import { RevenueCalculatorSection } from '../components/RevenueCalculatorSection';
import { loadEvents } from '../data/storage';

export function HomePage() {
  const events = useMemo(() => loadEvents(), []);

  return (
    <main>
      <HeroSection />
      <EventIndustriesSection />
      <EventCatalogPreview events={events} />
      <HowItWorksSection />
      <RevenueCalculatorSection />
      <OrganizerCtaSection />
    </main>
  );
}
