import {
  LandingContent,
  LandingLocale,
  LandingUseCaseSlug,
  parseLandingContent,
} from './landing-content.schema';

const EN_CONTENT = parseLandingContent({
  locale: 'en',
  nav: {
    brandLabel: 'POSISU, back to top',
    links: [
      {
        id: 'how-it-works',
        label: 'How it works',
        href: '#how-it-works',
        target: 'anchor',
      },
      {
        id: 'features',
        label: 'Features',
        href: '#highlights',
        target: 'anchor',
      },
      { id: 'faq', label: 'FAQ', href: '#faq', target: 'anchor' },
    ],
    cta: {
      label: 'Launch Console',
      href: '/about',
      target: 'route',
    },
  },
  hero: {
    wordmarkPrefix: 'P',
    wordmarkSuffix: 'SISU',
    accessibleTitle: 'POSISU',
    taglineLead: 'Retail ops.',
    taglineTail: 'Together.',
    subtitle:
      'Run counters, orders, and workspace-scoped reports from one operations console.',
    cta: {
      label: 'Explore workflows',
      sublabel: 'Touch & desktop ready',
      href: '#how-it-works',
      target: 'anchor',
    },
    platformNote: 'Built for Big Picture touchscreens and high-density desks.',
    stageAriaLabel:
      'A cashier builds a pending order while a workspace owner reviews order and shift reports.',
    personas: [
      {
        initial: 'B',
        name: 'Ben',
        contextLabel: 'cashier · front counter',
        accentHex: '#38BDF8',
        statusNote: 'Ben adds products to a pending order.',
      },
      {
        initial: 'J',
        name: 'Jane',
        contextLabel: 'owner · reports',
        accentHex: '#55EFC4',
        statusNote: 'Jane reviews the workspace order summary.',
      },
    ],
    caption:
      'Orders and reports stay within the active workspace and each user’s access.',
  },
  statement: {
    lead: 'Turn any counter into a',
    highlightPhrase: 'live terminal',
    tail: '. Queue orders. Track reports. Lock safely. Switch modes.',
    secondaryLine: 'No clunky spreadsheets. No clutter. Just speed.',
  },
  howItWorks: {
    title: 'How it works',
    steps: [
      {
        stepNumber: 1,
        title: 'Pick your workspace',
        description:
          'Sign in with a fast 6-digit PIN and land in your store’s scoped operations shell.',
        sceneKey: 'install',
        buddyChat: 'instant pin!',
        buddyEmoji: '⚡',
      },
      {
        stepNumber: 2,
        title: 'Create and complete orders',
        description:
          'Create orders, assign cashiers, and pay or cancel within your role. Switch between grid and compact table views.',
        sceneKey: 'orders',
        buddyChat: 'clean queue!',
        buddyEmoji: '🧾',
      },
      {
        stepNumber: 3,
        title: 'Review shift reports',
        description:
          'Review paid revenue, canceled orders, and cashier results for an available date range.',
        sceneKey: 'reports',
        buddyChat: 'report ready!',
        buddyEmoji: '📊',
      },
    ],
  },
  highlights: [
    {
      key: 'solo',
      eyebrow: 'Use it at the counter',
      accentHex: '#38BDF8',
      headline: 'Queue it. Pay it. Lock it fast.',
      description:
        'Big Picture touch targets, order search, category chips, and permitted status actions help cashiers work through a busy counter.',
      pills: [
        {
          id: 'order-queue',
          label: 'Order queue',
          previewTitle: 'Pending → Paid in one tap',
          previewCaption: 'Filter the order list by date, cashier, or status.',
        },
        {
          id: 'new-order',
          label: 'New order',
          previewTitle: 'Draft with an assigned cashier',
          previewCaption: 'Review a draft before leaving the order form.',
        },
        {
          id: 'catalog',
          label: 'Catalog',
          previewTitle: 'Grid or compact table',
          previewCaption:
            'Browse categories and product variants at full speed.',
        },
        {
          id: 'gallery',
          label: 'Image gallery',
          previewTitle: 'Cropped product presets',
          previewCaption: 'Upload, crop, and reuse crisp visual assets.',
        },
        {
          id: 'density',
          label: 'Loose / Compact',
          previewTitle: 'Steam Big Picture ergonomics',
          previewCaption:
            'Switch between spacious touch mode and dense desk mode.',
        },
        {
          id: 'glass-view',
          label: 'Glass View',
          previewTitle: 'Aurora translucent top bar',
          previewCaption:
            'Token-driven glass shell with solid-surface fallback.',
        },
        {
          id: 'pin-lock',
          label: 'PIN Lock',
          previewTitle: 'Same-user PIN re-entry',
          previewCaption:
            'Lock between handoffs without losing workspace context.',
        },
      ],
    },
    {
      key: 'friends',
      eyebrow: 'Run with your team',
      accentHex: '#55EFC4',
      headline: 'See your floor. Guide your team. Trust every role.',
      description:
        'Role-aware permissions, cashier-scoped Today views, and workspace reports help owners review store operations.',
      pills: [
        {
          id: 'roles',
          label: 'Custom roles',
          previewTitle: 'Workspace-scoped grants',
          previewCaption:
            'Fine-grained resource and action policies per store.',
        },
        {
          id: 'cashiers',
          label: 'Cashier scope',
          previewTitle: 'Focused Today queues',
          previewCaption:
            'Cashiers stay focused on assigned orders and daily totals.',
        },
        {
          id: 'reports',
          label: 'Shift reports',
          previewTitle: 'Paid & canceled clarity',
          previewCaption:
            'Separate revenue and cancellation totals at a glance.',
        },
        {
          id: 'dashboard',
          label: 'Comparisons',
          previewTitle: 'Per-cashier shift metrics',
          previewCaption:
            'Compare ticket averages and throughput across staff.',
        },
        {
          id: 'audit',
          label: 'Access audit',
          previewTitle: 'Every grant change logged',
          previewCaption: 'Track role edits and activation lifecycle events.',
        },
        {
          id: 'onboarding',
          label: 'Activation codes',
          previewTitle: '24-hour single-use codes',
          previewCaption: 'Invite staff to activate an account and set a PIN.',
        },
      ],
    },
    {
      key: 'everyone',
      eyebrow: 'Scale across stores',
      accentHex: '#60A5FA',
      headline: 'Built for every storefront, accent, and language.',
      description:
        'Switch active workspaces as global ADMIN, customize runtime accent seeds, and publish bilingual translation catalogs.',
      pills: [
        {
          id: 'workspaces',
          label: 'Multi-workspace',
          previewTitle: 'Strict store isolation',
          previewCaption:
            'Orders, products, and reports stay scoped per store.',
        },
        {
          id: 'accents',
          label: 'Cyber accents',
          previewTitle: 'Kaya, Sange, Yasha, Radiance, Dagon',
          previewCaption: 'Live CSS seed theming with zero rebuilds.',
        },
        {
          id: 'translations',
          label: 'Live catalogs',
          previewTitle: 'English & Indonesian overrides',
          previewCaption:
            'Draft, publish, and roll back store UI copy anytime.',
        },
      ],
    },
  ],
  useCases: {
    eyebrow: 'Possibilities',
    title: 'What can you run with Posisu?',
    items: [
      {
        slug: 'fast-counter',
        title: 'Run rush-hour counters',
        description:
          'Large Big Picture hit targets and keyboard focus rings let cashiers clear queues rapidly on touchscreens or monitors.',
        readMoreLabel: 'Explore counter flow',
        href: '/use-cases/fast-counter',
        accentHex: '#38BDF8',
      },
      {
        slug: 'multi-store',
        title: 'Select a workspace',
        description:
          'Global administrators select isolated workspaces; the console refreshes store-scoped data and evaluates access for the selected workspace.',
        readMoreLabel: 'Explore workspaces',
        href: '/use-cases/multi-store',
        accentHex: '#55EFC4',
      },
      {
        slug: 'shift-reports',
        title: 'Audit daily shifts clearly',
        description:
          'Inspect paid revenue, average ticket size, and canceled order totals across Today, Week, Month, or 12-month windows.',
        readMoreLabel: 'Explore reporting',
        href: '/use-cases/shift-reports',
        accentHex: '#60A5FA',
      },
      {
        slug: 'custom-access',
        title: 'Tailor staff permissions',
        description:
          'Start from locked ADMIN, OWNER, and CASHIER defaults or compose custom workspace roles with allow-only grants.',
        readMoreLabel: 'Explore access control',
        href: '/use-cases/custom-access',
        accentHex: '#A78BFA',
      },
      {
        slug: 'visual-catalogs',
        title: 'Curate visual menus',
        description:
          'Crop product imagery in-app, assign semantic category icons and colors, and toggle grid or compact inventory tables.',
        readMoreLabel: 'Explore catalog tools',
        href: '/use-cases/visual-catalogs',
        accentHex: '#F9A8D4',
      },
      {
        slug: 'bilingual-ops',
        title: 'Adapt language & currency',
        description:
          'Switch English and Indonesian interfaces alongside IDR or USD formatting, plus workspace-level catalog overrides.',
        readMoreLabel: 'Explore localization',
        href: '/use-cases/bilingual-ops',
        accentHex: '#5EEAD4',
      },
      {
        slug: 'cyber-ergonomics',
        title: 'Tune density & theme live',
        description:
          'Move between Loose and Compact density, Dark and Light surfaces, Glass View aurora, and Lenis smooth scrolling.',
        readMoreLabel: 'Explore UI ergonomics',
        href: '/use-cases/cyber-ergonomics',
        accentHex: '#FF5A1F',
      },
    ],
  },
  journal: {
    eyebrow: 'Journal',
    title: 'Better tools for live floors',
    readAllLabel: 'Read the journal',
    readAllHref: '/journal',
    posts: [
      {
        slug: 'big-picture-checkout-ergonomics',
        category: 'Design',
        author: 'Posisu Editorial',
        readTime: '5 min read',
        title: 'Why Checkout Terminals Deserve Console-Grade Ergonomics',
        publishedAt: '26 November 2026',
        publishedIso: '2026-11-26',
        cardColorHex: '#38BDF8',
        href: '/journal/big-picture-checkout-ergonomics',
      },
      {
        slug: 'workspace-isolation-without-friction',
        category: 'Architecture',
        author: 'Posisu Editorial',
        readTime: '6 min read',
        title: 'Workspace Isolation Without Slowing Down the Front Desk',
        publishedAt: '26 November 2026',
        publishedIso: '2026-11-26',
        cardColorHex: '#5EEAD4',
        href: '/journal/workspace-isolation-without-friction',
      },
      {
        slug: 'designing-with-semantic-tokens',
        category: 'Engineering',
        author: 'Posisu Editorial',
        readTime: '4 min read',
        title: 'Live Re-Skinning With Semantic CSS Seed Tokens',
        publishedAt: '26 November 2026',
        publishedIso: '2026-11-26',
        cardColorHex: '#A78BFA',
        href: '/journal/designing-with-semantic-tokens',
      },
    ],
  },
  faq: {
    title: 'Questions?',
    items: [
      {
        id: 'what-is-posisu',
        question: 'What is Project Posisu?',
        answer:
          'Project Posisu is an Angular POS and retail-operations console pairing a Steam Big Picture cyberpunk aesthetic with fast order queues, role-aware reporting, and multi-workspace isolation.',
        defaultOpen: true,
      },
      {
        id: 'touch-and-desktop',
        question: 'Does it work on both touchscreens and desktops?',
        answer:
          'Yes. Switch between Loose (Big Picture) density for 10-foot touchscreens and Compact density for high-density desktop workstations.',
        linkLabel: 'View ergonomics support guide',
        linkHref: '/support',
      },
      {
        id: 'languages-and-currency',
        question: 'Which languages and currencies are supported?',
        answer:
          'English and Indonesian are built in with independent IDR and USD currency formatting, plus workspace-level translation overrides for administrators.',
      },
      {
        id: 'workspace-access',
        question: 'How are roles and store boundaries enforced?',
        answer:
          'Every workspace isolates its orders, products, categories, reports, and grants. Built-in ADMIN, OWNER, and CASHIER roles can be extended with custom allow-only grants.',
        linkLabel: 'Read role & security support',
        linkHref: '/support',
      },
      {
        id: 'activate-account',
        question: 'How do I activate a new account?',
        answer:
          'An ADMIN or OWNER provisions the account and provides a single-use activation code. Enter it on the sign-in screen and choose a six-digit PIN; codes expire after 24 hours.',
        linkLabel: 'View the account setup guide',
        linkHref: '/support',
      },
      {
        id: 'cashier-orders',
        question: 'What can a cashier do with orders?',
        answer:
          'Cashiers can review their assigned orders and use the status actions allowed by their workspace grants. Owners and authorized staff can review broader workspace data.',
        linkLabel: 'Read support and access details',
        linkHref: '/support',
      },
      {
        id: 'workspace-switching',
        question: 'Who can switch between workspaces?',
        answer:
          'A global ADMIN can select a workspace from the Workspaces page. Workspace orders, products, reports, roles, and catalogs remain scoped to the selected store.',
        linkLabel: 'Explore multi-workspace use',
        linkHref: '/use-cases/multi-store',
      },
      {
        id: 'demo-storage',
        question: 'Where does the current demo store its data?',
        answer:
          'The current console uses mock data. Most mock database state is in memory by default; optional settings and browser features can use localStorage. Production provider behavior is not described by this demo.',
        linkLabel: 'Read privacy details',
        linkHref: '/privacy',
      },
    ],
  },
  finalCta: {
    title: 'All eyes on the floor.',
    subtitle:
      'Bring speed, clarity, and cyber-terminal ergonomics to every counter.',
    primaryCta: {
      label: 'Explore Posisu',
      sublabel: 'Built with Angular 22 & Tailwind v4',
      href: '/about',
      target: 'route',
    },
    secondaryCta: {
      label: 'Read Documentation',
      href: '/support',
      target: 'route',
    },
  },
  footer: {
    copyright: '© 2026 POSISU',
    links: [
      {
        id: 'use-cases',
        label: 'Use cases',
        href: '/use-cases',
        target: 'route',
      },
      { id: 'journal', label: 'Journal', href: '/journal', target: 'route' },
      { id: 'about', label: 'About', href: '/about', target: 'route' },
      { id: 'support', label: 'Support', href: '/support', target: 'route' },
      { id: 'privacy', label: 'Privacy', href: '/privacy', target: 'route' },
    ],
    locales: [
      { code: 'en', label: 'English' },
      { code: 'id', label: 'Bahasa Indonesia' },
    ],
  },
});

const ID_HIGHLIGHT_PREVIEWS: Record<
  string,
  { previewTitle: string; previewCaption: string }
> = {
  'order-queue': {
    previewTitle: 'Satu ketuk: Menunggu → Dibayar',
    previewCaption: 'Saring berdasarkan hari ini, kasir, atau status.',
  },
  'new-order': {
    previewTitle: 'Buat pesanan baru dengan mudah',
    previewCaption:
      'Draft terlindungi dari navigasi keluar dan batas waktu kunci.',
  },
  catalog: {
    previewTitle: 'Kisi atau tabel ringkas',
    previewCaption: 'Jelajahi kategori dan varian produk dengan cepat.',
  },
  gallery: {
    previewTitle: 'Preset gambar produk',
    previewCaption: 'Unggah, potong, dan gunakan kembali gambar.',
  },
  density: {
    previewTitle: 'Ergonomi Steam Big Picture',
    previewCaption: 'Pilih mode sentuh yang lega atau meja kerja yang padat.',
  },
  'glass-view': {
    previewTitle: 'Bilah atas aurora transparan',
    previewCaption: 'Tampilan kaca dengan fallback permukaan solid.',
  },
  'pin-lock': {
    previewTitle: 'Masuk kembali dengan PIN',
    previewCaption: 'Kunci saat pergantian staf tanpa kehilangan konteks.',
  },
  roles: {
    previewTitle: 'Izin khusus per workspace',
    previewCaption: 'Atur tindakan yang diizinkan untuk tiap toko.',
  },
  cashiers: {
    previewTitle: 'Antrean fokus hari ini',
    previewCaption: 'Kasir melihat pesanan dan total harian mereka.',
  },
  reports: {
    previewTitle: 'Rincian dibayar & dibatalkan',
    previewCaption: 'Pisahkan omzet dan total pembatalan dengan jelas.',
  },
  dashboard: {
    previewTitle: 'Metrik per kasir',
    previewCaption: 'Bandingkan rata-rata transaksi dan jumlah pesanan.',
  },
  audit: {
    previewTitle: 'Perubahan izin tercatat',
    previewCaption: 'Tinjau perubahan peran dan aktivitas akun.',
  },
  onboarding: {
    previewTitle: 'Undangan sekali pakai',
    previewCaption: 'Aktifkan anggota staf baru dengan aman.',
  },
  workspaces: {
    previewTitle: 'Isolasi toko yang jelas',
    previewCaption: 'Pesanan, produk, dan laporan terpisah per toko.',
  },
  accents: {
    previewTitle: 'Aksen siber semantik',
    previewCaption: 'Sesuaikan warna tema tanpa membangun ulang.',
  },
  translations: {
    previewTitle: 'Bahasa Inggris & Indonesia',
    previewCaption: 'Kelola teks antarmuka sesuai kebutuhan toko.',
  },
};

const ID_CONTENT = parseLandingContent({
  ...EN_CONTENT,
  locale: 'id',
  nav: {
    brandLabel: 'POSISU, kembali ke atas',
    links: [
      {
        id: 'how-it-works',
        label: 'Cara kerja',
        href: '#how-it-works',
        target: 'anchor',
      },
      { id: 'features', label: 'Fitur', href: '#highlights', target: 'anchor' },
      { id: 'faq', label: 'FAQ', href: '#faq', target: 'anchor' },
    ],
    cta: {
      label: 'Buka Konsol',
      href: '/about',
      target: 'route',
    },
  },
  hero: {
    ...EN_CONTENT.hero,
    taglineLead: 'Operasional toko.',
    taglineTail: 'Bersama.',
    subtitle:
      'Kelola pesanan, katalog, dan laporan berbasis workspace dalam satu konsol operasional.',
    cta: {
      label: 'Lihat Workspace',
      sublabel: 'Siap layar sentuh & desktop — tanpa ribet',
      href: '#how-it-works',
      target: 'anchor',
    },
    platformNote:
      'Dirancang untuk layar sentuh Big Picture dan meja kerja padat.',
    stageAriaLabel:
      'Kasir menyusun pesanan tertunda sementara pemilik meninjau pesanan dan laporan giliran kerja.',
    personas: [
      {
        ...EN_CONTENT.hero.personas[0],
        name: 'Bima',
        contextLabel: 'kasir · meja depan',
        statusNote: 'Bima menambahkan produk ke pesanan tertunda.',
      },
      {
        ...EN_CONTENT.hero.personas[1],
        name: 'Jani',
        contextLabel: 'pemilik · laporan',
        statusNote: 'Jani meninjau ringkasan pesanan workspace.',
      },
    ],
    caption:
      'Pesanan dan laporan dibatasi oleh workspace aktif serta akses setiap pengguna.',
  },
  statement: {
    lead: 'Ubah setiap meja kasir menjadi',
    highlightPhrase: 'terminal langsung',
    tail: '. Antrekan pesanan. Pantau laporan. Kunci dengan aman. Ganti mode.',
    secondaryLine: 'Tanpa spreadsheet rumit. Tanpa sesak. Semua jadi cepat.',
  },
  howItWorks: {
    ...EN_CONTENT.howItWorks,
    title: 'Cara kerja',
    steps: [
      {
        ...EN_CONTENT.howItWorks.steps[0],
        title: 'Pilih workspace',
        description:
          'Masuk dengan PIN enam digit dan buka ruang operasional toko yang sesuai.',
        buddyChat: 'PIN cepat!',
        buddyEmoji: '⚡',
      },
      {
        ...EN_CONTENT.howItWorks.steps[1],
        title: 'Buat dan selesaikan pesanan',
        description:
          'Buat pesanan, tetapkan kasir, lalu bayar atau batalkan sesuai izin. Pilih tampilan kisi atau tabel ringkas.',
        buddyChat: 'antrean rapi!',
        buddyEmoji: '🧾',
      },
      {
        ...EN_CONTENT.howItWorks.steps[2],
        title: 'Tinjau laporan giliran',
        description:
          'Lihat omzet terbayar, pesanan dibatalkan, dan hasil kasir dalam rentang tanggal yang tersedia.',
        buddyChat: 'laporan siap!',
        buddyEmoji: '📊',
      },
    ],
  },
  highlights: EN_CONTENT.highlights.map((slide, index) => {
    const copy = [
      {
        eyebrow: 'Gunakan di meja kasir',
        headline: 'Antrekan. Bayar. Kunci dengan cepat.',
        description:
          'Target sentuh, pencarian pesanan, filter kategori, dan tindakan status yang diizinkan membantu kasir mengelola antrean.',
        labels: [
          'Antrean pesanan',
          'Pesanan baru',
          'Katalog',
          'Galeri gambar',
          'Longgar / Ringkas',
          'Tampilan kaca',
          'Kunci PIN',
        ],
      },
      {
        eyebrow: 'Bekerja bersama tim',
        headline: 'Pantau toko. Bimbing tim. Percayai peran.',
        description:
          'Izin berbasis peran, antrean kasir, dan laporan workspace membantu pemilik meninjau operasional toko.',
        labels: [
          'Peran khusus',
          'Cakupan kasir',
          'Laporan giliran',
          'Perbandingan',
          'Audit akses',
          'Kode aktivasi',
        ],
      },
      {
        eyebrow: 'Kelola banyak toko',
        headline: 'Untuk setiap toko, aksen, dan bahasa.',
        description:
          'Pindah workspace, sesuaikan aksen, dan kelola katalog terjemahan dwibahasa.',
        labels: ['Banyak workspace', 'Aksen siber', 'Katalog terjemahan'],
      },
    ][index];
    return {
      ...slide,
      eyebrow: copy.eyebrow,
      headline: copy.headline,
      description: copy.description,
      pills: slide.pills.map((pill, pillIndex) => ({
        ...pill,
        label: copy.labels[pillIndex] ?? pill.label,
        ...(ID_HIGHLIGHT_PREVIEWS[pill.id] ?? {}),
      })),
    };
  }),
  useCases: {
    ...EN_CONTENT.useCases,
    eyebrow: 'Kemungkinan',
    title: 'Apa yang bisa dijalankan dengan Posisu?',
    items: [
      [
        'Jalankan kasir saat ramai',
        'Target sentuh besar dan fokus keyboard membantu kasir menyelesaikan antrean dengan cepat.',
        'Jelajahi alur kasir',
      ],
      [
        'Pilih workspace toko',
        'ADMIN global dapat memilih workspace terpisah dan membuka data sesuai lingkup serta izin toko.',
        'Jelajahi workspace',
      ],
      [
        'Tinjau giliran kerja',
        'Lihat omzet, rata-rata transaksi, dan pesanan yang dibatalkan dalam rentang tanggal pilihan.',
        'Jelajahi laporan',
      ],
      [
        'Atur izin tim',
        'Gunakan peran bawaan atau susun izin workspace khusus untuk kebutuhan staf.',
        'Jelajahi akses',
      ],
      [
        'Susun katalog visual',
        'Gunakan gambar produk, ikon kategori, dan pilihan kisi atau tabel ringkas.',
        'Jelajahi katalog',
      ],
      [
        'Sesuaikan bahasa & mata uang',
        'Pilih bahasa Inggris atau Indonesia dan format IDR atau USD.',
        'Jelajahi bahasa',
      ],
      [
        'Atur tema dan kepadatan',
        'Pilih mode Longgar atau Ringkas, tampilan gelap atau terang, dan aksen pilihan.',
        'Jelajahi ergonomi',
      ],
    ].map(([title, description, readMoreLabel], index) => ({
      ...EN_CONTENT.useCases.items[index],
      title,
      description,
      readMoreLabel,
    })),
  },
  journal: {
    ...EN_CONTENT.journal,
    eyebrow: 'Jurnal',
    title: 'Catatan untuk operasional toko yang lebih baik',
    readAllLabel: 'Baca jurnal',
    posts: EN_CONTENT.journal.posts.map((post, index) => ({
      ...post,
      category: ['Desain', 'Arsitektur', 'Teknik'][index],
      author: 'Editorial Posisu',
      readTime: ['5 menit baca', '6 menit baca', '4 menit baca'][index],
      title: [
        'Mengapa Terminal Kasir Perlu Ergonomi Kelas Konsol',
        'Isolasi Workspace Tanpa Memperlambat Meja Kasir',
        'Perubahan Tema Langsung dengan Token Semantik',
      ][index],
      publishedAt: '26 November 2026',
    })),
  },
  faq: {
    title: 'Ada pertanyaan?',
    items: [
      {
        id: 'what-is-posisu',
        question: 'Apa itu Project Posisu?',
        answer:
          'Project Posisu adalah konsol POS dan operasional ritel dengan antrean pesanan cepat, laporan berbasis peran, dan isolasi banyak workspace.',
        defaultOpen: true,
      },
      {
        id: 'touch-and-desktop',
        question: 'Apakah bisa digunakan di layar sentuh dan desktop?',
        answer:
          'Bisa. Gunakan kepadatan Longgar untuk layar sentuh dan mode Ringkas untuk meja kerja.',
        linkLabel: 'Buka panduan ergonomi',
        linkHref: '/support',
      },
      {
        id: 'languages-and-currency',
        question: 'Bahasa dan mata uang apa yang tersedia?',
        answer:
          'Bahasa Inggris dan Indonesia tersedia bersama format mata uang IDR dan USD.',
      },
      {
        id: 'workspace-access',
        question: 'Bagaimana peran dan batas toko dijaga?',
        answer:
          'Pesanan, produk, kategori, dan laporan dipisahkan menurut workspace. Izin menentukan tindakan yang dapat dilakukan setiap peran.',
        linkLabel: 'Baca panduan akses',
        linkHref: '/support',
      },
      {
        id: 'activate-account',
        question: 'Bagaimana cara mengaktifkan akun baru?',
        answer:
          'ADMIN atau OWNER membuat akun dan memberikan kode aktivasi sekali pakai. Masukkan kode di layar masuk lalu buat PIN enam digit; kode berlaku selama 24 jam.',
        linkLabel: 'Buka panduan penyiapan akun',
        linkHref: '/support',
      },
      {
        id: 'cashier-orders',
        question: 'Apa yang dapat dilakukan kasir pada pesanan?',
        answer:
          'Kasir dapat meninjau pesanan yang ditetapkan kepadanya dan memakai tindakan status yang diizinkan oleh izin workspace. Pemilik dan staf yang berwenang dapat meninjau data toko yang lebih luas.',
        linkLabel: 'Baca panduan akses dan bantuan',
        linkHref: '/support',
      },
      {
        id: 'workspace-switching',
        question: 'Siapa yang dapat berpindah workspace?',
        answer:
          'ADMIN global dapat memilih workspace dari halaman Workspaces. Pesanan, produk, laporan, peran, dan katalog tetap dibatasi pada toko yang dipilih.',
        linkLabel: 'Jelajahi banyak workspace',
        linkHref: '/use-cases/multi-store',
      },
      {
        id: 'demo-storage',
        question: 'Di mana demo saat ini menyimpan data?',
        answer:
          'Konsol saat ini menggunakan data mock. Sebagian besar database mock berada di memori secara default; beberapa pengaturan dan fitur browser dapat memakai localStorage. Perilaku penyedia produksi tidak dijelaskan oleh demo ini.',
        linkLabel: 'Baca informasi privasi',
        linkHref: '/privacy',
      },
    ],
  },
  finalCta: {
    ...EN_CONTENT.finalCta,
    title: 'Semua terpantau.',
    subtitle:
      'Hadirkan kecepatan, kejelasan, dan ergonomi terminal di setiap meja kasir.',
    primaryCta: {
      label: 'Jelajahi Posisu',
      sublabel: 'Dibangun dengan Angular 22 & Tailwind v4',
      href: '/about',
      target: 'route',
    },
    secondaryCta: {
      label: 'Baca Panduan',
      href: '/support',
      target: 'route',
    },
  },
  footer: {
    ...EN_CONTENT.footer,
    links: [
      {
        id: 'use-cases',
        label: 'Kemungkinan',
        href: '/use-cases',
        target: 'route',
      },
      { id: 'journal', label: 'Jurnal', href: '/journal', target: 'route' },
      { id: 'about', label: 'Tentang', href: '/about', target: 'route' },
      { id: 'support', label: 'Bantuan', href: '/support', target: 'route' },
      { id: 'privacy', label: 'Privasi', href: '/privacy', target: 'route' },
    ],
  },
});

export const LANDING_CONTENT_BY_LOCALE: Record<LandingLocale, LandingContent> =
  {
    en: EN_CONTENT,
    id: ID_CONTENT,
  };

interface UseCaseDetailCopy {
  readonly steps: readonly [
    { readonly title: string; readonly description: string },
    { readonly title: string; readonly description: string },
    { readonly title: string; readonly description: string },
  ];
  readonly questions: readonly [
    { readonly question: string; readonly answer: string },
    { readonly question: string; readonly answer: string },
  ];
  readonly relatedSlugs: readonly [LandingUseCaseSlug, LandingUseCaseSlug];
}

export const USE_CASE_DETAILS: Record<
  LandingLocale,
  Record<LandingUseCaseSlug, UseCaseDetailCopy>
> = {
  en: {
    'fast-counter': {
      steps: [
        {
          title: 'Filter the queue',
          description:
            'Choose Today and the order status to narrow the counter list.',
        },
        {
          title: 'Open the order',
          description:
            'Check the line items, total, and assigned cashier before changing anything.',
        },
        {
          title: 'Complete the handoff',
          description:
            'Cashiers can pay or cancel their assigned pending orders; owners can review the queue.',
        },
      ],
      questions: [
        {
          question: 'Can a cashier update every order?',
          answer:
            'No. Cashiers work with their own assigned orders and the permitted status actions.',
        },
        {
          question: 'Can I use a compact table?',
          answer:
            'Yes. The Orders view supports both a product-style grid and a compact table.',
        },
      ],
      relatedSlugs: ['visual-catalogs', 'shift-reports'],
    },
    'multi-store': {
      steps: [
        {
          title: 'Choose a workspace',
          description:
            'A global administrator selects the store from the workspace directory.',
        },
        {
          title: 'Confirm the active store',
          description:
            'The active workspace is shown before store-scoped work continues.',
        },
        {
          title: 'Continue with refreshed access',
          description:
            'Workspace data refreshes and effective grants are evaluated for the selected store.',
        },
      ],
      questions: [
        {
          question: 'Who can switch workspaces?',
          answer: 'Workspace selection is reserved for a global ADMIN account.',
        },
        {
          question: 'Does changing stores mix records?',
          answer:
            'No. Orders, products, reports, and role assignments remain scoped to their workspace.',
        },
      ],
      relatedSlugs: ['custom-access', 'shift-reports'],
    },
    'shift-reports': {
      steps: [
        {
          title: 'Select a date window',
          description:
            'Use Today, this week, this month, the last 12 months, or an available custom range.',
        },
        {
          title: 'Read paid and canceled totals',
          description:
            'Completed revenue and canceled amounts are summarized separately.',
        },
        {
          title: 'Compare authorized cashiers',
          description:
            'Workspace-wide viewers can compare cashier results; cashiers see their own permitted Today scope.',
        },
      ],
      questions: [
        {
          question: 'Are canceled orders included in revenue?',
          answer:
            'No. Paid revenue and canceled amounts are shown as separate measures.',
        },
        {
          question: 'Does the dashboard convert currencies?',
          answer:
            'No. It formats stored amounts using the selected currency and locale without conversion.',
        },
      ],
      relatedSlugs: ['fast-counter', 'multi-store'],
    },
    'custom-access': {
      steps: [
        {
          title: 'Start from the workspace roles',
          description:
            'Review the built-in ADMIN, OWNER, and CASHIER roles before adding a custom role.',
        },
        {
          title: 'Grant only required actions',
          description:
            'Choose resources and actions for the role in the active workspace.',
        },
        {
          title: 'Review the access history',
          description:
            'Use the audit history to see recorded role and grant changes.',
        },
      ],
      questions: [
        {
          question: 'Can custom roles exceed an actor’s access?',
          answer:
            'No. Effective access is evaluated from the actor, workspace, assignments, and grants at the trusted boundary.',
        },
        {
          question: 'Are hidden buttons the security check?',
          answer:
            'No. Stores and repository boundaries revalidate access independently of the interface.',
        },
      ],
      relatedSlugs: ['multi-store', 'shift-reports'],
    },
    'visual-catalogs': {
      steps: [
        {
          title: 'Organize categories',
          description:
            'Create workspace-scoped categories with the icon and color that help staff scan the menu.',
        },
        {
          title: 'Prepare product imagery',
          description:
            'Select or crop an image and keep the provider-neutral image path with the product.',
        },
        {
          title: 'Choose a working view',
          description:
            'Use the product grid for visual browsing or the compact table for dense editing.',
        },
      ],
      questions: [
        {
          question: 'Are categories shared between workspaces?',
          answer: 'No. Product categories belong to the active workspace.',
        },
        {
          question: 'Can staff switch between grid and table?',
          answer:
            'Yes. The catalog provides visual and compact ways to browse products.',
        },
      ],
      relatedSlugs: ['fast-counter', 'cyber-ergonomics'],
    },
    'bilingual-ops': {
      steps: [
        {
          title: 'Choose the interface language',
          description:
            'Switch between English and Indonesian from the landing language controls.',
        },
        {
          title: 'Set currency separately',
          description:
            'Choose IDR or USD independently from the language preference.',
        },
        {
          title: 'Keep store wording aligned',
          description:
            'Authorized administrators can manage workspace translation catalogs in the console.',
        },
      ],
      questions: [
        {
          question: 'Does choosing Indonesian change currency?',
          answer: 'No. Language and currency preferences are independent.',
        },
        {
          question: 'Can a workspace override bundled translations?',
          answer:
            'Authorized global administrators can draft, publish, reset, and review workspace catalog history.',
        },
      ],
      relatedSlugs: ['cyber-ergonomics', 'custom-access'],
    },
    'cyber-ergonomics': {
      steps: [
        {
          title: 'Choose a density',
          description:
            'Use Loose spacing for touch work or Compact spacing to fit more on a desk.',
        },
        {
          title: 'Set the appearance',
          description:
            'Choose light, dark, or system appearance and select an accent preset.',
        },
        {
          title: 'Work with motion and focus',
          description:
            'Keep visible keyboard focus and let reduced-motion preferences control animation.',
        },
      ],
      questions: [
        {
          question: 'Can each user choose a different density?',
          answer: 'Yes. Appearance and density are personal preferences.',
        },
        {
          question: 'Does the accent recolor stored data?',
          answer: 'No. Accent choices affect the interface presentation.',
        },
      ],
      relatedSlugs: ['visual-catalogs', 'fast-counter'],
    },
  },
  id: {
    'fast-counter': {
      steps: [
        {
          title: 'Saring antrean',
          description:
            'Pilih Hari ini dan status pesanan untuk mempersempit daftar kasir.',
        },
        {
          title: 'Buka pesanan',
          description:
            'Periksa item, total, dan kasir yang ditetapkan sebelum melakukan perubahan.',
        },
        {
          title: 'Selesaikan serah terima',
          description:
            'Kasir dapat membayar atau membatalkan pesanan tertunda miliknya; pemilik dapat meninjau antrean.',
        },
      ],
      questions: [
        {
          question: 'Bisakah kasir mengubah semua pesanan?',
          answer:
            'Tidak. Kasir hanya mengelola pesanan yang ditetapkan kepadanya dan tindakan status yang diizinkan.',
        },
        {
          question: 'Bisakah saya memakai tabel ringkas?',
          answer:
            'Bisa. Tampilan Pesanan menyediakan kisi produk dan tabel ringkas.',
        },
      ],
      relatedSlugs: ['visual-catalogs', 'shift-reports'],
    },
    'multi-store': {
      steps: [
        {
          title: 'Pilih workspace',
          description:
            'Administrator global memilih toko dari direktori workspace.',
        },
        {
          title: 'Pastikan toko aktif',
          description:
            'Workspace aktif ditampilkan sebelum pekerjaan toko dilanjutkan.',
        },
        {
          title: 'Lanjutkan dengan akses terbaru',
          description:
            'Data workspace dimuat ulang dan izin dievaluasi untuk toko yang dipilih.',
        },
      ],
      questions: [
        {
          question: 'Siapa yang dapat berpindah workspace?',
          answer: 'Pemilihan workspace hanya tersedia untuk akun ADMIN global.',
        },
        {
          question: 'Apakah pergantian toko mencampur data?',
          answer:
            'Tidak. Pesanan, produk, laporan, dan penetapan peran tetap dibatasi oleh workspace.',
        },
      ],
      relatedSlugs: ['custom-access', 'shift-reports'],
    },
    'shift-reports': {
      steps: [
        {
          title: 'Pilih rentang tanggal',
          description:
            'Gunakan Hari ini, minggu ini, bulan ini, 12 bulan terakhir, atau rentang khusus yang tersedia.',
        },
        {
          title: 'Baca total pembayaran dan pembatalan',
          description:
            'Omzet selesai dan jumlah yang dibatalkan dirangkum secara terpisah.',
        },
        {
          title: 'Bandingkan kasir yang berwenang',
          description:
            'Pemilik workspace dapat membandingkan hasil kasir; kasir melihat cakupan Hari ini miliknya.',
        },
      ],
      questions: [
        {
          question: 'Apakah pesanan yang dibatalkan masuk ke omzet?',
          answer:
            'Tidak. Omzet pembayaran dan jumlah pembatalan ditampilkan terpisah.',
        },
        {
          question: 'Apakah dasbor mengonversi mata uang?',
          answer:
            'Tidak. Nilai tersimpan diformat memakai mata uang dan lokal yang dipilih tanpa konversi.',
        },
      ],
      relatedSlugs: ['fast-counter', 'multi-store'],
    },
    'custom-access': {
      steps: [
        {
          title: 'Mulai dari peran workspace',
          description:
            'Tinjau peran bawaan ADMIN, OWNER, dan CASHIER sebelum membuat peran khusus.',
        },
        {
          title: 'Berikan tindakan yang diperlukan',
          description:
            'Pilih sumber daya dan tindakan untuk peran di workspace aktif.',
        },
        {
          title: 'Tinjau riwayat akses',
          description:
            'Gunakan audit untuk melihat perubahan peran dan izin yang tercatat.',
        },
      ],
      questions: [
        {
          question: 'Bisakah peran khusus melebihi akses aktor?',
          answer:
            'Tidak. Akses efektif dievaluasi dari aktor, workspace, penetapan, dan izin di batas tepercaya.',
        },
        {
          question: 'Apakah tombol tersembunyi menjadi pemeriksaan keamanan?',
          answer:
            'Tidak. Store dan batas repository memvalidasi akses secara terpisah dari antarmuka.',
        },
      ],
      relatedSlugs: ['multi-store', 'shift-reports'],
    },
    'visual-catalogs': {
      steps: [
        {
          title: 'Atur kategori',
          description:
            'Buat kategori sesuai workspace dengan ikon dan warna agar menu mudah dipindai.',
        },
        {
          title: 'Siapkan gambar produk',
          description:
            'Pilih atau potong gambar dan simpan jalur gambar yang netral terhadap penyedia.',
        },
        {
          title: 'Pilih tampilan kerja',
          description:
            'Gunakan kisi untuk menelusuri visual atau tabel ringkas untuk pengeditan padat.',
        },
      ],
      questions: [
        {
          question: 'Apakah kategori digunakan bersama antartoko?',
          answer: 'Tidak. Kategori produk terikat pada workspace aktif.',
        },
        {
          question: 'Bisakah staf berganti kisi dan tabel?',
          answer:
            'Bisa. Katalog menyediakan tampilan visual dan ringkas untuk produk.',
        },
      ],
      relatedSlugs: ['fast-counter', 'cyber-ergonomics'],
    },
    'bilingual-ops': {
      steps: [
        {
          title: 'Pilih bahasa antarmuka',
          description:
            'Ganti bahasa Inggris dan Indonesia dari kontrol bahasa.',
        },
        {
          title: 'Atur mata uang secara terpisah',
          description:
            'Pilih IDR atau USD secara independen dari preferensi bahasa.',
        },
        {
          title: 'Selaraskan istilah toko',
          description:
            'Administrator yang berwenang dapat mengelola katalog terjemahan workspace.',
        },
      ],
      questions: [
        {
          question: 'Apakah memilih bahasa Indonesia mengubah mata uang?',
          answer: 'Tidak. Preferensi bahasa dan mata uang berdiri sendiri.',
        },
        {
          question: 'Bisakah workspace mengubah terjemahan bawaan?',
          answer:
            'Administrator global yang berwenang dapat membuat draft, menerbitkan, mereset, dan meninjau riwayat katalog workspace.',
        },
      ],
      relatedSlugs: ['cyber-ergonomics', 'custom-access'],
    },
    'cyber-ergonomics': {
      steps: [
        {
          title: 'Pilih kepadatan',
          description:
            'Gunakan spasi Longgar untuk layar sentuh atau Ringkas untuk meja kerja.',
        },
        {
          title: 'Atur tampilan',
          description:
            'Pilih tampilan terang, gelap, atau sistem dan tentukan preset aksen.',
        },
        {
          title: 'Gunakan gerak dan fokus',
          description:
            'Jaga fokus keyboard tetap terlihat dan hormati preferensi pengurangan gerak.',
        },
      ],
      questions: [
        {
          question: 'Bisakah tiap pengguna memilih kepadatan berbeda?',
          answer: 'Bisa. Tampilan dan kepadatan adalah preferensi pribadi.',
        },
        {
          question: 'Apakah aksen mengubah data tersimpan?',
          answer: 'Tidak. Pilihan aksen hanya mengubah tampilan antarmuka.',
        },
      ],
      relatedSlugs: ['visual-catalogs', 'fast-counter'],
    },
  },
};

export interface ArticleCopy {
  readonly slug: string;
  readonly title: string;
  readonly category: string;
  readonly date: string;
  readonly author: string;
  readonly readTime: string;
  readonly color: string;
  readonly intro: string;
  readonly sections: readonly {
    readonly heading: string;
    readonly body: string;
  }[];
}

export const ARTICLES: Record<'en' | 'id', readonly ArticleCopy[]> = {
  en: [
    {
      slug: 'big-picture-checkout-ergonomics',
      title: 'Why Checkout Terminals Deserve Console-Grade Ergonomics',
      category: 'Design',
      author: 'Posisu Editorial',
      readTime: '5 min read',
      date: '26 November 2026',
      color: '#38BDF8',
      intro:
        'A checkout screen is a tool used under pressure. Its layout should make the next action obvious, whether a cashier is standing at a touch display or working from a desk.',
      sections: [
        {
          heading: 'Design for reach',
          body: 'Large, well-spaced controls reduce missed taps and help a team move through a busy queue. Loose density gives touch users room to work, while compact density keeps more information visible on a desk. Both modes should preserve a clear visual order so the primary action is easy to find.',
        },
        {
          heading: 'Keep context visible',
          body: 'Orders, status, totals, and cashier assignment belong together. Clear grouping reduces the time spent scanning and makes handoffs easier to understand. A cashier should be able to confirm what is happening before making a permitted change.',
        },
        {
          heading: 'Make the interface adaptable',
          body: 'A useful terminal responds to the store, device, and person using it. Theme, density, language, and keyboard focus support the workflow rather than decorate it. These preferences can improve comfort without changing the underlying order data.',
        },
        {
          heading: 'Measure the right outcome',
          body: 'Ergonomics is about reducing avoidable effort, not promising a particular sales result. Teams can review queue patterns and feedback to see whether the layout fits their real counter. Small, reversible interface choices make that review practical.',
        },
      ],
    },
    {
      slug: 'workspace-isolation-without-friction',
      title: 'Workspace Isolation Without Slowing Down the Front Desk',
      category: 'Architecture',
      author: 'Posisu Editorial',
      readTime: '6 min read',
      date: '26 November 2026',
      color: '#5EEAD4',
      intro:
        'Multiple stores need clear data boundaries without turning everyday work into a maze of account switching.',
      sections: [
        {
          heading: 'Scope every operation',
          body: 'Orders, products, reports, and permissions are evaluated within the active workspace. The workspace is part of the context for each store-scoped operation. Changing stores refreshes the context used by the console.',
        },
        {
          heading: 'Keep roles understandable',
          body: 'Built-in roles cover common responsibilities, while workspace grants can describe more specific access needs. A cashier can focus on assigned work, while authorized owners review broader workspace activity. Effective access still depends on the actor and the selected workspace.',
        },
        {
          heading: 'Make transitions visible',
          body: 'A clear active-workspace label and refreshed data help staff know where they are working before taking action. Confirmation matters because the same person may have different responsibilities in different stores. Familiar navigation should not hide that change in scope.',
        },
        {
          heading: 'Build for safe growth',
          body: 'Adding a workspace should not require combining its records with another store. Separate scope makes it easier to review products, orders, and reports in the right context. Administrators can move between workspaces while each one keeps its own operational data.',
        },
      ],
    },
    {
      slug: 'designing-with-semantic-tokens',
      title: 'Live Re-Skinning With Semantic CSS Seed Tokens',
      category: 'Engineering',
      author: 'Posisu Editorial',
      readTime: '4 min read',
      date: '26 November 2026',
      color: '#A78BFA',
      intro:
        'A theme system works best when components respond to meaning instead of carrying their own scattered color values.',
      sections: [
        {
          heading: 'Use semantic roles',
          body: 'Shared tokens represent success, information, warnings, and destructive actions. Components can then follow the chosen palette consistently. A semantic role describes what a color communicates instead of tying it to one screen.',
        },
        {
          heading: 'Preserve contrast',
          body: 'Runtime theme changes still need readable text, visible focus, and clear status differences in every supported appearance. Testing the token combinations together helps prevent one surface from becoming hard to read. Focus indicators remain visible when a person moves through the interface with a keyboard.',
        },
        {
          heading: 'Keep choices reversible',
          body: 'A person can change appearance preferences without rebuilding the application or changing stored business data. This separation keeps visual customization low risk and easy to adjust. Users can return to a familiar appearance whenever their environment changes.',
        },
        {
          heading: 'Treat tokens as a shared contract',
          body: 'When components use the same semantic roles, a palette can evolve without rewriting every feature. New controls inherit the intended meaning when they use the established tokens. That consistency makes future interface work easier to review.',
        },
      ],
    },
  ],
  id: [
    {
      slug: 'big-picture-checkout-ergonomics',
      title: 'Mengapa Terminal Kasir Perlu Ergonomi Kelas Konsol',
      category: 'Desain',
      author: 'Editorial Posisu',
      readTime: '5 menit baca',
      date: '26 November 2026',
      color: '#38BDF8',
      intro:
        'Layar kasir adalah alat yang digunakan dalam situasi sibuk. Tata letaknya harus membuat tindakan berikutnya jelas, baik di layar sentuh maupun meja kerja.',
      sections: [
        {
          heading: 'Rancang agar mudah dijangkau',
          body: 'Kontrol yang besar dan berjarak baik mengurangi salah sentuh. Mode longgar memberi ruang untuk layar sentuh, sedangkan mode ringkas menampilkan lebih banyak informasi di meja kerja. Keduanya perlu menjaga urutan visual agar tindakan utama mudah ditemukan.',
        },
        {
          heading: 'Jaga konteks tetap terlihat',
          body: 'Pesanan, status, total, dan kasir sebaiknya tampil berdekatan. Pengelompokan yang jelas mengurangi waktu untuk memindai antrean dan membantu pergantian tugas. Kasir dapat memastikan konteks sebelum melakukan perubahan yang diizinkan.',
        },
        {
          heading: 'Buat antarmuka mudah disesuaikan',
          body: 'Terminal yang baik menyesuaikan toko, perangkat, dan orang yang menggunakannya. Tema, kepadatan, bahasa, dan fokus keyboard mendukung alur kerja, bukan sekadar hiasan. Preferensi ini meningkatkan kenyamanan tanpa mengubah data pesanan.',
        },
        {
          heading: 'Nilai hasil yang tepat',
          body: 'Ergonomi bertujuan mengurangi usaha yang tidak perlu, bukan menjanjikan hasil penjualan tertentu. Tim dapat meninjau pola antrean dan masukan untuk melihat apakah tata letaknya cocok. Pilihan antarmuka yang mudah diubah membuat evaluasi lebih praktis.',
        },
      ],
    },
    {
      slug: 'workspace-isolation-without-friction',
      title: 'Isolasi Workspace Tanpa Memperlambat Meja Kasir',
      category: 'Arsitektur',
      author: 'Editorial Posisu',
      readTime: '6 menit baca',
      date: '26 November 2026',
      color: '#5EEAD4',
      intro:
        'Beberapa toko membutuhkan batas data yang jelas tanpa membuat pekerjaan sehari-hari terasa rumit.',
      sections: [
        {
          heading: 'Batasi setiap operasi',
          body: 'Pesanan, produk, laporan, dan izin dievaluasi dalam workspace aktif. Workspace menjadi bagian dari konteks setiap operasi toko. Saat toko berganti, konteks yang digunakan konsol ikut diperbarui.',
        },
        {
          heading: 'Buat peran mudah dipahami',
          body: 'Peran bawaan mencakup kebutuhan umum, sedangkan izin workspace dapat mengatur akses yang lebih khusus. Kasir dapat fokus pada pekerjaan yang ditetapkan, sementara pemilik yang berwenang meninjau aktivitas toko lebih luas. Akses efektif tetap bergantung pada aktor dan workspace yang dipilih.',
        },
        {
          heading: 'Tampilkan pergantian konteks',
          body: 'Label workspace aktif dan data yang diperbarui membantu staf mengetahui lokasi kerja sebelum bertindak. Konfirmasi ini penting karena orang yang sama dapat memiliki tanggung jawab berbeda di tiap toko. Navigasi yang familier tidak seharusnya menyembunyikan perubahan cakupan.',
        },
        {
          heading: 'Siapkan pertumbuhan yang aman',
          body: 'Menambahkan workspace tidak harus berarti menggabungkan catatan tokonya dengan toko lain. Cakupan terpisah membantu meninjau produk, pesanan, dan laporan dalam konteks yang benar. Administrator dapat berpindah workspace sementara masing-masing toko tetap memiliki data operasional sendiri.',
        },
      ],
    },
    {
      slug: 'designing-with-semantic-tokens',
      title: 'Perubahan Tema Langsung dengan Token Semantik',
      category: 'Teknik',
      author: 'Editorial Posisu',
      readTime: '4 menit baca',
      date: '26 November 2026',
      color: '#A78BFA',
      intro:
        'Sistem tema bekerja baik saat komponen mengikuti makna warna, bukan menyimpan nilai warna yang tersebar.',
      sections: [
        {
          heading: 'Gunakan peran semantik',
          body: 'Token bersama mewakili sukses, informasi, peringatan, dan tindakan berbahaya agar komponen mengikuti palet yang dipilih. Peran semantik menjelaskan pesan warna, bukan hanya mengikatnya ke satu layar.',
        },
        {
          heading: 'Jaga kontras',
          body: 'Perubahan tema tetap perlu menjaga teks terbaca, fokus terlihat, dan status mudah dibedakan. Pengujian kombinasi token membantu mencegah permukaan menjadi sulit dibaca. Indikator fokus tetap terlihat saat pengguna menavigasi dengan keyboard.',
        },
        {
          heading: 'Pastikan pilihan mudah diubah',
          body: 'Pengguna dapat mengubah tampilan tanpa membangun ulang aplikasi atau mengubah data bisnis. Pemisahan ini membuat penyesuaian visual mudah dan aman untuk dicoba. Tampilan yang familier dapat dipilih kembali saat lingkungan berubah.',
        },
        {
          heading: 'Jadikan token sebagai kontrak bersama',
          body: 'Ketika komponen memakai peran semantik yang sama, palet dapat berkembang tanpa menulis ulang setiap fitur. Kontrol baru mewarisi makna yang diharapkan saat menggunakan token yang tersedia. Konsistensi ini memudahkan peninjauan perubahan antarmuka.',
        },
      ],
    },
  ],
};
