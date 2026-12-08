import {
  LandingContent,
  LandingLocale,
  parseLandingContent,
} from './landing-content.schema';

const EN_CONTENT = parseLandingContent({
  locale: 'en',
  nav: {
    brandLabel: 'POSISU, back to top',
    links: [
      { id: 'how-it-works', label: 'How it works', href: '#how-it-works', target: 'anchor' },
      { id: 'features', label: 'Features', href: '#highlights', target: 'anchor' },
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
    subtitle: 'Run counters, orders, and workspace-scoped reports from one operations console.',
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
    caption: 'Orders and reports stay within the active workspace and each user’s access.',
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
          previewCaption: 'Browse categories and product variants at full speed.',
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
          previewCaption: 'Switch between spacious touch mode and dense desk mode.',
        },
        {
          id: 'glass-view',
          label: 'Glass View',
          previewTitle: 'Aurora translucent top bar',
          previewCaption: 'Token-driven glass shell with solid-surface fallback.',
        },
        {
          id: 'pin-lock',
          label: 'PIN Lock',
          previewTitle: 'Same-user PIN re-entry',
          previewCaption: 'Lock between handoffs without losing workspace context.',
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
          previewCaption: 'Fine-grained resource and action policies per store.',
        },
        {
          id: 'cashiers',
          label: 'Cashier scope',
          previewTitle: 'Focused Today queues',
          previewCaption: 'Cashiers stay focused on assigned orders and daily totals.',
        },
        {
          id: 'reports',
          label: 'Shift reports',
          previewTitle: 'Paid & canceled clarity',
          previewCaption: 'Separate revenue and cancellation totals at a glance.',
        },
        {
          id: 'dashboard',
          label: 'Comparisons',
          previewTitle: 'Per-cashier shift metrics',
          previewCaption: 'Compare ticket averages and throughput across staff.',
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
          previewCaption: 'Orders, products, and reports stay scoped per store.',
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
          previewCaption: 'Draft, publish, and roll back store UI copy anytime.',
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
    subtitle: 'Bring speed, clarity, and cyber-terminal ergonomics to every counter.',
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
      { id: 'use-cases', label: 'Use cases', href: '/use-cases', target: 'route' },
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

const ID_HIGHLIGHT_PREVIEWS: Record<string, { previewTitle: string; previewCaption: string }> = {
  'order-queue': { previewTitle: 'Satu ketuk: Menunggu → Dibayar', previewCaption: 'Saring berdasarkan hari ini, kasir, atau status.' },
  'new-order': { previewTitle: 'Buat pesanan baru dengan mudah', previewCaption: 'Draft terlindungi dari navigasi keluar dan batas waktu kunci.' },
  catalog: { previewTitle: 'Kisi atau tabel ringkas', previewCaption: 'Jelajahi kategori dan varian produk dengan cepat.' },
  gallery: { previewTitle: 'Preset gambar produk', previewCaption: 'Unggah, potong, dan gunakan kembali gambar.' },
  density: { previewTitle: 'Ergonomi Steam Big Picture', previewCaption: 'Pilih mode sentuh yang lega atau meja kerja yang padat.' },
  'glass-view': { previewTitle: 'Bilah atas aurora transparan', previewCaption: 'Tampilan kaca dengan fallback permukaan solid.' },
  'pin-lock': { previewTitle: 'Masuk kembali dengan PIN', previewCaption: 'Kunci saat pergantian staf tanpa kehilangan konteks.' },
  roles: { previewTitle: 'Izin khusus per workspace', previewCaption: 'Atur tindakan yang diizinkan untuk tiap toko.' },
  cashiers: { previewTitle: 'Antrean fokus hari ini', previewCaption: 'Kasir melihat pesanan dan total harian mereka.' },
  reports: { previewTitle: 'Rincian dibayar & dibatalkan', previewCaption: 'Pisahkan omzet dan total pembatalan dengan jelas.' },
  dashboard: { previewTitle: 'Metrik per kasir', previewCaption: 'Bandingkan rata-rata transaksi dan jumlah pesanan.' },
  audit: { previewTitle: 'Perubahan izin tercatat', previewCaption: 'Tinjau perubahan peran dan aktivitas akun.' },
  onboarding: { previewTitle: 'Undangan sekali pakai', previewCaption: 'Aktifkan anggota staf baru dengan aman.' },
  workspaces: { previewTitle: 'Isolasi toko yang jelas', previewCaption: 'Pesanan, produk, dan laporan terpisah per toko.' },
  accents: { previewTitle: 'Aksen siber semantik', previewCaption: 'Sesuaikan warna tema tanpa membangun ulang.' },
  translations: { previewTitle: 'Bahasa Inggris & Indonesia', previewCaption: 'Kelola teks antarmuka sesuai kebutuhan toko.' },
};

const ID_CONTENT = parseLandingContent({
  ...EN_CONTENT,
  locale: 'id',
  nav: {
    brandLabel: 'POSISU, kembali ke atas',
    links: [
      { id: 'how-it-works', label: 'Cara kerja', href: '#how-it-works', target: 'anchor' },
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
    platformNote: 'Dirancang untuk layar sentuh Big Picture dan meja kerja padat.',
    stageAriaLabel: 'Kasir menyusun pesanan tertunda sementara pemilik meninjau pesanan dan laporan giliran kerja.',
    personas: [
      { ...EN_CONTENT.hero.personas[0], name: 'Bima', contextLabel: 'kasir · meja depan', statusNote: 'Bima menambahkan produk ke pesanan tertunda.' },
      { ...EN_CONTENT.hero.personas[1], name: 'Jani', contextLabel: 'pemilik · laporan', statusNote: 'Jani meninjau ringkasan pesanan workspace.' },
    ],
    caption: 'Pesanan dan laporan dibatasi oleh workspace aktif serta akses setiap pengguna.',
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
      { ...EN_CONTENT.howItWorks.steps[0], title: 'Pilih workspace', description: 'Masuk dengan PIN enam digit dan buka ruang operasional toko yang sesuai.', buddyChat: 'PIN cepat!', buddyEmoji: '⚡' },
      { ...EN_CONTENT.howItWorks.steps[1], title: 'Buat dan selesaikan pesanan', description: 'Buat pesanan, tetapkan kasir, lalu bayar atau batalkan sesuai izin. Pilih tampilan kisi atau tabel ringkas.', buddyChat: 'antrean rapi!', buddyEmoji: '🧾' },
      { ...EN_CONTENT.howItWorks.steps[2], title: 'Tinjau laporan giliran', description: 'Lihat omzet terbayar, pesanan dibatalkan, dan hasil kasir dalam rentang tanggal yang tersedia.', buddyChat: 'laporan siap!', buddyEmoji: '📊' },
    ],
  },
  highlights: EN_CONTENT.highlights.map((slide, index) => {
    const copy = [
      { eyebrow: 'Gunakan di meja kasir', headline: 'Antrekan. Bayar. Kunci dengan cepat.', description: 'Target sentuh, pencarian pesanan, filter kategori, dan tindakan status yang diizinkan membantu kasir mengelola antrean.', labels: ['Antrean pesanan', 'Pesanan baru', 'Katalog', 'Galeri gambar', 'Longgar / Ringkas', 'Tampilan kaca', 'Kunci PIN'] },
      { eyebrow: 'Bekerja bersama tim', headline: 'Pantau toko. Bimbing tim. Percayai peran.', description: 'Izin berbasis peran, antrean kasir, dan laporan workspace membantu pemilik meninjau operasional toko.', labels: ['Peran khusus', 'Cakupan kasir', 'Laporan giliran', 'Perbandingan', 'Audit akses', 'Kode aktivasi'] },
      { eyebrow: 'Kelola banyak toko', headline: 'Untuk setiap toko, aksen, dan bahasa.', description: 'Pindah workspace, sesuaikan aksen, dan kelola katalog terjemahan dwibahasa.', labels: ['Banyak workspace', 'Aksen siber', 'Katalog terjemahan'] },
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
      ['Jalankan kasir saat ramai', 'Target sentuh besar dan fokus keyboard membantu kasir menyelesaikan antrean dengan cepat.', 'Jelajahi alur kasir'],
      ['Pilih workspace toko', 'ADMIN global dapat memilih workspace terpisah dan membuka data sesuai lingkup serta izin toko.', 'Jelajahi workspace'],
      ['Tinjau giliran kerja', 'Lihat omzet, rata-rata transaksi, dan pesanan yang dibatalkan dalam rentang tanggal pilihan.', 'Jelajahi laporan'],
      ['Atur izin tim', 'Gunakan peran bawaan atau susun izin workspace khusus untuk kebutuhan staf.', 'Jelajahi akses'],
      ['Susun katalog visual', 'Gunakan gambar produk, ikon kategori, dan pilihan kisi atau tabel ringkas.', 'Jelajahi katalog'],
      ['Sesuaikan bahasa & mata uang', 'Pilih bahasa Inggris atau Indonesia dan format IDR atau USD.', 'Jelajahi bahasa'],
      ['Atur tema dan kepadatan', 'Pilih mode Longgar atau Ringkas, tampilan gelap atau terang, dan aksen pilihan.', 'Jelajahi ergonomi'],
    ].map(([title, description, readMoreLabel], index) => ({ ...EN_CONTENT.useCases.items[index], title, description, readMoreLabel })),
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
      title: ['Mengapa Terminal Kasir Perlu Ergonomi Kelas Konsol', 'Isolasi Workspace Tanpa Memperlambat Meja Kasir', 'Perubahan Tema Langsung dengan Token Semantik'][index],
      publishedAt: '26 November 2026',
    })),
  },
  faq: {
    title: 'Ada pertanyaan?',
    items: [
      { id: 'what-is-posisu', question: 'Apa itu Project Posisu?', answer: 'Project Posisu adalah konsol POS dan operasional ritel dengan antrean pesanan cepat, laporan berbasis peran, dan isolasi banyak workspace.', defaultOpen: true },
      { id: 'touch-and-desktop', question: 'Apakah bisa digunakan di layar sentuh dan desktop?', answer: 'Bisa. Gunakan kepadatan Longgar untuk layar sentuh dan mode Ringkas untuk meja kerja.', linkLabel: 'Buka panduan ergonomi', linkHref: '/support' },
      { id: 'languages-and-currency', question: 'Bahasa dan mata uang apa yang tersedia?', answer: 'Bahasa Inggris dan Indonesia tersedia bersama format mata uang IDR dan USD.' },
      { id: 'workspace-access', question: 'Bagaimana peran dan batas toko dijaga?', answer: 'Pesanan, produk, kategori, dan laporan dipisahkan menurut workspace. Izin menentukan tindakan yang dapat dilakukan setiap peran.', linkLabel: 'Baca panduan akses', linkHref: '/support' },
      { id: 'activate-account', question: 'Bagaimana cara mengaktifkan akun baru?', answer: 'ADMIN atau OWNER membuat akun dan memberikan kode aktivasi sekali pakai. Masukkan kode di layar masuk lalu buat PIN enam digit; kode berlaku selama 24 jam.', linkLabel: 'Buka panduan penyiapan akun', linkHref: '/support' },
      { id: 'cashier-orders', question: 'Apa yang dapat dilakukan kasir pada pesanan?', answer: 'Kasir dapat meninjau pesanan yang ditetapkan kepadanya dan memakai tindakan status yang diizinkan oleh izin workspace. Pemilik dan staf yang berwenang dapat meninjau data toko yang lebih luas.', linkLabel: 'Baca panduan akses dan bantuan', linkHref: '/support' },
      { id: 'workspace-switching', question: 'Siapa yang dapat berpindah workspace?', answer: 'ADMIN global dapat memilih workspace dari halaman Workspaces. Pesanan, produk, laporan, peran, dan katalog tetap dibatasi pada toko yang dipilih.', linkLabel: 'Jelajahi banyak workspace', linkHref: '/use-cases/multi-store' },
      { id: 'demo-storage', question: 'Di mana demo saat ini menyimpan data?', answer: 'Konsol saat ini menggunakan data mock. Sebagian besar database mock berada di memori secara default; beberapa pengaturan dan fitur browser dapat memakai localStorage. Perilaku penyedia produksi tidak dijelaskan oleh demo ini.', linkLabel: 'Baca informasi privasi', linkHref: '/privacy' },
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
      { id: 'use-cases', label: 'Kemungkinan', href: '/use-cases', target: 'route' },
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
