import creativeConfImg from '../assets/images/event_creative_conf_1798460110683.jpg';
import musicFestImg from '../assets/images/event_music_festival_1798460108175.jpg';
import runningFestImg from '../assets/images/event_running_festival_1798460108581.jpg';
import urbanExpoImg from '../assets/images/event_urban_expo_1798460107740.jpg';
import wellnessFestImg from '../assets/images/event_wellness_fest_1798460109664.jpg';
import stadiumHeroImg from '../assets/images/hero_tixfly_stadium_1798460108204.jpg';
import handoverHeroImg from '../assets/images/product_handover_hero_1798520340836.jpg';
import { HERO_SLIDES, PARTNER_LOGOS } from './mockEvents';
import { pricingConfig } from './pricingConfig';
import type { AddonConfig } from '../types/tixfly';

export const CMS_STORAGE_KEY = 'tixfly_cms_v1';

export interface CmsHeroSlide {
  id: string;
  headline: string;
  description: string;
  image: string;
}

export interface CmsSiteCopy {
  ctaHeadline: string;
  ctaDescription: string;
  ctaButtonLabel: string;
  ctaBannerImage?: string;
  aboutTagline: string;
  aboutSubline: string;
  aboutHeadline: string;
  aboutLead: string;
  aboutBannerImage: string;
  footerTagline: string;
}

export type CmsBlogCategory = 'Ticketing' | 'Operations' | 'Growth' | 'Product';

export interface CmsBlogArticle {
  id: string;
  category: CmsBlogCategory;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
  author: string;
  image: string;
  imageAlt: string;
  content: string[];
}

export interface CmsCaseStudyProduct {
  name: string;
  role: string;
  type: 'Core Platform' | 'Modular Add-on';
}

export interface CmsCaseStudyGalleryItem {
  src: string;
  alt: string;
  caption: string;
}

export interface CmsCaseStudy {
  slug: string;
  title: string;
  category: string;
  client: string;
  date: string;
  location: string;
  summary: string;
  heroImage: string;
  heroAlt: string;
  metrics: { label: string; value: string; note: string }[];
  challenge: string;
  solution: string;
  productsUsed: CmsCaseStudyProduct[];
  gallery: CmsCaseStudyGalleryItem[];
}

export interface CmsPartnerLogo {
  id: string;
  name: string;
  category: string;
  logoUrl?: string;
}

export interface CmsSolutionIllustrations {
  hero?: string;
  ecosystem?: string;
  discovery?: string;
  addons?: string;
}

export interface CmsData {
  heroSlides: CmsHeroSlide[];
  siteCopy: CmsSiteCopy;
  trustedLogos: CmsPartnerLogo[];
  solutionIllustrations: CmsSolutionIllustrations;
  addons: AddonConfig[];
  blogArticles: CmsBlogArticle[];
  caseStudies: CmsCaseStudy[];
  updatedAt: string;
}

export const CMS_IMAGE_PRESETS = [
  { label: 'Stadium Night', url: stadiumHeroImg },
  { label: 'Music Festival', url: musicFestImg },
  { label: 'Running Festival', url: runningFestImg },
  { label: 'Creative Conference', url: creativeConfImg },
  { label: 'Urban Expo', url: urbanExpoImg },
  { label: 'Wellness Gathering', url: wellnessFestImg },
  { label: 'Safe Ticket Exchange', url: handoverHeroImg },
] as const;

export const DEFAULT_CMS_DATA: CmsData = {
  heroSlides: HERO_SLIDES.map((s) => ({
    id: s.id,
    headline: s.headline,
    description: s.description,
    image: s.id === 'slide-anti-forgery' ? handoverHeroImg : s.image,
  })),
  siteCopy: {
    ctaHeadline: 'Ready to Create Your Next Event?',
    ctaDescription:
      'Everything you need to create, manage, and sell tickets. Start building your event with TixFly.',
    ctaButtonLabel: 'Create Your Event',
    aboutTagline: 'About TixFly',
    aboutSubline: 'Ticketing first, modular operations whenever your event scales.',
    aboutHeadline: 'Break the Ordinary. Keep Things Moving.',
    aboutLead:
      'TixFly was designed around a straightforward belief: event organizers should own their audience relationships, operate ticketing with full financial clarity, and activate complex venue operations only when needed.',
    aboutBannerImage: stadiumHeroImg,
    footerTagline: 'Ticketing First. Add-ons When Needed. One Connected Platform.',
  },
  trustedLogos: PARTNER_LOGOS.map((p, idx) => ({
    id: `partner-${idx + 1}`,
    name: p.name,
    category: p.category,
  })),
  solutionIllustrations: {},
  addons: Object.values(pricingConfig.addons).map((a) => ({
    ...a,
    suitableFor: [...a.suitableFor],
    tags: [...a.tags],
  })),
  blogArticles: [
    {
      id: 'guest-checkout-conversion',
      category: 'Growth',
      title: 'Why Zero-Login Guest Checkout Boosts Ticket Conversion',
      excerpt:
        'Forcing attendees to create an account before paying causes unnecessary drop-off. Here is how email-first checkout lifts completion rates.',
      date: '18 Dec 2026',
      readTime: '4 min read',
      author: 'TixFly Editorial',
      image: musicFestImg,
      imageAlt: 'Live music festival stage crowd at night',
      content: [
        'Most ticket buyers arrive from a social link or chat message with a single goal: secure their pass before the tier sells out. Every extra registration step introduces friction that turns ready buyers into abandoned carts.',
        'With guest checkout, attendees only select their ticket tier, enter their name and email address, and complete payment. Their unique QR e-ticket is delivered right away without password prompts or account verification hurdles.',
        'Organizers still capture every essential buyer record for receipts, gate validation, and post-event announcements—while audiences enjoy a faster, calmer buying flow.',
      ],
    },
    {
      id: 'running-event-rpc-guide',
      category: 'Operations',
      title: 'Running Seamless Race Pack Collection for 10,000+ Runners',
      excerpt:
        'Practical tips on pairing QR check-in with bib assignment, jersey sizing, and bag drop lanes so race weekend stays calm.',
      date: '12 Dec 2026',
      readTime: '5 min read',
      author: 'TixFly Operations',
      image: runningFestImg,
      imageAlt: 'City marathon runners racing past cheering spectators',
      content: [
        'Race day begins long before the starting horn. Bottle-necked race pack queues frustrate participants and drain volunteer energy before the run even starts.',
        'By tying bib numbers, jersey sizes, and bag drop tags directly to each runner’s core ticket QR code, staff can verify and hand off kits in seconds instead of flipping through printed spreadsheets.',
        'Divide pickup counters by category or time slot, pre-sort high-demand jersey sizes near the front desk, and monitor live pickup throughput to shift staff where queues begin forming.',
      ],
    },
    {
      id: 'transparent-fee-models',
      category: 'Ticketing',
      title: 'Organizer-Paid vs. Buyer-Paid Service Fees: Choosing the Right Model',
      excerpt:
        'A straightforward guide to pricing ticket tiers cleanly while keeping platform fees transparent for both creators and attendees.',
      date: '05 Dec 2026',
      readTime: '3 min read',
      author: 'TixFly Finance',
      image: creativeConfImg,
      imageAlt: 'Modern auditorium conference session in progress',
      content: [
        'How you display ticketing fees shapes buyer trust. Under the organizer-paid model, attendees see one clean all-in price matching the poster, and TixFly’s tiered platform fee (Flat Rp3.000/ticket for Rp0–Rp100.000, or 4%/ticket above Rp100.000) is deducted from gross revenue.',
        'Under the buyer-paid model, your ticket face value stays intact and the tiered platform fee is added transparently at checkout before payment confirmation.',
        'Try simulating both options inside the Event Revenue Calculator to see exact net payout numbers before opening sales.',
      ],
    },
    {
      id: 'modular-addons-explained',
      category: 'Product',
      title: 'Ticketing First, Add-ons When Needed: How Modular Setup Works',
      excerpt:
        'Stop paying for complex venue software you do not use. Activate gate scanning, seatmaps, or cashless POS only when your event demands it.',
      date: '29 Nov 2026',
      readTime: '4 min read',
      author: 'TixFly Product',
      image: urbanExpoImg,
      imageAlt: 'Visitors exploring a contemporary exhibition hall',
      content: [
        'An intimate weekend comedy show and a 10,000-person city marathon do not share the same operational requirements—yet legacy platforms often bundle both into rigid enterprise tiers.',
        'Every event on TixFly starts with core ticketing: quota tracking, guest checkout, built-in interactive seatmaps, and unique QR issuance. From there, organizers switch on individual modules like multiple gate routing, on-site Man Power crew, POS, or digital certificates.',
        'Because every add-on connects to the same ticket ID, there are no disconnected CSV exports or manual syncs between vendors.',
      ],
    },
    {
      id: 'multi-gate-crowd-flow',
      category: 'Operations',
      title: 'Cutting Stadium Entry Queues With Zone-Based Gate Routing',
      excerpt:
        'How dividing ticket tiers across dedicated entry gates keeps peak concert doors moving without sacrificing QR security.',
      date: '21 Nov 2026',
      readTime: '5 min read',
      author: 'TixFly Operations',
      image: stadiumHeroImg,
      imageAlt: 'Packed stadium crowd lit by purple and lime beams',
      content: [
        'Most entry delays happen when VIP, Festival, and General Admission holders funnel toward a single scanning checkpoint at peak arrival hour.',
        'Zone-based gate management assigns each ticket tier to a dedicated entrance lane while keeping scan validation synced in real time across devices.',
        'When paired with offline-ready QR scanners, your gate crew keeps lines moving smoothly even if venue Wi-Fi drops temporarily.',
      ],
    },
    {
      id: 'community-wellness-events',
      category: 'Growth',
      title: 'Designing Repeat Attendance for Wellness & Community Series',
      excerpt:
        'Simple habits that turn first-time weekend workshop guests into returning regulars across every seasonal drop.',
      date: '14 Nov 2026',
      readTime: '4 min read',
      author: 'TixFly Editorial',
      image: wellnessFestImg,
      imageAlt: 'Outdoor wellness event gathering in daylight',
      content: [
        'Community-led wellness sessions, creative workshops, and local pop-ups thrive on consistency. Clear schedules, instant confirmation emails, and frictionless entry help newcomers feel welcome from the first click.',
        'Collect only what matters during checkout, send a helpful reminder with venue directions the day before, and announce the next date while the post-event energy is still high.',
      ],
    },
  ],
  caseStudies: [
    {
      slug: 'jakarta-music-festival',
      title: 'Jakarta Music Festival',
      category: 'Music & Concerts',
      client: 'Harmoni Live Nusantara',
      date: '15 – 16 Aug 2026 · 15:00 – 23:00 WIB',
      location: 'GBK Senayan, Jakarta',
      summary:
        'Managing 6,500+ multi-tier festival attendees across 4 outdoor stages with multi-gate QR scanning and cashless F&B terminals.',
      heroImage: musicFestImg,
      heroAlt: 'Main stage laser lights and packed crowd at Jakarta Music Festival',
      metrics: [
        { label: 'Tickets Issued', value: '6,500+', note: 'Across Early Bird, GA & VIP tiers' },
        { label: 'Peak Gate Speed', value: '1.8 sec', note: 'Average QR scan & entry validation' },
        { label: 'Active Modules', value: '4 Tools', note: 'Connected to core ticket IDs' },
      ],
      challenge:
        'Previous festival editions faced long entry bottlenecks when VIP and General Admission buyers lined up together, alongside fragmented F&B cash handling across 22 festival booths.',
      solution:
        'Harmoni Live ran core multi-tier ticketing on TixFly while activating zone-based Multiple Gate Management and offline-capable QR Check-in scanners, plus cashless POS terminals linked directly to attendee passes.',
      productsUsed: [
        { name: 'Core Ticketing & Guest Checkout', type: 'Core Platform', role: 'Multi-tier quota control with zero-login checkout and instant QR e-ticket delivery.' },
        { name: 'Multiple Gate Management', type: 'Modular Add-on', role: 'Separated North, East, and VIP fast-track lanes by ticket tier.' },
        { name: 'Advanced QR Check-in', type: 'Modular Add-on', role: '18 handheld scanner devices synced in real time with offline fallback.' },
        { name: 'POS System', type: 'Modular Add-on', role: 'Cashless merchandise and food court checkout across festival booths.' },
        { name: 'Custom Branding', type: 'Modular Add-on', role: 'Branded festival microsite, custom e-ticket passes, and official sender domain.' },
      ],
      gallery: [
        { src: stadiumHeroImg, alt: 'Packed stadium audience facing main concert stage', caption: 'Main stage arena at peak evening headliner set with zero gate backlog.' },
        { src: musicFestImg, alt: 'Purple and lime lighting across outdoor festival stage', caption: 'Zone-separated VIP and GA viewing decks managed via tier-coded QR passes.' },
        { src: urbanExpoImg, alt: 'Festival concourse merchandise and sponsor booths', caption: 'Cashless POS terminals powering sponsor booths and official merch stands.' },
      ],
    },
    {
      slug: 'jakarta-running-festival',
      title: 'Jakarta Running Festival',
      category: 'Arena & Sports',
      client: 'RunID Endurance Collective',
      date: '11 Oct 2026 · 05:00 – 11:00 WIB',
      location: 'Monas & Sudirman Corridor, Jakarta',
      summary:
        'Coordinating 10,000 runners from registration through QR-powered Race Pack Collection and tagless race-morning Bag Drop.',
      heroImage: runningFestImg,
      heroAlt: 'Thousands of marathon runners passing downtown Jakarta skyline',
      metrics: [
        { label: 'Registered Runners', value: '10,000', note: '5K, 10K & Half Marathon waves' },
        { label: 'RPC Handover Time', value: '35 sec', note: 'Average bib & jersey pickup time' },
        { label: 'Bag Drop Claim', value: '100%', note: 'Zero mismatched runner baggage' },
      ],
      challenge:
        'Coordinating jersey sizing, bib assignment, and 10,000 race-morning bag claims across pre-race expo and 05:00 AM start corrals historically required printed sheets and manual stickers.',
      solution:
        'TixFly unified runner registration with Race Pack Collection and Bag Drop modules so volunteers scanned one core QR code to verify jersey size, assign bib numbers, and pair morning baggage.',
      productsUsed: [
        { name: 'Core Ticketing & Category Quotas', type: 'Core Platform', role: 'Wave-based slots for 5K, 10K, and 21K categories with live capacity caps.' },
        { name: 'Race Pack Collection (RPC)', type: 'Modular Add-on', role: 'Verified runner ID, jersey size inventory, and bib assignment at the expo.' },
        { name: 'Bag Drop Management', type: 'Modular Add-on', role: 'Digital locker pairing linked to each runner’s QR code at Monas start zone.' },
        { name: 'Advanced QR Check-in', type: 'Modular Add-on', role: 'Corral entry verification and post-finish medal redemption tracking.' },
      ],
      gallery: [
        { src: runningFestImg, alt: 'Runners crossing the city marathon start avenue', caption: 'Wave-timed start along Sudirman after smooth early-morning corral check-in.' },
        { src: wellnessFestImg, alt: 'Runners gathering at outdoor recovery and finisher plaza', caption: 'Post-run recovery plaza and quick digital bag claim area.' },
        { src: urbanExpoImg, alt: 'Pre-race expo and race pack pickup counters', caption: 'Organized expo counters handling 10,000 bib and jersey pickups over 3 days.' },
      ],
    },
    {
      slug: 'creative-conference-2027',
      title: 'Creative Conference 2027',
      category: 'Conference & Seminars',
      client: 'Karya Design Forum',
      date: '22 – 23 Jan 2027 · 08:30 – 17:30 WIB',
      location: 'ICE BSD City, Tangerang',
      summary:
        'Running a multi-track design & product conference with numbered auditorium seatmaps, breakout capacity control, and automated digital certificates.',
      heroImage: creativeConfImg,
      heroAlt: 'Packed modern auditorium listening to keynote speaker on stage',
      metrics: [
        { label: 'Delegates Attended', value: '2,400', note: 'Keynote + 14 breakout sessions' },
        { label: 'Seat Utilization', value: '97%', note: 'Tracked via interactive seatmaps' },
        { label: 'Certificates Sent', value: '2,180', note: 'Auto-issued upon QR check-in' },
      ],
      challenge:
        'Workshop tracks frequently overbooked while main hall seats went unallocated, and issuing verified attendance certificates manually took two weeks after the summit ended.',
      solution:
        'Karya Design Forum paired interactive keynote seatmaps with Session Management for workshop tracks, Man Power room ushers, and automated Certificate Management triggered right after gate check-in.',
      productsUsed: [
        { name: 'Core Ticketing & Corporate Orders', type: 'Core Platform', role: 'Individual and team passes issued via instant email receipts and QR passes.' },
        { name: 'Man Power (On-Site Ushers)', type: 'Modular Add-on', role: 'Trained gate marshals and hall ushers managing delegate seating and auditorium flow.' },
        { name: 'Session Management', type: 'Modular Add-on', role: 'Per-room breakout reservation and real-time door capacity enforcement.' },
        { name: 'Certificate Management', type: 'Modular Add-on', role: 'Automated personalized PDF certificates sent to checked-in delegates.' },
        { name: 'Advanced Analytics', type: 'Modular Add-on', role: 'Session attendance heatmaps and post-conference sponsor engagement reports.' },
      ],
      gallery: [
        { src: creativeConfImg, alt: 'Keynote auditorium with full seated audience and purple stage visuals', caption: 'Main auditorium keynote seated cleanly using pre-selected interactive seat tiers.' },
        { src: urbanExpoImg, alt: 'Networking lounge and partner exhibition hall outside breakout rooms', caption: 'Delegate networking foyer between multi-track afternoon breakout sessions.' },
        { src: wellnessFestImg, alt: 'Afternoon community roundtable gathering', caption: 'Small-group workshop track with automated QR check-in and certificate trigger.' },
      ],
    },
  ],
  updatedAt: new Date().toISOString(),
};

export function loadCmsData(): CmsData {
  try {
    const raw = window.localStorage.getItem(CMS_STORAGE_KEY);
    if (!raw) return DEFAULT_CMS_DATA;
    const parsed = JSON.parse(raw) as Partial<CmsData>;
    const parsedSlides =
      Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0
        ? parsed.heroSlides
        : DEFAULT_CMS_DATA.heroSlides;

    const antiForgeryDefault = DEFAULT_CMS_DATA.heroSlides.find(
      (s) => s.id === 'slide-anti-forgery',
    );
    const mergedHeroSlides =
      antiForgeryDefault && !parsedSlides.some((s) => s.id === 'slide-anti-forgery')
        ? [...parsedSlides, antiForgeryDefault]
        : parsedSlides;

    return {
      heroSlides: mergedHeroSlides,
      siteCopy: {
        ...DEFAULT_CMS_DATA.siteCopy,
        ...(parsed.siteCopy ?? {}),
      },
      trustedLogos:
        Array.isArray(parsed.trustedLogos) && parsed.trustedLogos.length > 0
          ? parsed.trustedLogos
          : DEFAULT_CMS_DATA.trustedLogos,
      solutionIllustrations: {
        ...(parsed.solutionIllustrations ?? {}),
      },
      addons: (() => {
        if (!Array.isArray(parsed.addons) || parsed.addons.length === 0) {
          return DEFAULT_CMS_DATA.addons;
        }
        const migrated: AddonConfig[] = [];
        const seenIds = new Set<string>();
        for (const item of parsed.addons) {
          if (item.id === 'seatmap' || item.id === 'manPower') {
            if (!seenIds.has('manPower')) {
              seenIds.add('manPower');
              const base = pricingConfig.addons.manPower;
              migrated.push(
                item.id === 'manPower'
                  ? {
                      ...base,
                      ...item,
                      model: base.model,
                      defaultQuantity: item.defaultQuantity ?? base.defaultQuantity,
                      minQuantity: item.minQuantity ?? base.minQuantity,
                      maxQuantity: item.maxQuantity ?? base.maxQuantity,
                      unitLabel: item.unitLabel ?? base.unitLabel,
                    }
                  : { ...base, suitableFor: [...base.suitableFor], tags: [...base.tags] },
              );
            }
            continue;
          }
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            migrated.push(item);
          }
        }
        return migrated;
      })(),
      blogArticles:
        Array.isArray(parsed.blogArticles)
          ? parsed.blogArticles
          : DEFAULT_CMS_DATA.blogArticles,
      caseStudies:
        Array.isArray(parsed.caseStudies) && parsed.caseStudies.length > 0
          ? parsed.caseStudies
          : DEFAULT_CMS_DATA.caseStudies,
      updatedAt: parsed.updatedAt ?? DEFAULT_CMS_DATA.updatedAt,
    };
  } catch {
    return DEFAULT_CMS_DATA;
  }
}

export function saveCmsData(next: CmsData): void {
  try {
    const payload: CmsData = { ...next, updatedAt: new Date().toISOString() };
    window.localStorage.setItem(CMS_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new Event('tixfly-cms-change'));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetCmsData(): CmsData {
  try {
    window.localStorage.removeItem(CMS_STORAGE_KEY);
    window.dispatchEvent(new Event('tixfly-cms-change'));
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_CMS_DATA;
}
