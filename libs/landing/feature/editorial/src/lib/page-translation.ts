type SupportStep = {
  readonly title: string;
  readonly description: string;
};

type SupportIssue = {
  readonly question: string;
  readonly answer: string;
};

type PrivacySection = {
  readonly heading: string;
  readonly body: string;
};

type TranslationMap = {
  readonly supportSteps: readonly SupportStep[];
  readonly supportIssues: readonly SupportIssue[];
  readonly privacySection: readonly PrivacySection[];
};

type Scope = keyof TranslationMap;

type Language = 'en' | 'id';

type Translations = {
  readonly [K in Scope]: TranslationMap[K];
};

type ByLang = Record<Language, Translations>;

const Id: Translations = {
  supportSteps: [
    {
      title: 'Siapkan workspace',
      description:
        'ADMIN global dapat membuat workspace dari menu Workspaces dan mengundang OWNER pertama. Jika toko Anda sudah terdaftar, lanjutkan memakai workspace yang diberikan.',
    },
    {
      title: 'Aktifkan akun dan masuk',
      description:
        'Untuk akun baru, pilih Aktivasi akun dan gunakan kode sekali pakai dari ADMIN atau OWNER untuk membuat PIN enam digit. Jika sudah aktif, masuk dengan handle atau email dan PIN.',
    },
    {
      title: 'Siapkan katalog toko',
      description:
        'Pengguna yang berwenang dapat mengatur kategori, produk, harga, dan gambar. Perubahan katalog berlaku untuk workspace yang sedang dipilih.',
    },
    {
      title: 'Kelola pesanan dan laporan',
      description:
        'Buat pesanan, lalu gunakan tindakan yang tersedia untuk peran Anda. Atur rentang tanggal laporan dan pastikan workspace aktif sudah benar.',
    },
  ] as SupportStep[],
  supportIssues: [
    {
      question: 'Kode aktivasi kedaluwarsa atau sudah dipakai?',
      answer:
        'Kode hanya berlaku 24 jam dan dapat digunakan sekali. Minta ADMIN atau OWNER menerbitkan ulang kode untuk akun yang masih menunggu aktivasi.',
    },
    {
      question: 'Tidak bisa masuk atau PIN ditolak?',
      answer:
        'Pastikan handle atau email dan PIN enam digit benar. Lima percobaan PIN yang salah memicu jeda lima menit. Akun yang menunggu aktivasi atau ditangguhkan tidak dapat masuk; administrator dapat mengaktifkan kembali akun atau memulai reset PIN.',
    },
    {
      question: 'Workspace atau data tidak terlihat?',
      answer:
        'Periksa workspace aktif, status pesanan, dan rentang tanggal. Data dibatasi oleh workspace dan izin peran; minta pemilik workspace memeriksa penetapan akses jika masih tidak sesuai.',
    },
    {
      question: 'Gambar katalog tidak tersedia?',
      answer:
        'Mode mock menyimpan berkas gambar di penyimpanan browser lokal. Jika data browser dibersihkan atau gambar hilang, pengguna dengan izin pengelolaan gambar perlu mengunggahnya kembali.',
    },
  ] as SupportIssue[],
  privacySection: [
    {
      heading: 'Data operasional dalam demo',
      body: 'Konsol mock memuat workspace, profil pengguna, peran dan izin, katalog produk, kategori, gambar, pesanan, pembayaran demo, laporan, serta riwayat audit. Data dan tindakan dibatasi berdasarkan workspace aktif dan akses akun.',
    },
    {
      heading: 'Penyimpanan di browser',
      body: 'Database mock berjalan di browser dan tidak disimpan setelah muat ulang secara default. Opsi persistDb dapat menyimpan snapshot database ke localStorage. Preferensi pengguna, pilihan bahasa, status sesi tertentu, katalog terjemahan mock, dan aset gambar juga dapat menggunakan localStorage; halaman landing menyimpan bahasa pilihan dan penanda sesi pengenalan di browser.',
    },
    {
      heading: 'Kredensial akun',
      body: 'PIN tidak ditampilkan kembali dan disimpan sebagai hash bersalt. Kode aktivasi hanya ditampilkan sekali dan bentuk tersimpannya juga hash bersalt. Penyimpanan pengenal pengguna untuk memulihkan sesi tidak mencakup PIN atau hash PIN.',
    },
    {
      heading: 'Batas cakupan kebijakan ini',
      body: 'Konfigurasi aplikasi saat ini menggunakan penyedia data mock untuk pengembangan dan demonstrasi, bukan layanan produksi. Perilaku penyimpanan, pemrosesan, cadangan, dan penghapusan pada penyedia hosted atau integrasi mendatang perlu dijelaskan dalam kebijakan tersendiri sebelum digunakan.',
    },
  ] as PrivacySection[],
};

const En: Translations = {
  supportSteps: [
    {
      title: 'Set up a workspace',
      description:
        'A global ADMIN can create a workspace from Workspaces and invite its first OWNER. If your store is already set up, continue with the workspace you were given.',
    },
    {
      title: 'Activate an account and sign in',
      description:
        'For a new account, choose Activate account and use the one-time code from an ADMIN or OWNER to set a six-digit PIN. If your account is active, sign in with its handle or email and PIN.',
    },
    {
      title: 'Set up the store catalog',
      description:
        'Authorized users can manage categories, products, prices, and images. Catalog changes belong to the currently selected workspace.',
    },
    {
      title: 'Manage orders and reports',
      description:
        'Create orders, then use the actions available to your role. Set a report date range and confirm the active workspace before reviewing results.',
    },
  ] as SupportStep[],
  supportIssues: [
    {
      question: 'Did an activation code expire or get used already?',
      answer:
        'Codes work once and expire after 24 hours. Ask an ADMIN or OWNER to issue a replacement for an account that is still pending activation.',
    },
    {
      question: 'Can’t sign in or is the PIN rejected?',
      answer:
        'Check the handle or email and exact six-digit PIN. Five incorrect PIN attempts start a five-minute cooldown. Pending or suspended accounts cannot sign in; an administrator can restore the account or start a PIN reset.',
    },
    {
      question: 'Is a workspace or its data missing?',
      answer:
        'Check the active workspace, order status, and date range. Data is scoped by workspace and role grants; ask the workspace owner to review access assignments if it still looks wrong.',
    },
    {
      question: 'Is a catalog image unavailable?',
      answer:
        'Mock mode keeps image files in this browser’s local storage. If browser data is cleared or an image is missing, a user with image-management access needs to upload it again.',
    },
  ] as SupportIssue[],
  privacySection: [
    {
      heading: 'Operational data in the demo',
      body: 'The mock console contains workspaces, user profiles, roles and grants, product catalogs, categories, images, orders, demo payment records, reports, and audit history. Data and actions are scoped to the active workspace and account access.',
    },
    {
      heading: 'Storage in the browser',
      body: 'The mock database runs in the browser and is not persisted across reloads by default. The persistDb option can save a database snapshot to localStorage. User preferences, language selection, certain session state, mock translation catalogs, and image assets may also use localStorage; the landing page stores its language choice and an intro-seen marker in browser storage.',
    },
    {
      heading: 'Account credentials',
      body: 'PINs are not shown again and are stored as salted hashes. Activation codes are shown once and their stored form is also a salted hash. The stored user identifier used to restore a session does not include a PIN or PIN hash.',
    },
    {
      heading: 'Scope of this information',
      body: 'The current application configuration uses a mock data provider for development and demonstration, not a production service. Storage, processing, backup, and deletion behavior for any hosted provider or future integration needs its own policy before use.',
    },
  ] as PrivacySection[],
};

export const editorialPageTranslations: ByLang = { en: En, id: Id };
