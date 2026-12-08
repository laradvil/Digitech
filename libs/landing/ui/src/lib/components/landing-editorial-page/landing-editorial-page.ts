import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LandingContentStore,
  LandingLocale,
  LandingUseCaseSlug,
  LandingUseCaseSlugSchema,
  LandingUseCaseStorySchema,
} from '@lib/landing-data-access';
import { LandingJournalCard } from '../landing-journal-card/landing-journal-card';
import { LandingUseCaseVisualStage } from '../landing-use-case-visual-stage/landing-use-case-visual-stage';

export type LandingPageKind = 'use-cases' | 'use-case-detail' | 'journal' | 'journal-article' | 'support' | 'privacy';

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

const USE_CASE_DETAILS: Record<LandingLocale, Record<LandingUseCaseSlug, UseCaseDetailCopy>> = {
  en: {
    'fast-counter': {
      steps: [
        { title: 'Filter the queue', description: 'Choose Today and the order status to narrow the counter list.' },
        { title: 'Open the order', description: 'Check the line items, total, and assigned cashier before changing anything.' },
        { title: 'Complete the handoff', description: 'Cashiers can pay or cancel their assigned pending orders; owners can review the queue.' },
      ],
      questions: [
        { question: 'Can a cashier update every order?', answer: 'No. Cashiers work with their own assigned orders and the permitted status actions.' },
        { question: 'Can I use a compact table?', answer: 'Yes. The Orders view supports both a product-style grid and a compact table.' },
      ],
      relatedSlugs: ['visual-catalogs', 'shift-reports'],
    },
    'multi-store': {
      steps: [
        { title: 'Choose a workspace', description: 'A global administrator selects the store from the workspace directory.' },
        { title: 'Confirm the active store', description: 'The active workspace is shown before store-scoped work continues.' },
        { title: 'Continue with refreshed access', description: 'Workspace data refreshes and effective grants are evaluated for the selected store.' },
      ],
      questions: [
        { question: 'Who can switch workspaces?', answer: 'Workspace selection is reserved for a global ADMIN account.' },
        { question: 'Does changing stores mix records?', answer: 'No. Orders, products, reports, and role assignments remain scoped to their workspace.' },
      ],
      relatedSlugs: ['custom-access', 'shift-reports'],
    },
    'shift-reports': {
      steps: [
        { title: 'Select a date window', description: 'Use Today, this week, this month, the last 12 months, or an available custom range.' },
        { title: 'Read paid and canceled totals', description: 'Completed revenue and canceled amounts are summarized separately.' },
        { title: 'Compare authorized cashiers', description: 'Workspace-wide viewers can compare cashier results; cashiers see their own permitted Today scope.' },
      ],
      questions: [
        { question: 'Are canceled orders included in revenue?', answer: 'No. Paid revenue and canceled amounts are shown as separate measures.' },
        { question: 'Does the dashboard convert currencies?', answer: 'No. It formats stored amounts using the selected currency and locale without conversion.' },
      ],
      relatedSlugs: ['fast-counter', 'multi-store'],
    },
    'custom-access': {
      steps: [
        { title: 'Start from the workspace roles', description: 'Review the built-in ADMIN, OWNER, and CASHIER roles before adding a custom role.' },
        { title: 'Grant only required actions', description: 'Choose resources and actions for the role in the active workspace.' },
        { title: 'Review the access history', description: 'Use the audit history to see recorded role and grant changes.' },
      ],
      questions: [
        { question: 'Can custom roles exceed an actor’s access?', answer: 'No. Effective access is evaluated from the actor, workspace, assignments, and grants at the trusted boundary.' },
        { question: 'Are hidden buttons the security check?', answer: 'No. Stores and repository boundaries revalidate access independently of the interface.' },
      ],
      relatedSlugs: ['multi-store', 'shift-reports'],
    },
    'visual-catalogs': {
      steps: [
        { title: 'Organize categories', description: 'Create workspace-scoped categories with the icon and color that help staff scan the menu.' },
        { title: 'Prepare product imagery', description: 'Select or crop an image and keep the provider-neutral image path with the product.' },
        { title: 'Choose a working view', description: 'Use the product grid for visual browsing or the compact table for dense editing.' },
      ],
      questions: [
        { question: 'Are categories shared between workspaces?', answer: 'No. Product categories belong to the active workspace.' },
        { question: 'Can staff switch between grid and table?', answer: 'Yes. The catalog provides visual and compact ways to browse products.' },
      ],
      relatedSlugs: ['fast-counter', 'cyber-ergonomics'],
    },
    'bilingual-ops': {
      steps: [
        { title: 'Choose the interface language', description: 'Switch between English and Indonesian from the landing language controls.' },
        { title: 'Set currency separately', description: 'Choose IDR or USD independently from the language preference.' },
        { title: 'Keep store wording aligned', description: 'Authorized administrators can manage workspace translation catalogs in the console.' },
      ],
      questions: [
        { question: 'Does choosing Indonesian change currency?', answer: 'No. Language and currency preferences are independent.' },
        { question: 'Can a workspace override bundled translations?', answer: 'Authorized global administrators can draft, publish, reset, and review workspace catalog history.' },
      ],
      relatedSlugs: ['cyber-ergonomics', 'custom-access'],
    },
    'cyber-ergonomics': {
      steps: [
        { title: 'Choose a density', description: 'Use Loose spacing for touch work or Compact spacing to fit more on a desk.' },
        { title: 'Set the appearance', description: 'Choose light, dark, or system appearance and select an accent preset.' },
        { title: 'Work with motion and focus', description: 'Keep visible keyboard focus and let reduced-motion preferences control animation.' },
      ],
      questions: [
        { question: 'Can each user choose a different density?', answer: 'Yes. Appearance and density are personal preferences.' },
        { question: 'Does the accent recolor stored data?', answer: 'No. Accent choices affect the interface presentation.' },
      ],
      relatedSlugs: ['visual-catalogs', 'fast-counter'],
    },
  },
  id: {
    'fast-counter': {
      steps: [
        { title: 'Saring antrean', description: 'Pilih Hari ini dan status pesanan untuk mempersempit daftar kasir.' },
        { title: 'Buka pesanan', description: 'Periksa item, total, dan kasir yang ditetapkan sebelum melakukan perubahan.' },
        { title: 'Selesaikan serah terima', description: 'Kasir dapat membayar atau membatalkan pesanan tertunda miliknya; pemilik dapat meninjau antrean.' },
      ],
      questions: [
        { question: 'Bisakah kasir mengubah semua pesanan?', answer: 'Tidak. Kasir hanya mengelola pesanan yang ditetapkan kepadanya dan tindakan status yang diizinkan.' },
        { question: 'Bisakah saya memakai tabel ringkas?', answer: 'Bisa. Tampilan Pesanan menyediakan kisi produk dan tabel ringkas.' },
      ],
      relatedSlugs: ['visual-catalogs', 'shift-reports'],
    },
    'multi-store': {
      steps: [
        { title: 'Pilih workspace', description: 'Administrator global memilih toko dari direktori workspace.' },
        { title: 'Pastikan toko aktif', description: 'Workspace aktif ditampilkan sebelum pekerjaan toko dilanjutkan.' },
        { title: 'Lanjutkan dengan akses terbaru', description: 'Data workspace dimuat ulang dan izin dievaluasi untuk toko yang dipilih.' },
      ],
      questions: [
        { question: 'Siapa yang dapat berpindah workspace?', answer: 'Pemilihan workspace hanya tersedia untuk akun ADMIN global.' },
        { question: 'Apakah pergantian toko mencampur data?', answer: 'Tidak. Pesanan, produk, laporan, dan penetapan peran tetap dibatasi oleh workspace.' },
      ],
      relatedSlugs: ['custom-access', 'shift-reports'],
    },
    'shift-reports': {
      steps: [
        { title: 'Pilih rentang tanggal', description: 'Gunakan Hari ini, minggu ini, bulan ini, 12 bulan terakhir, atau rentang khusus yang tersedia.' },
        { title: 'Baca total pembayaran dan pembatalan', description: 'Omzet selesai dan jumlah yang dibatalkan dirangkum secara terpisah.' },
        { title: 'Bandingkan kasir yang berwenang', description: 'Pemilik workspace dapat membandingkan hasil kasir; kasir melihat cakupan Hari ini miliknya.' },
      ],
      questions: [
        { question: 'Apakah pesanan yang dibatalkan masuk ke omzet?', answer: 'Tidak. Omzet pembayaran dan jumlah pembatalan ditampilkan terpisah.' },
        { question: 'Apakah dasbor mengonversi mata uang?', answer: 'Tidak. Nilai tersimpan diformat memakai mata uang dan lokal yang dipilih tanpa konversi.' },
      ],
      relatedSlugs: ['fast-counter', 'multi-store'],
    },
    'custom-access': {
      steps: [
        { title: 'Mulai dari peran workspace', description: 'Tinjau peran bawaan ADMIN, OWNER, dan CASHIER sebelum membuat peran khusus.' },
        { title: 'Berikan tindakan yang diperlukan', description: 'Pilih sumber daya dan tindakan untuk peran di workspace aktif.' },
        { title: 'Tinjau riwayat akses', description: 'Gunakan audit untuk melihat perubahan peran dan izin yang tercatat.' },
      ],
      questions: [
        { question: 'Bisakah peran khusus melebihi akses aktor?', answer: 'Tidak. Akses efektif dievaluasi dari aktor, workspace, penetapan, dan izin di batas tepercaya.' },
        { question: 'Apakah tombol tersembunyi menjadi pemeriksaan keamanan?', answer: 'Tidak. Store dan batas repository memvalidasi akses secara terpisah dari antarmuka.' },
      ],
      relatedSlugs: ['multi-store', 'shift-reports'],
    },
    'visual-catalogs': {
      steps: [
        { title: 'Atur kategori', description: 'Buat kategori sesuai workspace dengan ikon dan warna agar menu mudah dipindai.' },
        { title: 'Siapkan gambar produk', description: 'Pilih atau potong gambar dan simpan jalur gambar yang netral terhadap penyedia.' },
        { title: 'Pilih tampilan kerja', description: 'Gunakan kisi untuk menelusuri visual atau tabel ringkas untuk pengeditan padat.' },
      ],
      questions: [
        { question: 'Apakah kategori digunakan bersama antartoko?', answer: 'Tidak. Kategori produk terikat pada workspace aktif.' },
        { question: 'Bisakah staf berganti kisi dan tabel?', answer: 'Bisa. Katalog menyediakan tampilan visual dan ringkas untuk produk.' },
      ],
      relatedSlugs: ['fast-counter', 'cyber-ergonomics'],
    },
    'bilingual-ops': {
      steps: [
        { title: 'Pilih bahasa antarmuka', description: 'Ganti bahasa Inggris dan Indonesia dari kontrol bahasa.' },
        { title: 'Atur mata uang secara terpisah', description: 'Pilih IDR atau USD secara independen dari preferensi bahasa.' },
        { title: 'Selaraskan istilah toko', description: 'Administrator yang berwenang dapat mengelola katalog terjemahan workspace.' },
      ],
      questions: [
        { question: 'Apakah memilih bahasa Indonesia mengubah mata uang?', answer: 'Tidak. Preferensi bahasa dan mata uang berdiri sendiri.' },
        { question: 'Bisakah workspace mengubah terjemahan bawaan?', answer: 'Administrator global yang berwenang dapat membuat draft, menerbitkan, mereset, dan meninjau riwayat katalog workspace.' },
      ],
      relatedSlugs: ['cyber-ergonomics', 'custom-access'],
    },
    'cyber-ergonomics': {
      steps: [
        { title: 'Pilih kepadatan', description: 'Gunakan spasi Longgar untuk layar sentuh atau Ringkas untuk meja kerja.' },
        { title: 'Atur tampilan', description: 'Pilih tampilan terang, gelap, atau sistem dan tentukan preset aksen.' },
        { title: 'Gunakan gerak dan fokus', description: 'Jaga fokus keyboard tetap terlihat dan hormati preferensi pengurangan gerak.' },
      ],
      questions: [
        { question: 'Bisakah tiap pengguna memilih kepadatan berbeda?', answer: 'Bisa. Tampilan dan kepadatan adalah preferensi pribadi.' },
        { question: 'Apakah aksen mengubah data tersimpan?', answer: 'Tidak. Pilihan aksen hanya mengubah tampilan antarmuka.' },
      ],
      relatedSlugs: ['visual-catalogs', 'fast-counter'],
    },
  },
};

interface ArticleCopy {
  readonly slug: string;
  readonly title: string;
  readonly category: string;
  readonly date: string;
  readonly author: string;
  readonly readTime: string;
  readonly color: string;
  readonly intro: string;
  readonly sections: readonly { readonly heading: string; readonly body: string }[];
}

interface SupportStep {
  readonly title: string;
  readonly description: string;
}

interface SupportIssue {
  readonly question: string;
  readonly answer: string;
}

interface PrivacySection {
  readonly heading: string;
  readonly body: string;
}

const ARTICLES: Record<'en' | 'id', readonly ArticleCopy[]> = {
  en: [
    { slug: 'big-picture-checkout-ergonomics', title: 'Why Checkout Terminals Deserve Console-Grade Ergonomics', category: 'Design', author: 'Posisu Editorial', readTime: '5 min read', date: '26 November 2026', color: '#38BDF8', intro: 'A checkout screen is a tool used under pressure. Its layout should make the next action obvious, whether a cashier is standing at a touch display or working from a desk.', sections: [{ heading: 'Design for reach', body: 'Large, well-spaced controls reduce missed taps and help a team move through a busy queue. Loose density gives touch users room to work, while compact density keeps more information visible on a desk. Both modes should preserve a clear visual order so the primary action is easy to find.' }, { heading: 'Keep context visible', body: 'Orders, status, totals, and cashier assignment belong together. Clear grouping reduces the time spent scanning and makes handoffs easier to understand. A cashier should be able to confirm what is happening before making a permitted change.' }, { heading: 'Make the interface adaptable', body: 'A useful terminal responds to the store, device, and person using it. Theme, density, language, and keyboard focus support the workflow rather than decorate it. These preferences can improve comfort without changing the underlying order data.' }, { heading: 'Measure the right outcome', body: 'Ergonomics is about reducing avoidable effort, not promising a particular sales result. Teams can review queue patterns and feedback to see whether the layout fits their real counter. Small, reversible interface choices make that review practical.' }] },
    { slug: 'workspace-isolation-without-friction', title: 'Workspace Isolation Without Slowing Down the Front Desk', category: 'Architecture', author: 'Posisu Editorial', readTime: '6 min read', date: '26 November 2026', color: '#5EEAD4', intro: 'Multiple stores need clear data boundaries without turning everyday work into a maze of account switching.', sections: [{ heading: 'Scope every operation', body: 'Orders, products, reports, and permissions are evaluated within the active workspace. The workspace is part of the context for each store-scoped operation. Changing stores refreshes the context used by the console.' }, { heading: 'Keep roles understandable', body: 'Built-in roles cover common responsibilities, while workspace grants can describe more specific access needs. A cashier can focus on assigned work, while authorized owners review broader workspace activity. Effective access still depends on the actor and the selected workspace.' }, { heading: 'Make transitions visible', body: 'A clear active-workspace label and refreshed data help staff know where they are working before taking action. Confirmation matters because the same person may have different responsibilities in different stores. Familiar navigation should not hide that change in scope.' }, { heading: 'Build for safe growth', body: 'Adding a workspace should not require combining its records with another store. Separate scope makes it easier to review products, orders, and reports in the right context. Administrators can move between workspaces while each one keeps its own operational data.' }] },
    { slug: 'designing-with-semantic-tokens', title: 'Live Re-Skinning With Semantic CSS Seed Tokens', category: 'Engineering', author: 'Posisu Editorial', readTime: '4 min read', date: '26 November 2026', color: '#A78BFA', intro: 'A theme system works best when components respond to meaning instead of carrying their own scattered color values.', sections: [{ heading: 'Use semantic roles', body: 'Shared tokens represent success, information, warnings, and destructive actions. Components can then follow the chosen palette consistently. A semantic role describes what a color communicates instead of tying it to one screen.' }, { heading: 'Preserve contrast', body: 'Runtime theme changes still need readable text, visible focus, and clear status differences in every supported appearance. Testing the token combinations together helps prevent one surface from becoming hard to read. Focus indicators remain visible when a person moves through the interface with a keyboard.' }, { heading: 'Keep choices reversible', body: 'A person can change appearance preferences without rebuilding the application or changing stored business data. This separation keeps visual customization low risk and easy to adjust. Users can return to a familiar appearance whenever their environment changes.' }, { heading: 'Treat tokens as a shared contract', body: 'When components use the same semantic roles, a palette can evolve without rewriting every feature. New controls inherit the intended meaning when they use the established tokens. That consistency makes future interface work easier to review.' }] },
  ],
  id: [
    { slug: 'big-picture-checkout-ergonomics', title: 'Mengapa Terminal Kasir Perlu Ergonomi Kelas Konsol', category: 'Desain', author: 'Editorial Posisu', readTime: '5 menit baca', date: '26 November 2026', color: '#38BDF8', intro: 'Layar kasir adalah alat yang digunakan dalam situasi sibuk. Tata letaknya harus membuat tindakan berikutnya jelas, baik di layar sentuh maupun meja kerja.', sections: [{ heading: 'Rancang agar mudah dijangkau', body: 'Kontrol yang besar dan berjarak baik mengurangi salah sentuh. Mode longgar memberi ruang untuk layar sentuh, sedangkan mode ringkas menampilkan lebih banyak informasi di meja kerja. Keduanya perlu menjaga urutan visual agar tindakan utama mudah ditemukan.' }, { heading: 'Jaga konteks tetap terlihat', body: 'Pesanan, status, total, dan kasir sebaiknya tampil berdekatan. Pengelompokan yang jelas mengurangi waktu untuk memindai antrean dan membantu pergantian tugas. Kasir dapat memastikan konteks sebelum melakukan perubahan yang diizinkan.' }, { heading: 'Buat antarmuka mudah disesuaikan', body: 'Terminal yang baik menyesuaikan toko, perangkat, dan orang yang menggunakannya. Tema, kepadatan, bahasa, dan fokus keyboard mendukung alur kerja, bukan sekadar hiasan. Preferensi ini meningkatkan kenyamanan tanpa mengubah data pesanan.' }, { heading: 'Nilai hasil yang tepat', body: 'Ergonomi bertujuan mengurangi usaha yang tidak perlu, bukan menjanjikan hasil penjualan tertentu. Tim dapat meninjau pola antrean dan masukan untuk melihat apakah tata letaknya cocok. Pilihan antarmuka yang mudah diubah membuat evaluasi lebih praktis.' }] },
    { slug: 'workspace-isolation-without-friction', title: 'Isolasi Workspace Tanpa Memperlambat Meja Kasir', category: 'Arsitektur', author: 'Editorial Posisu', readTime: '6 menit baca', date: '26 November 2026', color: '#5EEAD4', intro: 'Beberapa toko membutuhkan batas data yang jelas tanpa membuat pekerjaan sehari-hari terasa rumit.', sections: [{ heading: 'Batasi setiap operasi', body: 'Pesanan, produk, laporan, dan izin dievaluasi dalam workspace aktif. Workspace menjadi bagian dari konteks setiap operasi toko. Saat toko berganti, konteks yang digunakan konsol ikut diperbarui.' }, { heading: 'Buat peran mudah dipahami', body: 'Peran bawaan mencakup kebutuhan umum, sedangkan izin workspace dapat mengatur akses yang lebih khusus. Kasir dapat fokus pada pekerjaan yang ditetapkan, sementara pemilik yang berwenang meninjau aktivitas toko lebih luas. Akses efektif tetap bergantung pada aktor dan workspace yang dipilih.' }, { heading: 'Tampilkan pergantian konteks', body: 'Label workspace aktif dan data yang diperbarui membantu staf mengetahui lokasi kerja sebelum bertindak. Konfirmasi ini penting karena orang yang sama dapat memiliki tanggung jawab berbeda di tiap toko. Navigasi yang familier tidak seharusnya menyembunyikan perubahan cakupan.' }, { heading: 'Siapkan pertumbuhan yang aman', body: 'Menambahkan workspace tidak harus berarti menggabungkan catatan tokonya dengan toko lain. Cakupan terpisah membantu meninjau produk, pesanan, dan laporan dalam konteks yang benar. Administrator dapat berpindah workspace sementara masing-masing toko tetap memiliki data operasional sendiri.' }] },
    { slug: 'designing-with-semantic-tokens', title: 'Perubahan Tema Langsung dengan Token Semantik', category: 'Teknik', author: 'Editorial Posisu', readTime: '4 menit baca', date: '26 November 2026', color: '#A78BFA', intro: 'Sistem tema bekerja baik saat komponen mengikuti makna warna, bukan menyimpan nilai warna yang tersebar.', sections: [{ heading: 'Gunakan peran semantik', body: 'Token bersama mewakili sukses, informasi, peringatan, dan tindakan berbahaya agar komponen mengikuti palet yang dipilih. Peran semantik menjelaskan pesan warna, bukan hanya mengikatnya ke satu layar.' }, { heading: 'Jaga kontras', body: 'Perubahan tema tetap perlu menjaga teks terbaca, fokus terlihat, dan status mudah dibedakan. Pengujian kombinasi token membantu mencegah permukaan menjadi sulit dibaca. Indikator fokus tetap terlihat saat pengguna menavigasi dengan keyboard.' }, { heading: 'Pastikan pilihan mudah diubah', body: 'Pengguna dapat mengubah tampilan tanpa membangun ulang aplikasi atau mengubah data bisnis. Pemisahan ini membuat penyesuaian visual mudah dan aman untuk dicoba. Tampilan yang familier dapat dipilih kembali saat lingkungan berubah.' }, { heading: 'Jadikan token sebagai kontrak bersama', body: 'Ketika komponen memakai peran semantik yang sama, palet dapat berkembang tanpa menulis ulang setiap fitur. Kontrol baru mewarisi makna yang diharapkan saat menggunakan token yang tersedia. Konsistensi ini memudahkan peninjauan perubahan antarmuka.' }] },
  ],
};

@Component({
  selector: 'pos-landing-editorial-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LandingJournalCard, LandingUseCaseVisualStage],
  templateUrl: './landing-editorial-page.html',
})
export class LandingEditorialPage {
  readonly page = input.required<LandingPageKind>();
  readonly slug = input<string>('');
  protected readonly store = inject(LandingContentStore);
  protected readonly article = computed(() => ARTICLES[this.store.locale()].find((post) => post.slug === this.slug()));
  protected readonly isId = computed(() => this.store.locale() === 'id');
  protected readonly useCaseItem = computed(() => {
    const slug = LandingUseCaseSlugSchema.safeParse(this.slug());
    if (!slug.success) return undefined;
    return this.store.useCases().items.find((candidate) => candidate.slug === slug.data);
  });
  protected readonly useCase = computed(() => {
    const item = this.useCaseItem();
    if (!item) return undefined;
    const slug = item.slug;

    const detail = LandingUseCaseStorySchema.safeParse({
      slug,
      title: item.title,
      summary: item.description,
      accentHex: item.accentHex,
      ...USE_CASE_DETAILS[this.store.locale()][slug],
    });
    return detail.success ? detail.data : undefined;
  });
  protected readonly relatedUseCases = computed(() => {
    const relatedSlugs = this.useCase()?.relatedSlugs ?? [];
    return this.store.useCases().items.filter((item) => relatedSlugs.includes(item.slug));
  });
  protected readonly supportSteps = computed<readonly SupportStep[]>(() => this.isId()
    ? [
      { title: 'Siapkan workspace', description: 'ADMIN global dapat membuat workspace dari menu Workspaces dan mengundang OWNER pertama. Jika toko Anda sudah terdaftar, lanjutkan memakai workspace yang diberikan.' },
      { title: 'Aktifkan akun dan masuk', description: 'Untuk akun baru, pilih Aktivasi akun dan gunakan kode sekali pakai dari ADMIN atau OWNER untuk membuat PIN enam digit. Jika sudah aktif, masuk dengan handle atau email dan PIN.' },
      { title: 'Siapkan katalog toko', description: 'Pengguna yang berwenang dapat mengatur kategori, produk, harga, dan gambar. Perubahan katalog berlaku untuk workspace yang sedang dipilih.' },
      { title: 'Kelola pesanan dan laporan', description: 'Buat pesanan, lalu gunakan tindakan yang tersedia untuk peran Anda. Atur rentang tanggal laporan dan pastikan workspace aktif sudah benar.' },
    ]
    : [
      { title: 'Set up a workspace', description: 'A global ADMIN can create a workspace from Workspaces and invite its first OWNER. If your store is already set up, continue with the workspace you were given.' },
      { title: 'Activate an account and sign in', description: 'For a new account, choose Activate account and use the one-time code from an ADMIN or OWNER to set a six-digit PIN. If your account is active, sign in with its handle or email and PIN.' },
      { title: 'Set up the store catalog', description: 'Authorized users can manage categories, products, prices, and images. Catalog changes belong to the currently selected workspace.' },
      { title: 'Manage orders and reports', description: 'Create orders, then use the actions available to your role. Set a report date range and confirm the active workspace before reviewing results.' },
    ]);
  protected readonly supportIssues = computed<readonly SupportIssue[]>(() => this.isId()
    ? [
      { question: 'Kode aktivasi kedaluwarsa atau sudah dipakai?', answer: 'Kode hanya berlaku 24 jam dan dapat digunakan sekali. Minta ADMIN atau OWNER menerbitkan ulang kode untuk akun yang masih menunggu aktivasi.' },
      { question: 'Tidak bisa masuk atau PIN ditolak?', answer: 'Pastikan handle atau email dan PIN enam digit benar. Lima percobaan PIN yang salah memicu jeda lima menit. Akun yang menunggu aktivasi atau ditangguhkan tidak dapat masuk; administrator dapat mengaktifkan kembali akun atau memulai reset PIN.' },
      { question: 'Workspace atau data tidak terlihat?', answer: 'Periksa workspace aktif, status pesanan, dan rentang tanggal. Data dibatasi oleh workspace dan izin peran; minta pemilik workspace memeriksa penetapan akses jika masih tidak sesuai.' },
      { question: 'Gambar katalog tidak tersedia?', answer: 'Mode mock menyimpan berkas gambar di penyimpanan browser lokal. Jika data browser dibersihkan atau gambar hilang, pengguna dengan izin pengelolaan gambar perlu mengunggahnya kembali.' },
    ]
    : [
      { question: 'Did an activation code expire or get used already?', answer: 'Codes work once and expire after 24 hours. Ask an ADMIN or OWNER to issue a replacement for an account that is still pending activation.' },
      { question: 'Can’t sign in or is the PIN rejected?', answer: 'Check the handle or email and exact six-digit PIN. Five incorrect PIN attempts start a five-minute cooldown. Pending or suspended accounts cannot sign in; an administrator can restore the account or start a PIN reset.' },
      { question: 'Is a workspace or its data missing?', answer: 'Check the active workspace, order status, and date range. Data is scoped by workspace and role grants; ask the workspace owner to review access assignments if it still looks wrong.' },
      { question: 'Is a catalog image unavailable?', answer: 'Mock mode keeps image files in this browser’s local storage. If browser data is cleared or an image is missing, a user with image-management access needs to upload it again.' },
    ]);
  protected readonly privacySections = computed<readonly PrivacySection[]>(() => this.isId()
    ? [
      { heading: 'Data operasional dalam demo', body: 'Konsol mock memuat workspace, profil pengguna, peran dan izin, katalog produk, kategori, gambar, pesanan, pembayaran demo, laporan, serta riwayat audit. Data dan tindakan dibatasi berdasarkan workspace aktif dan akses akun.' },
      { heading: 'Penyimpanan di browser', body: 'Database mock berjalan di browser dan tidak disimpan setelah muat ulang secara default. Opsi persistDb dapat menyimpan snapshot database ke localStorage. Preferensi pengguna, pilihan bahasa, status sesi tertentu, katalog terjemahan mock, dan aset gambar juga dapat menggunakan localStorage; halaman landing menyimpan bahasa pilihan dan penanda sesi pengenalan di browser.' },
      { heading: 'Kredensial akun', body: 'PIN tidak ditampilkan kembali dan disimpan sebagai hash bersalt. Kode aktivasi hanya ditampilkan sekali dan bentuk tersimpannya juga hash bersalt. Penyimpanan pengenal pengguna untuk memulihkan sesi tidak mencakup PIN atau hash PIN.' },
      { heading: 'Batas cakupan kebijakan ini', body: 'Konfigurasi aplikasi saat ini menggunakan penyedia data mock untuk pengembangan dan demonstrasi, bukan layanan produksi. Perilaku penyimpanan, pemrosesan, cadangan, dan penghapusan pada penyedia hosted atau integrasi mendatang perlu dijelaskan dalam kebijakan tersendiri sebelum digunakan.' },
    ]
    : [
      { heading: 'Operational data in the demo', body: 'The mock console contains workspaces, user profiles, roles and grants, product catalogs, categories, images, orders, demo payment records, reports, and audit history. Data and actions are scoped to the active workspace and account access.' },
      { heading: 'Storage in the browser', body: 'The mock database runs in the browser and is not persisted across reloads by default. The persistDb option can save a database snapshot to localStorage. User preferences, language selection, certain session state, mock translation catalogs, and image assets may also use localStorage; the landing page stores its language choice and an intro-seen marker in browser storage.' },
      { heading: 'Account credentials', body: 'PINs are not shown again and are stored as salted hashes. Activation codes are shown once and their stored form is also a salted hash. The stored user identifier used to restore a session does not include a PIN or PIN hash.' },
      { heading: 'Scope of this information', body: 'The current application configuration uses a mock data provider for development and demonstration, not a production service. Storage, processing, backup, and deletion behavior for any hosted provider or future integration needs its own policy before use.' },
    ]);
}
