import closeLoopHeroImg from '../assets/images/product_closeloop_hero_1798517880331.jpg';
import gamificationHeroImg from '../assets/images/product_gamification_hero_1798517881072.jpg';
import handoverHeroImg from '../assets/images/product_handover_hero_1798520340836.jpg';
import photoTaggingHeroImg from '../assets/images/product_phototagging_hero_1798523231541.jpg';
import posflyHeroImg from '../assets/images/product_posfly_hero_1798517881976.jpg';
import seatmapHeroImg from '../assets/images/product_seatmap_hero_1798517880184.jpg';
import sportModeHeroImg from '../assets/images/product_sportmode_hero_1798517880374.jpg';
import antiForgeryHeroImg from '../assets/images/event_creative_conf_1798460110683.jpg';

export interface ProductFeature {
  title: string;
  description: {
    en: string;
    id: string;
  };
}

export interface ProductWorkflowStep {
  step: string;
  title: { en: string; id: string };
  detail: { en: string; id: string };
}

export interface ProductItem {
  slug: string;
  name: string;
  subtitle: string;
  classification: {
    en: string;
    id: string;
  };
  summary: {
    en: string;
    id: string;
  };
  featuresHeading: {
    en: string;
    id: string;
  };
  coreValue: string;
  idealFor: string[];
  features: ProductFeature[];
  workflow: ProductWorkflowStep[];
  relatedCaseStudy?: {
    slug: string;
    label: string;
  };
  simulatorLink?: boolean;
  heroImage: string;
  heroAlt: string;
}

export const TIXFLY_PRODUCTS: ProductItem[] = [
  {
    slug: 'tixfly-close-loop',
    name: 'TixFly Close Loop',
    subtitle: 'Cashless Payment & Event Wallet',
    heroImage: closeLoopHeroImg,
    heroAlt: 'Festival attendee tapping a purple NFC wristband on a cashless payment reader at a booth',
    classification: {
      en: 'Dedicated Product Module',
      id: 'Modul Produk Khusus',
    },
    summary: {
      en: 'A dedicated cashless payment system built for fast, traceable transactions inside your event area — connecting attendee tickets, NFC wristbands, and tenant POS in one closed ecosystem.',
      id: 'Sistem pembayaran cashless untuk transaksi di dalam area event yang menghubungkan tiket peserta, gelang NFC, dan kasir tenant dalam satu ekosistem tertutup.',
    },
    featuresHeading: {
      en: 'Core Features',
      id: 'Fitur Inti',
    },
    coreValue: 'Zero Cash Leak. Instant Tap. Complete Financial Traceability.',
    idealFor: ['Music & Concerts', 'Brand Activation', 'Theme Park & Attractions', 'Exhibitions & Expos'],
    features: [
      {
        title: 'QR Ticket Payment',
        description: {
          en: 'Enable attendees to pay directly at booths using their existing unique TixFly e-ticket QR code.',
          id: 'Peserta dapat bertransaksi langsung di booth menggunakan QR code e-ticket TixFly mereka.',
        },
      },
      {
        title: 'NFC Wristband Payment',
        description: {
          en: 'Tap-and-go contactless transactions using RFID/NFC festival wristbands for ultra-fast queues.',
          id: 'Transaksi tap-and-go tanpa kontak dengan gelang NFC/RFID festival untuk antrean yang super cepat.',
        },
      },
      {
        title: 'Participant Wallet',
        description: {
          en: 'Personal event balance stored per attendee pass with clear transaction history.',
          id: 'Dompet saldo khusus event yang melekat di setiap akun/tiket peserta beserta riwayat transaksi lengkap.',
        },
      },
      {
        title: 'Wallet Activation & Redemption',
        description: {
          en: 'Pair physical wristbands or QR passes with digital wallets seamlessly at registration booths.',
          id: 'Aktivasi dan penukaran saldo ke gelang fisik maupun e-ticket QR secara instan di titik registrasi.',
        },
      },
      {
        title: 'Balance Top-up',
        description: {
          en: 'Flexible online top-up before gates open or on-site top-up stations inside the venue.',
          id: 'Isi saldo fleksibel secara online sebelum acara atau langsung di loket top-up area venue.',
        },
      },
      {
        title: 'POS Transaction',
        description: {
          en: 'Seamless settlement between attendee event wallets and connected merchant POS terminals.',
          id: 'Pembayaran langsung antara dompet event peserta dengan terminal kasir tenant yang terhubung.',
        },
      },
      {
        title: 'Real-time Transaction Monitoring',
        description: {
          en: 'Live visibility over gross top-ups, spending velocity, and active wallet circulation.',
          id: 'Pantauan langsung total top-up, pergerakan transaksi tenant, dan sirkulasi saldo secara real-time.',
        },
      },
      {
        title: 'Dormant Balance Management',
        description: {
          en: 'Structured reconciliation and refund/settlement tracking for unused balances post-event.',
          id: 'Pengelolaan, rekonsiliasi, dan pelacakan sisa saldo tidak terpakai setelah event berakhir.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Ticket & Wallet Pairing', id: 'Aktivasi Tiket & Dompet' },
        detail: {
          en: 'Attendees activate their event wallet via QR ticket or swap into an NFC wristband at the gate.',
          id: 'Pengunjung mengaktifkan dompet via QR tiket atau menukar dengan gelang NFC di area registrasi.',
        },
      },
      {
        step: '02',
        title: { en: 'Top-up & Tap Anywhere', id: 'Top-up & Tap di Venue' },
        detail: {
          en: 'Balances are topped up via cashless channels and spent instantly across FnB and merchandise booths.',
          id: 'Saldo diisi lewat kanal digital/loket dan langsung dipakai tap untuk belanja FnB maupun merchandise.',
        },
      },
      {
        step: '03',
        title: { en: 'Live Settlement & Dormant Control', id: 'Monitoring & Rekonsiliasi' },
        detail: {
          en: 'Organizers inspect real-time wallet cashflow and settle tenant payouts & dormant balances cleanly.',
          id: 'Penyelenggara memantau arus kas real-time dan menyelesaikan payout tenant serta sisa saldo.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'jakarta-music-festival', label: 'Jakarta Music Festival' },
  },
  {
    slug: 'tixfly-gamification',
    name: 'TixFly Gamification',
    subtitle: 'Audience Engagement & Reward System',
    heroImage: gamificationHeroImg,
    heroAlt: 'Smiling event visitors holding smartphones beside a glowing interactive Spin Wheel booth',
    classification: {
      en: 'Dedicated Product Module',
      id: 'Modul Produk Khusus',
    },
    summary: {
      en: 'Drive deeper booth visits, sponsor interactions, and repeat attendee traffic through interactive activities, dynamic points, and instant rewards.',
      id: 'Sistem interaksi dan engagement pengunjung melalui aktivitas, poin, dan reward untuk meningkatkan trafik booth dan keterlibatan audiens.',
    },
    featuresHeading: {
      en: 'Core Features',
      id: 'Fitur Inti',
    },
    coreValue: 'Turn Foot Traffic Into Measurable Engagement & Brand Recall.',
    idealFor: ['Brand Activation', 'Exhibitions & Expos', 'Music & Concerts', 'Conference & Seminars'],
    features: [
      {
        title: 'Spin Wheel',
        description: {
          en: 'Interactive digital lucky wheel experiences tied to attendee passes or earned activity points.',
          id: 'Permainan roda keberuntungan interaktif yang terhubung ke tiket pengunjung atau poin aktivitas.',
        },
      },
      {
        title: 'Self Point Collection',
        description: {
          en: 'Attendees scan booth QR markers independently to claim participation points on the spot.',
          id: 'Pengunjung dapat memindai QR booth secara mandiri untuk mengumpulkan poin partisipasi instan.',
        },
      },
      {
        title: 'Staff-managed Point Distribution',
        description: {
          en: 'Booth staff verify completed challenges and award bonus points directly to attendee IDs.',
          id: 'Tim booth atau panitia dapat memvalidasi misi dan memberikan poin langsung ke ID peserta.',
        },
      },
      {
        title: 'Leaderboard',
        description: {
          en: 'Live participant rankings fueling friendly competition across stages, tracks, or expo days.',
          id: 'Papan peringkat langsung untuk memicu kompetisi sehat antar pengunjung sepanjang acara.',
        },
      },
      {
        title: 'Queue Management',
        description: {
          en: 'Digital slot control preventing physical bottlenecks at high-demand reward and activation booths.',
          id: 'Manajemen antrean digital agar area penukaran hadiah dan aktivasi populer tetap tertib.',
        },
      },
      {
        title: 'Dynamic Point Configuration',
        description: {
          en: 'Customize point weights, cooldown rules, and reward tiers per booth or time window.',
          id: 'Atur bobot poin, batas klaim, dan aturan reward secara fleksibel sesuai kebutuhan tiap aktivitas.',
        },
      },
      {
        title: 'Referral Points',
        description: {
          en: 'Reward attendees automatically when they invite friends to register or join challenges.',
          id: 'Sistem poin rujukan otomatis saat pengunjung mengajak rekan mendaftar atau ikut misi.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Configure Missions & Rules', id: 'Atur Misi & Bobot Poin' },
        detail: {
          en: 'Define booth checkpoints, point values, and Spin Wheel prize pools before doors open.',
          id: 'Tentukan misi booth, nilai poin, kuota antrean, serta hadiah Spin Wheel sebelum acara mulai.',
        },
      },
      {
        step: '02',
        title: { en: 'Scan, Play & Earn Points', id: 'Scan, Main & Kumpul Poin' },
        detail: {
          en: 'Visitors collect points via self-scan or staff validation and climb the live leaderboard.',
          id: 'Pengunjung mengumpulkan poin lewat self-scan atau staff dan bersaing di leaderboard langsung.',
        },
      },
      {
        step: '03',
        title: { en: 'Managed Queue & Redemption', id: 'Antrean Tertib & Klaim Hadiah' },
        detail: {
          en: 'Winners redeem merchandise or vouchers cleanly through built-in queue management.',
          id: 'Pemenang menukarkan reward atau merchandise tanpa penumpukan antrean di booth.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'creative-conference-2027', label: 'Creative Conference 2027' },
  },
  {
    slug: 'tixfly-sport-mode',
    name: 'TixFly Sport Mode',
    subtitle: 'Sports Event Management',
    heroImage: sportModeHeroImg,
    heroAlt: 'Smiling marathon runner checking in with a volunteer scanning a QR code at a Race Pack Collection counter',
    classification: {
      en: 'Dedicated Module · Includes TixFly Master RPC',
      id: 'Modul Khusus · Termasuk Kapabilitas RPC Master',
    },
    summary: {
      en: 'End-to-end sports event and participant operations in a single platform — built for city marathons, fun runs, triathlons, and stadium competitions.',
      id: 'Sistem pengelolaan event olahraga dan peserta dalam satu platform — dirancang untuk maraton kota, fun run, hingga kompetisi stadion.',
    },
    featuresHeading: {
      en: 'Product Focus',
      id: 'Fokus Produk',
    },
    coreValue: 'From Registration Line to Finish Gate — Every Runner Tracked Accurately.',
    idealFor: ['Arena & Sports', 'Tours & Experiences'],
    features: [
      {
        title: 'Participant Registration',
        description: {
          en: 'Structured registration forms capturing jersey sizes, emergency contacts, categories, and waivers.',
          id: 'Form registrasi terstruktur mencakup ukuran jersey, kontak darurat, kategori jarak, dan data peserta.',
        },
      },
      {
        title: 'Race Pack Collection',
        description: {
          en: 'Dedicated TixFly Master RPC workflow linking runner ticket QR codes directly to BIB & kit pickup.',
          id: 'Alur Race Pack Collection (kapabilitas TixFly Master) yang menghubungkan QR tiket peserta ke pengambilan BIB & kit.',
        },
      },
      {
        title: 'QR Verification',
        description: {
          en: 'Instant QR validation preventing duplicate pack claims and verifying category eligibility.',
          id: 'Validasi QR instan untuk mencegah pengambilan ganda dan memastikan kesesuaian kategori.',
        },
      },
      {
        title: 'Participant Check-in',
        description: {
          en: 'Rapid race-day corral and start-line verification for thousands of runners simultaneously.',
          id: 'Check-in cepat di hari lomba untuk memverifikasi ribuan pelari sebelum memasuki area start.',
        },
      },
      {
        title: 'Race Pack Redemption',
        description: {
          en: 'Track jersey size allocation, BIB numbers, timing chips, and authorized representative pickups.',
          id: 'Pencatatan penyerahan ukuran jersey, nomor BIB, timing chip, hingga pengambilan oleh wakil.',
        },
      },
      {
        title: 'Collection Tracking',
        description: {
          en: 'Complete audit trail per runner showing pickup timestamps, counter station, and remaining stock.',
          id: 'Jejak status pengambilan lengkap per peserta beserta waktu klaim dan sisa stok ukuran.',
        },
      },
      {
        title: 'Real-time Monitoring',
        description: {
          en: 'Live race-pack fulfillment percentages and check-in throughput across every distance category.',
          id: 'Pantauan langsung persentase pengambilan race pack dan arus check-in di seluruh kategori lari.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Structured Runner Data', id: 'Registrasi Data Pelari' },
        detail: {
          en: 'Runners select distance tiers and enter sizing & emergency data during ticket checkout.',
          id: 'Pelari memilih kategori jarak serta mengisi ukuran jersey dan data darurat saat pembelian tiket.',
        },
      },
      {
        step: '02',
        title: { en: 'QR Race Pack Redemption', id: 'Pengambilan Race Pack QR' },
        detail: {
          en: 'Counters scan runner QR codes to verify eligibility and log kit & BIB handover instantaneously.',
          id: 'Petugas scan QR pelari untuk memverifikasi kelayakan dan mencatat penyerahan paket lomba.',
        },
      },
      {
        step: '03',
        title: { en: 'Race-Day Gate & Live Stats', id: 'Check-in & Pantauan Langsung' },
        detail: {
          en: 'Operations teams monitor check-in velocity and remaining collection progress in real time.',
          id: 'Tim lapangan memantau kecepatan check-in serta progres kelengkapan peserta secara real-time.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'jakarta-running-festival', label: 'Jakarta Running Festival' },
  },
  {
    slug: 'tixfly-seatmap',
    name: 'TixFly Seatmap',
    subtitle: 'Reserved Seating Management',
    heroImage: seatmapHeroImg,
    heroAlt: 'Two smiling guests checking their reserved numbered seats on a smartphone inside a modern concert theater',
    classification: {
      en: 'TixFly Master Capability',
      id: 'Kapabilitas TixFly Master',
    },
    summary: {
      en: 'Structured seating and ticket category management mapped directly to your venue floor plan — ideal for auditoriums, concert halls, theaters, and stadium tiers.',
      id: 'Sistem pengaturan tempat duduk dan kategori tiket berdasarkan layout venue — ideal untuk auditorium, konser duduk, teater, dan tribun.',
    },
    featuresHeading: {
      en: 'Core Features',
      id: 'Fitur Inti',
    },
    coreValue: 'Exact Seat Control. Zero Double-Booking. Maximized Tier Yield.',
    idealFor: ['Music & Concerts', 'Conference & Seminars', 'Arena & Sports', 'Exhibitions & Expos'],
    features: [
      {
        title: 'Interactive Seatmap',
        description: {
          en: 'Zoomable visual floor plans displaying stage orientation, rows, aisles, and table clusters.',
          id: 'Denah kursi visual interaktif lengkap dengan orientasi panggung, baris, lorong, dan susunan meja.',
        },
      },
      {
        title: 'Seating Categories',
        description: {
          en: 'Color-coded zones (VVIP, VIP, Regular, Economy) mapped cleanly across rows or sections.',
          id: 'Pembagian zona berkode warna (VVIP, VIP, Regular, Economy) per baris atau area tribune.',
        },
      },
      {
        title: 'Seat Selection',
        description: {
          en: 'Attendees pick their exact preferred seats directly during ticket purchase.',
          id: 'Pembeli dapat memilih posisi nomor kursi pilihan mereka langsung saat memesan tiket.',
        },
      },
      {
        title: 'Seat Availability',
        description: {
          en: 'Instant visual distinction between available, locked, and already-purchased seats.',
          id: 'Status visual yang jelas antara kursi tersedia, terkunci sementara, dan sudah terjual.',
        },
      },
      {
        title: 'Reserved Seating',
        description: {
          en: 'Hold dedicated blocks for sponsors, VIP guests, press, or complimentary invitations.',
          id: 'Kunci blok kursi khusus untuk tamu VIP, sponsor, media, atau undangan penyelenggara.',
        },
      },
      {
        title: 'Flexible Ticket Pricing',
        description: {
          en: 'Assign distinct pricing tiers and visibility rules to each seating section dynamically.',
          id: 'Tetapkan harga tiket dan kuota berbeda untuk setiap zona kursi secara fleksibel.',
        },
      },
      {
        title: 'Real-time Seat Inventory',
        description: {
          en: 'Live inventory synchronization preventing concurrent checkout collisions across users.',
          id: 'Sinkronisasi stok kursi real-time untuk mencegah bentrok pembelian pada kursi yang sama.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Build Venue Layout', id: 'Susun Layout Venue' },
        detail: {
          en: 'Choose Theater, Concert Arena, Classroom, or Gala Round Table structures and paint zones.',
          id: 'Pilih format Theater, Arena, Conference, atau Round Table dan tandai zona harga tiap baris.',
        },
      },
      {
        step: '02',
        title: { en: 'Bind Ticket Categories & Pricing', id: 'Hubungkan Kategori & Harga' },
        detail: {
          en: 'Link each zone directly to ticket tiers and reserve VIP blocks in seconds.',
          id: 'Kaitkan zona ke kategori tiket serta pisahkan alokasi kursi undangan dengan cepat.',
        },
      },
      {
        step: '03',
        title: { en: 'Live Seat Selection at Checkout', id: 'Pilih Kursi Real-Time' },
        detail: {
          en: 'Buyers select exact seats synced live with inventory, reflected instantly on their QR pass.',
          id: 'Pembeli memilih nomor kursi langsung saat checkout dan tertera otomatis di e-ticket QR.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'creative-conference-2027', label: 'Creative Conference 2027' },
    simulatorLink: true,
  },
  {
    slug: 'posfly',
    name: 'POSFly',
    subtitle: 'Event Point of Sales & Transaction Management',
    heroImage: posflyHeroImg,
    heroAlt: 'Two smiling food and exhibition booth staff operating a sleek tablet POS terminal at a live event',
    classification: {
      en: 'Dedicated Event POS Suite',
      id: 'Sistem POS Event Terintegrasi',
    },
    summary: {
      en: 'Integrated point-of-sales system engineered to manage tenant stalls, exhibition booths, and FnB counters seamlessly throughout your live event.',
      id: 'Sistem POS terintegrasi untuk mengelola transaksi tenant, booth, dan FnB selama event berlangsung.',
    },
    featuresHeading: {
      en: 'Core Features',
      id: 'Fitur Inti',
    },
    coreValue: 'One System, Every Transaction, Total Control.',
    idealFor: ['Music & Concerts', 'Exhibitions & Expos', 'Theme Park & Attractions', 'Brand Activation'],
    features: [
      {
        title: 'Expo POS',
        description: {
          en: 'Transaction system tailored for tenants and exhibition booths.',
          id: 'Sistem transaksi untuk tenant dan exhibition booth.',
        },
      },
      {
        title: 'FnB POS',
        description: {
          en: 'Fast order-and-checkout flow built for high-volume food & beverage stalls.',
          id: 'Transaksi cepat untuk food & beverage.',
        },
      },
      {
        title: 'Central Cashier',
        description: {
          en: 'All tenant and booth transactions unified under one central cashier control.',
          id: 'Seluruh transaksi tenant terpusat dalam satu sistem.',
        },
      },
      {
        title: 'Offline Mode',
        description: {
          en: 'Keep processing sales uninterrupted even when venue internet connectivity drops.',
          id: 'Transaksi tetap berjalan tanpa koneksi internet.',
        },
      },
      {
        title: 'Scan Pass',
        description: {
          en: 'Validate access or member privileges by scanning attendee tickets or passes.',
          id: 'Validasi akses melalui pemindaian tiket atau pass.',
        },
      },
      {
        title: 'Table Layout',
        description: {
          en: 'Visual floor arrangement for organizing tenant zones, stalls, and dining tables.',
          id: 'Pengaturan posisi tenant dan booth.',
        },
      },
      {
        title: 'QRIS Payment',
        description: {
          en: 'Instant cashless QRIS acceptance across every tenant counter.',
          id: 'Pembayaran cashless menggunakan QRIS.',
        },
      },
      {
        title: 'Real-time Transaction Monitoring',
        description: {
          en: 'Monitor live tenant revenue, item velocity, and cashier performance directly.',
          id: 'Monitoring transaksi dan performa penjualan secara langsung.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Map Tenants & Menus', id: 'Atur Booth & Menu Tenant' },
        detail: {
          en: 'Set up tenant table layouts, Expo/FnB catalogs, and cashier terminals prior to event open.',
          id: 'Susun posisi booth/table layout, daftar menu tenant, serta terminal kasir sebelum acara buka.',
        },
      },
      {
        step: '02',
        title: { en: 'Fast Checkout Online or Offline', id: 'Transaksi Cepat Online / Offline' },
        detail: {
          en: 'Process QRIS, cashless wallet, and Scan Pass checkouts seamlessly even during signal drops.',
          id: 'Proses pembayaran QRIS maupun pass tanpa hambatan, tetap jalan meski internet venue terputus.',
        },
      },
      {
        step: '03',
        title: { en: 'Unified Central Control', id: 'Kontrol Terpusat & Monitoring' },
        detail: {
          en: 'Track live sales across all booths from Central Cashier and close daily settlements accurately.',
          id: 'Pantau performa penjualan seluruh tenant dari satu sistem terpusat secara real-time.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'jakarta-music-festival', label: 'Jakarta Music Festival' },
  },
  {
    slug: 'tixfly-handover',
    name: 'TixFly Handover',
    subtitle: 'Reservation Verification & Ticket Handover',
    heroImage: handoverHeroImg,
    heroAlt: 'Two smiling event guests verifying a transferred QR ticket reservation beside an event check-in kiosk',
    classification: {
      en: 'Dedicated Transfer & Claim Module',
      id: 'Modul Verifikasi & Serah Terima Tiket',
    },
    summary: {
      en: 'Secure attendee-to-attendee ticket handover and reservation claim verification — protecting buyer identity with masked previews, KTP/Passport KYC, terms consent, and timed payment confirmation.',
      id: 'Sistem verifikasi klaim reservasi dan serah terima (handover) tiket yang aman — dilengkapi pratinjau identitas tersamar, pengisian data KTP/Passport, persetujuan S&K, dan konfirmasi pembayaran berbatas waktu.',
    },
    featuresHeading: {
      en: 'Core Features',
      id: 'Fitur Inti',
    },
    coreValue: 'Verified Holder. Zero Ticket Scalping Fraud. Seamless Reservation Claim.',
    idealFor: ['Music & Concerts', 'Conference & Seminars', 'Brand Activation', 'Arena & Sports'],
    features: [
      {
        title: 'Booking & WhatsApp Lookup',
        description: {
          en: 'Attendees start handover or ticket claim securely by matching Booking Number and registered WhatsApp number.',
          id: 'Penerima atau pembeli memulai klaim dengan mencocokkan Nomor Booking dan nomor WhatsApp terdaftar.',
        },
      },
      {
        title: 'Masked Identity Preview',
        description: {
          en: 'Display partially masked original holder names and phone digits (e.g., F***N / ****1111) to confirm ownership safely.',
          id: 'Menampilkan nama dan nomor telepon pemilik reservasi secara tersamar (misal F***N) untuk validasi tanpa membocorkan data.',
        },
      },
      {
        title: 'Personal KYC & ID Capture',
        description: {
          en: 'Collect full name, active WhatsApp contact, email, and NIK/KTP/Passport number before issuing the final pass.',
          id: 'Melengkapi nama lengkap, WhatsApp aktif, email, dan Nomor KTP/ID/Passport penerima tiket sebelum e-ticket terbit.',
        },
      },
      {
        title: 'Consent & Policy Enforcement',
        description: {
          en: 'Mandatory non-refundable acknowledgments, organizer fee consent, and transfer confirmation window rules.',
          id: 'Persetujuan syarat non-refund, biaya ketentuan penyelenggara, dan batas waktu konfirmasi yang jelas sebelum lanjut.',
        },
      },
      {
        title: 'Timed Multi-Channel Payment',
        description: {
          en: 'Guided checkout with expiration timer across E-wallets (QRIS), Digital Banks (Jenius Pay), Debit/Credit Cards, and Virtual Accounts.',
          id: 'Checkout berbatas waktu dengan pilihan QRIS, Digital Bank, Kartu Kredit/Debit, serta Virtual Account berbagai bank.',
        },
      },
      {
        title: 'Instant Re-Issued QR Pass',
        description: {
          en: 'Invalidates old ticket tokens and issues a fresh attendee-bound QR pass synced straight into the unified customer database.',
          id: 'Menonaktifkan token tiket lama dan menerbitkan QR e-ticket baru yang langsung tercatat di Customer Database terpadu.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Input Reservation & Verify Masked Data', id: 'Cek Booking & Validasi Identitas' },
        detail: {
          en: 'Enter Booking Number + WhatsApp (+62) and verify masked reservation details and event date.',
          id: 'Masukkan No Booking & WhatsApp (+62) lalu cocokkan nama dan nomor tersamar beserta tanggal acara.',
        },
      },
      {
        step: '02',
        title: { en: 'Complete Personal Info & Policy Consent', id: 'Isi Data Diri & Setujui Ketentuan' },
        detail: {
          en: 'Enter updated personal identity (Full Name, Email, KTP/Passport) and accept organizer transfer terms.',
          id: 'Lengkapi data penerima tiket (Nama, Email, KTP/Passport) dan centang persetujuan ketentuan event.',
        },
      },
      {
        step: '03',
        title: { en: 'Complete Payment & Claim E-Ticket', id: 'Pilih Pembayaran & Terima Tiket' },
        detail: {
          en: 'Confirm handover order details before the countdown expires using QRIS, VA, or card to unlock the active ticket.',
          id: 'Selesaikan konfirmasi pembayaran sebelum batas waktu menggunakan QRIS atau Virtual Account untuk melihat tiket.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'creative-conference-2027', label: 'Creative Conference 2027' },
  },
  {
    slug: 'tixfly-photo-tagging',
    name: 'TixFly Photo Tagging',
    subtitle: 'AI Face & BIB Photo Discovery & Instant Download',
    heroImage: photoTaggingHeroImg,
    heroAlt: 'Marathon runner smiling while viewing AI-matched race finish photos on smartphone while official photographer shoots nearby',
    classification: {
      en: 'AI Event Photography Module',
      id: 'Modul Foto Event AI (Wajah & BIB)',
    },
    summary: {
      en: 'Automated event photo indexing using facial recognition and BIB number OCR — letting runners and festival guests find their moments in seconds and download high-resolution HD photos directly.',
      id: 'Sistem pengindeksan foto event otomatis berbasis pengenalan wajah (face match) dan OCR nomor BIB — memudahkan peserta menemukan fotonya dalam hitungan detik dan langsung mengunduh file HD.',
    },
    featuresHeading: {
      en: 'Core Features',
      id: 'Fitur Inti',
    },
    coreValue: 'Selfie or BIB Scan. Instant Personal Gallery. Direct HD Download.',
    idealFor: ['Arena & Sports', 'Music & Concerts', 'Brand Activation', 'Tours & Experiences'],
    features: [
      {
        title: 'AI Face & Selfie Match',
        description: {
          en: 'Attendees snap or upload a quick selfie to pull every matching event moment accurately, even in dense festival crowds.',
          id: 'Peserta cukup selfie untuk menemukan seluruh fotonya secara instan, bahkan di tengah keramaian panggung konser.',
        },
      },
      {
        title: 'Automatic BIB OCR Indexing',
        description: {
          en: 'Automatically reads runner BIB numbers across thousands of race photographs as soon as photographers upload them.',
          id: 'Membaca dan menandai nomor BIB pelari secara otomatis dari ribuan foto segera setelah fotografer mengunggah hasil jepretan.',
        },
      },
      {
        title: 'Direct Full-Resolution Download',
        description: {
          en: 'Give participants seamless one-click access to download crisp, unwatermarked full-resolution HD photos from their personal album.',
          id: 'Berikan akses satu klik bagi peserta untuk mengunduh foto HD beresolusi penuh tanpa hambatan dari galeri pribadinya.',
        },
      },
      {
        title: 'Photographer Upload Portal',
        description: {
          en: 'Dedicated multi-photographer batch ingestion portal with automatic timestamp sorting and zone tagging.',
          id: 'Portal unggah batch khusus tim fotografer dengan penyortiran waktu dan zona kamera secara otomatis.',
        },
      },
      {
        title: 'Ticket & WhatsApp Delivery',
        description: {
          en: 'Link photo galleries directly to participant ticket IDs and send instant personal album links via WhatsApp or email.',
          id: 'Hubungkan galeri foto langsung ke ID tiket peserta dan kirim tautan album personal otomatis lewat WhatsApp atau email.',
        },
      },
      {
        title: 'Unified Photo & Habit Telemetry',
        description: {
          en: 'Sync photo downloads and social sharing engagement back into the TixFly Customer Database for post-event insights.',
          id: 'Sinkronkan riwayat unduhan dan keterlibatan galeri peserta ke dalam Customer Database terpadu untuk insight pasca-event.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Upload & Auto-Index Photos', id: 'Unggah & Indeks Foto Otomatis' },
        detail: {
          en: 'Event photographers batch-upload shots; AI tags faces and runner BIB numbers automatically within seconds.',
          id: 'Fotografer mengunggah batch foto ke portal; mesin AI menandai wajah dan nomor BIB peserta secara otomatis.',
        },
      },
      {
        step: '02',
        title: { en: 'Search via Selfie or BIB', id: 'Cari Lewat Selfie atau Nomor BIB' },
        detail: {
          en: 'Participants open your branded gallery, enter their BIB or scan a quick selfie, and browse every matched shot.',
          id: 'Peserta membuka galeri event, memasukkan nomor BIB atau selfie, dan langsung melihat seluruh foto yang cocok.',
        },
      },
      {
        step: '03',
        title: { en: 'Instant HD Photo Download', id: 'Langsung Unduh Foto HD' },
        detail: {
          en: 'Attendees select single frames or download their entire personal event gallery in full HD straight to their device.',
          id: 'Peserta memilih foto satu per satu atau mengunduh seluruh album momennya dalam resolusi HD langsung ke perangkat.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'jakarta-running-festival', label: 'Jakarta Running Festival' },
  },
  {
    slug: 'tixfly-anti-forgery-id',
    name: 'TixFly Anti Forgery ID',
    subtitle: 'E-KTP Authenticity Detection & Fraud-Free Ticket Exchange',
    heroImage: antiForgeryHeroImg,
    heroAlt: 'Event security and ticket exchange verification counter ensuring authentic attendee identification',
    classification: {
      en: 'Identity Security & Anti-Fraud Module',
      id: 'Modul Keamanan Identitas & Anti-Fraud',
    },
    summary: {
      en: 'Physical identity authenticity detected in an instant. Verify genuine vs. forged E-KTP cards through physical security features and official card specifications — guaranteeing safe, fraudster-free ticket exchanges and gate entry.',
      id: 'Keaslian fisik dari identitas, terdeteksi seketika. Deteksi keaslian E-KTP asli atau palsu lewat fitur keamanan fisik dan spesifikasi kartu secara cepat dan akurat — menjamin penukaran tiket dan akses event bebas fraudster.',
    },
    featuresHeading: {
      en: 'Core Security Capabilities',
      id: 'Kapabilitas Keamanan Inti',
    },
    coreValue: 'Real E-KTP Verified Instantly. Fake IDs & Ticket Fraudsters Stopped at the Counter.',
    idealFor: ['Music & Concerts', 'Arena & Sports', 'Conference & Seminars', 'Brand Activation'],
    features: [
      {
        title: 'Physical Security Feature Inspection',
        description: {
          en: 'Detects authentic E-KTP physical security markers including microtext patterns, Garuda emblem sheen, and polycarbonate layering in real time.',
          id: 'Mendeteksi fitur keamanan fisik E-KTP asli termasuk pola mikroteks, kilau lambang Garuda, dan lapisan polikarbonat secara real-time.',
        },
      },
      {
        title: 'Card Specification Verification',
        description: {
          en: 'Validates official E-KTP dimensions, typography kerning, layout proportions, and 16-digit NIK regional & birth-date structure automatically.',
          id: 'Memvalidasi dimensi resmi kartu, presisi tipografi, proporsi tata letak, serta struktur 16 digit NIK wilayah & tanggal lahir secara otomatis.',
        },
      },
      {
        title: 'Anti-Spoofing & Edit Detection',
        description: {
          en: 'Instantly flags photocopies, laminated printouts, Photoshop-edited KTP images, and smartphone screen-replay attempts used by scalpers.',
          id: 'Langsung mendeteksi fotokopi, hasil cetak laminasi, KTP hasil editan digital, maupun foto layar HP yang sering dipakai calo atau fraudster.',
        },
      },
      {
        title: 'Biometric Face-to-ID Match',
        description: {
          en: 'Matches the attendee’s live face directly against the verified E-KTP portrait so only the rightful ticket owner can redeem the wristband.',
          id: 'Mencocokkan wajah pengunjung secara langsung dengan foto pada E-KTP asli agar hanya pemilik sah tiket yang bisa menukar gelang.',
        },
      },
      {
        title: 'Safe Ticket & Wristband Exchange Lock',
        description: {
          en: 'Binds verified E-KTP status directly to the QR ticket redemption counter — automatically approving genuine holders and blocking duplicate or forged claims.',
          id: 'Mengunci status E-KTP terverifikasi langsung ke loket penukaran tiket & gelang — menyetujui pemilik asli dan memblokir klaim ganda atau palsu.',
        },
      },
      {
        title: 'Real-Time Fraud Alert & Audit Log',
        description: {
          en: 'Records every verification outcome, blocked forgery attempt, and counter operator timestamp inside a tamper-proof event security log.',
          id: 'Mencatat setiap hasil verifikasi, percobaan pemalsuan yang diblokir, dan waktu scan petugas dalam log keamanan event yang akurat.',
        },
      },
    ],
    workflow: [
      {
        step: '01',
        title: { en: 'Scan Physical E-KTP & Ticket QR', id: 'Scan E-KTP Fisik & QR Tiket' },
        detail: {
          en: 'At the ticket exchange booth, staff scan the attendee’s QR e-ticket and physical E-KTP using any camera-equipped counter device.',
          id: 'Di loket penukaran tiket, petugas memindai QR e-ticket beserta kartu E-KTP fisik pengunjung lewat perangkat kamera loket.',
        },
      },
      {
        step: '02',
        title: { en: 'Instant Physical & Spec Authenticity Check', id: 'Deteksi Keaslian Fisik & Spesifikasi Kartu' },
        detail: {
          en: 'Anti Forgery ID inspects physical security features, card specifications, anti-spoofing signals, and face match within milliseconds.',
          id: 'Sistem Anti Forgery ID memeriksa fitur keamanan fisik, spesifikasi kartu, anti-spoofing, dan kecocokan wajah dalam hitungan milidetik.',
        },
      },
      {
        step: '03',
        title: { en: 'Approve Genuine Holder or Block Fraudster', id: 'Setujui Pemilik Asli atau Blokir Fraudster' },
        detail: {
          en: 'Verified attendees receive their wristband immediately, while forged or mismatched IDs trigger an instant counter lock alert.',
          id: 'Pengunjung terverifikasi langsung menerima gelang masuk, sementara KTP palsu atau tidak cocok otomatis diblokir di loket.',
        },
      },
    ],
    relatedCaseStudy: { slug: 'jakarta-music-festival', label: 'Jakarta Music Festival' },
  },
];

export function getProductBySlug(slug?: string): ProductItem | undefined {
  if (!slug) return undefined;
  return TIXFLY_PRODUCTS.find((p) => p.slug === slug);
}
