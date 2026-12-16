export const PANDUAN_MAPEL_SOURCE_URL = 'https://kurikulum.kemendikdasmen.go.id/panduan-mapel';
export const PANDUAN_MAPEL_REGULATION =
  'Keputusan Kepala BSKAP Kemendikdasmen No. 046/H/KR/2025 & Panduan Mata Pelajaran (Pembelajaran Mendalam)';

export interface PanduanElementRef {
  element: string;
  scopeSummary: string;
}

export interface PanduanPhaseDetail {
  officialCpByElement: { element: string; description: string }[];
  essentialTopics: string[];
  officialAtpOutline: string[];
  pedagogicalNotes: string;
}

export interface PanduanMapelEntry {
  id: string;
  subject: string;
  aliases: string[];
  jenjangLabel: string;
  phases: string[];
  jpPerYearHint: string;
  sourceUrl: string;
  documentUrl?: string;
  documentTitle?: string;
  regulation: string;
  elements: PanduanElementRef[];
  atpProgressionNotes: string;
  phaseDetails?: Record<string, PanduanPhaseDetail>;
}

export const PHASE_GRADE_LEVELS: Record<string, string[]> = {
  'Fase Fondasi': ['PAUD / TK-A', 'PAUD / TK-B'],
  'Fase A': ['Kelas I', 'Kelas II'],
  'Fase B': ['Kelas III', 'Kelas IV'],
  'Fase C': ['Kelas V', 'Kelas VI'],
  'Fase D': ['Kelas VII', 'Kelas VIII', 'Kelas IX'],
  'Fase E': ['Kelas X'],
  'Fase F': ['Kelas XI', 'Kelas XII'],
};

export function getGradeLevelsForPhase(phase: string): string[] {
  return PHASE_GRADE_LEVELS[phase] || ['Kelas VII', 'Kelas VIII', 'Kelas IX'];
}

export const PANDUAN_MAPEL_DATABASE: PanduanMapelEntry[] = [
  {
    id: 'panduan-paud-fondasi',
    subject: 'PAUD / Fase Fondasi',
    aliases: ['paud', 'tk', 'fondasi', 'ra', 'pendidikan anak usia dini'],
    jenjangLabel: 'PAUD / TK / RA',
    phases: ['Fase Fondasi'],
    jpPerYearHint: '900 menit/minggu (usia 4–6 tahun) berbasis bermain bermakna',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Nilai Agama dan Budi Pekerti',
        scopeSummary:
          'Mengenal ajaran agama/kepercayaan, praktik ibadah harian, perilaku baik, menjaga kebersihan diri, dan menyayangi makhluk hidup serta alam.',
      },
      {
        element: 'Jati Diri',
        scopeSummary:
          'Mengenali dan mengelola emosi, membangun kemandirian, identitas diri/budaya, kesadaran sosial, serta koordinasi motorik kasar dan halus.',
      },
      {
        element: 'Dasar-Dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni',
        scopeSummary:
          'Kemampuan menyimak, mengungkapkan gagasan, pramembaca-menulis, membilang dan pola sederhana, eksplorasi sains, teknologi sederhana, serta ekspresi seni.',
      },
    ],
    atpProgressionNotes:
      'Disusun bertahap dari pengenalan diri & pembiasaan (TK-A) ke kemandirian, kolaborasi, dan kesiapan transisi ke SD (TK-B) melalui pembelajaran berbasis bermain.',
  },
  {
    id: 'panduan-pendidikan-pancasila',
    subject: 'Pendidikan Pancasila',
    aliases: ['pancasila', 'ppkn', 'pkn', 'pendidikan kewarganegaraan'],
    jenjangLabel: 'SD/MI · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '72 JP/tahun (Fase D–F) · 144 JP/tahun (Fase A–C)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pancasila',
        scopeSummary:
          'Memahami sejarah perumusan, makna sila-sila Pancasila sebagai dasar negara, pandangan hidup, dan ideologi bangsa serta pengamalannya.',
      },
      {
        element: 'Undang-Undang Dasar Negara Republik Indonesia Tahun 1945',
        scopeSummary:
          'Mengenal aturan/norma, hak dan kewajiban warga negara, konstitusi, tata urutan peraturan perundang-undangan, serta praktik demokrasi konstitusional.',
      },
      {
        element: 'Bhinneka Tunggal Ika',
        scopeSummary:
          'Menghargai keberagaman suku, agama, ras, budaya, dan gender; membangun toleransi, gotong royong, dan harmoni dalam masyarakat majemuk.',
      },
      {
        element: 'Negara Kesatuan Republik Indonesia',
        scopeSummary:
          'Mengenal wilayah negara, sistem pemerintahan daerah dan pusat, bela negara, kedaulatan NKRI, serta peran Indonesia di kancah global.',
      },
    ],
    atpProgressionNotes:
      'Urutan ATP bergerak dari konteks diri, keluarga, dan sekolah di kelas awal menuju isu masyarakat, tata negara, dan kewarganegaraan global.',
  },
  {
    id: 'panduan-bahasa-indonesia',
    subject: 'Bahasa Indonesia',
    aliases: ['bindo', 'b. indonesia', 'bahasa indo', 'literasi indonesia'],
    jenjangLabel: 'SD/MI · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '180–252 JP/tahun (SD) · 180 JP/tahun (SMP) · 108–144 JP/tahun (SMA/SMK)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Menyimak',
        scopeSummary:
          'Memahami, menganalisis, dan mengevaluasi informasi serta pesan dari teks aural (dibacakan/didengar) dan audiovisual berbagai genre.',
      },
      {
        element: 'Membaca dan Memirsa',
        scopeSummary:
          'Memahami, memaknai, menafsirkan, dan merefleksi teks tulis, visual, dan multimodal secara kritis sesuai tujuan membaca.',
      },
      {
        element: 'Berbicara dan Mempresentasikan',
        scopeSummary:
          'Menyampaikan gagasan, tanggapan, argumen, dan presentasi lisan secara santun, runtut, efektif, dan kontekstual dalam diskusi maupun monolog.',
      },
      {
        element: 'Menulis',
        scopeSummary:
          'Menuangkan gagasan, pengalaman, hasil observasi, dan argumentasi ke dalam beragam tipe teks multimodal sesuai struktur dan kaidah kebahasaan.',
      },
    ],
    atpProgressionNotes:
      'Pembelajaran berbasis genre/teks multimodal: dimulai dari teks deskripsi/narasi sederhana menuju teks eksposisi, laporan hasil observasi, berita, persuasi, dan karya ilmiah.',
  },
  {
    id: 'panduan-matematika',
    subject: 'Matematika',
    aliases: ['mtk', 'math', 'matematika lanjut', 'matematika tingkat lanjut'],
    jenjangLabel: 'SD/MI · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '144–180 JP/tahun (SD/SMP) · 108–144 JP/tahun (SMA/SMK)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Bilangan',
        scopeSummary:
          'Intuisi bilangan, bilangan cacah, bulat, rasional, irasional, berpangkat, akar, aritmetika sosial, rasio/proporsi, dan barisan/deret.',
      },
      {
        element: 'Aljabar',
        scopeSummary:
          'Pola bilangan dan generalisasi, bentuk aljabar, persamaan/pertidaksamaan linear & kuadrat, sistem persamaan, relasi, dan fungsi.',
      },
      {
        element: 'Pengukuran',
        scopeSummary:
          'Besaran panjang, berat, waktu, keliling, luas, volume, kecepatan/debit, luas permukaan bangun ruang, serta satuan baku dan tak baku.',
      },
      {
        element: 'Geometri',
        scopeSummary:
          'Bangun datar, sudut dan garis sejajar, kesebangunan/kekongruenan, teorema Pythagoras, lingkaran, bangun ruang, dan transformasi geometri.',
      },
      {
        element: 'Analisis Data dan Peluang',
        scopeSummary:
          'Pengumpulan dan penyajian data (tabel, diagram), ukuran pemusatan dan penyebaran data, serta peluang empirik dan teoretik.',
      },
    ],
    atpProgressionNotes:
      'ATP disusun spiral dan bertahap: penguatan konsep Bilangan & Pengukuran lebih dulu sebelum pemodelan Aljabar, Geometri analitis, serta Statistika/Peluang.',
  },
  {
    id: 'panduan-bahasa-inggris',
    subject: 'Bahasa Inggris',
    aliases: ['english', 'b. inggris', 'bing'],
    jenjangLabel: 'SD/MI (Opsional/Wajib bertahap) · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '72 JP/tahun (SD) · 108 JP/tahun (SMP/SMA/SMK)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Menyimak – Berbicara (Listening – Speaking)',
        scopeSummary:
          'Memahami dan merespons interaksi lisan transaksional maupun interpersonal serta mengomunikasikan gagasan dalam konteks sehari-hari dan akademik.',
      },
      {
        element: 'Membaca – Memirsa (Reading – Viewing)',
        scopeSummary:
          'Memahami, menganalisis, dan mengevaluasi berbagai jenis teks tulis, visual, dan multimodal berbahasa Inggris sesuai jenjang CEFR.',
      },
      {
        element: 'Menulis – Mempresentasikan (Writing – Presenting)',
        scopeSummary:
          'Merancang dan memproduksi teks tulis serta presentasi multimodal terstruktur dengan kosakata, tata bahasa, dan koherensi yang tepat.',
      },
    ],
    atpProgressionNotes:
      'Menggunakan pendekatan berbasis teks (genre-based approach) dan multimodal: bergerak dari teks deskriptif/recount sederhana menuju procedure, narrative, report, dan analytical exposition.',
  },
  {
    id: 'panduan-ipas',
    subject: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    aliases: ['ipas', 'ilmu pengetahuan alam dan sosial'],
    jenjangLabel: 'SD/MI (Fase B & C)',
    phases: ['Fase B', 'Fase C'],
    jpPerYearHint: '180 JP/tahun (Kelas III–VI SD/MI)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman IPAS (Sains dan Sosial)',
        scopeSummary:
          'Pemahaman terpadu mengenai makhluk hidup dan ekosistem, wujud zat dan energi, bumi dan antariksa, serta bentang alam, budaya, sejarah, dan ekonomi lokal.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Mengamati, mempertanyakan dan memprediksi, merencanakan dan melakukan penyelidikan, memproses dan menganalisis data, mengevaluasi/refleksi, serta mengomunikasikan hasil.',
      },
    ],
    atpProgressionNotes:
      'Mengintegrasikan Pemahaman IPAS dengan Keterampilan Proses inkuiri dimulai dari lingkungan terdekat (diri, rumah, sekolah) menuju skala daerah, nasional, dan global.',
  },
  {
    id: 'panduan-ipa',
    subject: 'Ilmu Pengetahuan Alam (IPA)',
    aliases: ['ipa', 'sains', 'ilmu pengetahuan alam'],
    jenjangLabel: 'SMP/MTs (Fase D) · SMA/MA (Fase E)',
    phases: ['Fase D', 'Fase E'],
    jpPerYearHint: '144 JP/tahun (SMP) · 216 JP/tahun (IPA Terpadu SMA Fase E)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman IPA',
        scopeSummary:
          'Hakikat ilmu sains dan pengukuran, zat dan perubahannya, makhluk hidup dan sistem organisasi kehidupan, energi/gerak/gaya, listrik-magnet, serta bumi dan tata surya.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Mengamati, mempertanyakan dan memprediksi, merencanakan serta melakukan penyelidikan ilmiah, mengolah/menganalisis data, mengevaluasi dan merefleksi, serta mengomunikasikan hasil.',
      },
    ],
    atpProgressionNotes:
      'Setiap TP memadukan konsep Pemahaman IPA dengan minimal satu keterampilan proses saintifik, berurutan dari pengukuran & klasifikasi zat (Kelas VII) menuju sistem tubuh, gelombang, listrik, dan pewarisan sifat (Kelas VIII–IX).',
  },
  {
    id: 'panduan-ips',
    subject: 'Ilmu Pengetahuan Sosial (IPS)',
    aliases: ['ips', 'ilmu pengetahuan sosial', 'ips terpadu'],
    jenjangLabel: 'SMP/MTs/Paket B (Fase D) · SMA/SMK/MA/Paket C (Fase E)',
    phases: ['Fase D', 'Fase E'],
    jpPerYearHint:
      '108–144 JP/tahun (Fase D SMP: 3–4 JP/minggu) · 216 JP/tahun (Fase E SMA Kelas X: 6 JP/minggu)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    documentUrl: '/assets/aistudio/12._Final_Panduan_Mata_Pelajaran_IPS_12_09_2025_Revisi_3_59223ec9.pdf',
    documentTitle: 'Panduan Mata Pelajaran IPS Fase D & E (BSKAP Kemendikdasmen, 2025 Revisi 3)',
    regulation:
      'Panduan Mata Pelajaran IPS Fase D dan E (BSKAP Kemendikdasmen, 2025 Revisi 3) & Keputusan Kepala BSKAP No. 046/H/KR/2025',
    elements: [
      {
        element: 'Pemahaman Konsep',
        scopeSummary:
          'Fase D: keberagaman geografis Indonesia, konektivitas antarruang & SDA, aktivitas manusia, perubahan iklim & adaptasi/mitigasi bencana menunjang SDGs, kebutuhan & kegiatan ekonomi, pasar/harga/lembaga keuangan, perdagangan internasional, ekonomi era digital, potensi Indonesia negara maju, interaksi & lembaga sosial, perubahan sistem sosial budaya & integrasi bangsa, konsep dasar sejarah, sejarah lokal/toponimi, asal-usul nenek moyang & jalur rempah Nusantara. Fase E: konsep dasar & penelitian sejarah (Hindu-Buddha hingga Islam), geografi fisik & teknologi geospasial (peta, penginderaan jauh, SIG), hakikat ilmu ekonomi, produk keuangan bank/nonbank, risiko & laporan keuangan pribadi, fungsi sosiologi, status/peran & gejala sosial, serta masyarakat multikultural.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Satu kesatuan utuh dengan Pemahaman Konsep (tidak diturunkan menjadi Tujuan Pembelajaran terpisah): mengamati fenomena ruang & waktu sistematis, menanya/merumuskan pertanyaan mandiri, mengumpulkan informasi sumber primer/sekunder & observasi kolaboratif, mengolah informasi, menguji/menerapkan via simulasi/studi kasus, mengevaluasi/merefleksi & menarik simpulan, mengomunikasikan media digital/nondigital, dan menyusun rencana tindak lanjut kolaboratif.',
      },
    ],
    atpProgressionNotes:
      'Sesuai Panduan Mapel IPS Revisi 3 (2025), Pemahaman Konsep dan Keterampilan Proses merupakan satu kesatuan utuh sehingga Tujuan Pembelajaran diturunkan dari Pemahaman Konsep dengan mengintegrasikan Keterampilan Proses dan berjenjang sesuai Taksonomi SOLO (Unistructural -> Multistructural -> Relational -> Extended Abstract). Fase D memuat 19 alur utama (Kelas VII: kondisi geografis, konektivitas/SDA, perubahan iklim, kegiatan ekonomi, interaksi/lembaga/dinamika sosial, konsep sejarah, sejarah lokal/toponimi; Kelas VIII: potensi bencana, dampak & adaptasi perubahan iklim, pasar/harga/lembaga keuangan, perdagangan internasional, masyarakat majemuk, peristiwa lokal-global; Kelas IX: mitigasi bencana & SDGs, ekonomi era digital, potensi negara maju, integrasi bangsa, asal-usul nenek moyang & jalur rempah). Fase E Kelas X memuat 11 alur utama terpadu rumpun Geografi, Ekonomi, Sosiologi, dan Sejarah.',
    phaseDetails: {
      'Fase D': {
        officialCpByElement: [
          {
            element: 'Pemahaman Konsep',
            description:
              'Pada akhir Fase D, murid memiliki kemampuan menjelaskan keberagaman kondisi geografis Indonesia, konektivitas antarruang terhadap upaya pemanfaatan dan pelestarian potensi sumber daya alam, faktor aktivitas manusia terhadap perubahan iklim dan potensi bencana alam; memprediksi dampak perubahan iklim terhadap kehidupan ekonomi, sosial, budaya masyarakat serta merefleksikan pola adaptasi terhadap perubahan iklim dan upaya mitigasi bencana untuk menunjang sustainable development goals (SDGs) dalam konteks lokal, regional, dan global; mengidentifikasi upaya masyarakat dalam memenuhi kebutuhannya melalui kegiatan ekonomi, harga, pasar, lembaga keuangan, perdagangan internasional, peran masyarakat dan negara dalam mendorong pertumbuhan ekonomi di era digital, serta potensi Indonesia menjadi negara maju; mengelaborasi proses interaksi sosial, lembaga sosial, dinamika sosial dan perubahan sistem sosial budaya dalam masyarakat yang majemuk untuk mewujudkan integrasi bangsa dengan prinsip kebhinekaan; dan menjelaskan konsep dasar ilmu sejarah yaitu manusia, ruang, waktu, kronologi, perubahan; menganalisis keterhubungan antara masa lampau, masa kini, dan masa yang akan datang ketika mempelajari sejarah lokal dan toponimi wilayah serta berbagai peristiwa atau kejadian penting dalam lingkup lokal, nasional dan global terkait asal-usul nenek moyang bangsa Indonesia dan jalur rempah nusantara.',
          },
          {
            element: 'Keterampilan Proses',
            description:
              'Pada akhir Fase D, murid memiliki kemampuan menerapkan pemahaman konsep melalui pendekatan keterampilan proses dengan cara mengamati fenomena dan peristiwa secara sistematis dengan menggunakan pancaindra serta menemukan persamaan dan perbedaannya; menanya dengan panduan pendidik, mengajukan pertanyaan untuk menggali dan klarifikasi informasi, serta mencari tahu penyebab dan memprediksinya; mengumpulkan informasi secara berkolaborasi, merencanakan dan melakukan penyelidikan, mengumpulkan informasi dengan sumber primer, dan mendokumentasikannya; berkolaborasi, mengolah informasi yang relevan serta memprioritaskan beberapa gagasan tertentu; menguji dan menerapkan konsep melalui eksperimen, simulasi, studi kasus, atau situasi nyata untuk memperkuat pemahaman dan keterampilan; mengevaluasi dan merefleksi serta melakukan perbaikan untuk menarik simpulan hasil penyelidikan dengan tepat; mengomunikasikan dan menyajikan hasil penyelidikan dengan menggunakan media informasi yang tepat; dan menyusun rencana tidak lanjut dari hasil penyelidikan yang telah dihasilkan secara kolaboratif.',
          },
        ],
        essentialTopics: [
          'Keberagaman kondisi geografis Indonesia',
          'Konektivitas antarruang dan pemanfaatan potensi SDA serta perubahan iklim',
          'Potensi bencana alam, adaptasi perubahan iklim, dan mitigasi bencana menunjang SDGs',
          'Upaya pemenuhan kebutuhan dan kegiatan ekonomi masyarakat',
          'Harga, pasar, dan lembaga keuangan',
          'Perdagangan internasional dan pertumbuhan ekonomi di era digital',
          'Potensi Indonesia menjadi negara maju',
          'Proses interaksi sosial dan lembaga sosial',
          'Dinamika sosial dan perubahan sistem sosial budaya dalam masyarakat majemuk',
          'Integrasi bangsa dengan prinsip kebhinekaan',
          'Konsep dasar ilmu sejarah (manusia, ruang, waktu, kronologi, perubahan)',
          'Sejarah lokal dan toponimi wilayah',
          'Peristiwa atau kejadian penting dalam lingkup lokal, nasional, dan global',
          'Asal-usul nenek moyang bangsa Indonesia dan jalur rempah Nusantara',
        ],
        officialAtpOutline: [
          '[Kelas VII] Menjelaskan keberagaman kondisi geografis Indonesia',
          '[Kelas VII] Menjelaskan konektivitas antarruang terhadap upaya pemanfaatan dan pelestarian potensi sumber daya alam',
          '[Kelas VII] Menjelaskan faktor aktivitas manusia terhadap perubahan iklim',
          '[Kelas VII] Mengidentifikasi upaya masyarakat dalam memenuhi kebutuhannya melalui kegiatan ekonomi',
          '[Kelas VII] Mengelaborasi proses interaksi sosial, lembaga sosial, dinamika sosial',
          '[Kelas VII] Menjelaskan konsep dasar ilmu sejarah yaitu manusia, ruang, waktu, kronologi, perubahan',
          '[Kelas VII] Menganalisis keterhubungan antara masa lampau, masa kini, dan masa yang akan datang ketika mempelajari sejarah lokal dan toponimi wilayah',
          '[Kelas VIII] Menjelaskan potensi bencana alam di Indonesia',
          '[Kelas VIII] Memprediksi dampak perubahan iklim terhadap kehidupan ekonomi, sosial, budaya masyarakat',
          '[Kelas VIII] Merefleksikan pola adaptasi terhadap perubahan iklim',
          '[Kelas VIII] Mengidentifikasi konsep pasar, harga, dan lembaga keuangan',
          '[Kelas VIII] Menganalisis perdagangan internasional',
          '[Kelas VIII] Mengolah informasi perubahan sistem sosial budaya dalam masyarakat yang majemuk',
          '[Kelas VIII] Mengolah informasi berbagai peristiwa atau kejadian penting dalam lingkup lokal, nasional, dan global',
          '[Kelas IX] Merefleksikan upaya mitigasi bencana untuk menunjang sustainable development goals (SDGs) dalam konteks lokal, regional, dan global',
          '[Kelas IX] Mengidentifikasi peran masyarakat dan negara dalam mendorong pertumbuhan ekonomi di era digital',
          '[Kelas IX] Menganalisis potensi Indonesia menjadi negara maju',
          '[Kelas IX] Mewujudkan integrasi bangsa dengan prinsip kebhinekaan',
          '[Kelas IX] Mengidentifikasi asal-usul nenek moyang bangsa Indonesia dan jalur rempah Nusantara',
        ],
        pedagogicalNotes:
          'Pedoman IPS Fase D (Panduan 2025 hlm. 10, 68–78, 85–88): Pemahaman Konsep dan Keterampilan Proses merupakan satu kesatuan utuh dan Keterampilan Proses tidak diturunkan menjadi Tujuan Pembelajaran terpisah, melainkan diintegrasikan ke pengalaman belajar dan asesmen. Gunakan Taksonomi SOLO (Unistructural & Multistructural pada tahap Memahami menuju Relational & Extended Abstract pada tahap Mengaplikasi & Merefleksi).',
      },
      'Fase E': {
        officialCpByElement: [
          {
            element: 'Pemahaman Konsep',
            description:
              'Pada akhir Fase E, murid memiliki kemampuan memahami konsep dasar ilmu sejarah serta mengimplementasikan penelitian sejarah untuk menganalisis keterhubungan antara masa lampau, masa kini, dan masa yang akan datang ketika mempelajari berbagai peristiwa atau kejadian penting dalam lingkup lokal, nasional dan global mulai dari masa kerajaan Hindu-Buddha hingga masa kerajaan Islam; memahami konsep dasar ilmu geografi, fenomena geografi fisik berupa litosfer, atmosfer, dan hidrosfer sebagai ruang hidup, serta mengimplementasikan teknologi geospasial berupa peta, penginderaan jauh, dan Sistem Informasi Geografis (SIG); memahami hakikat ilmu ekonomi sebagai ilmu yang mempelajari upaya manusia dalam memenuhi kebutuhan hidupnya; memahami lembaga serta produk keuangan bank dan nonbank dasar, memahami pengelolaan risiko keuangan dasar, dan memahami laporan keuangan pribadi dasar; memahami fungsi sosiologi sebagai ilmu yang secara kritis, analitis, kreatif, dan solutif mengkaji masyarakat; memahami status dan peran individu dalam kelompok sosial dan memahami berbagai ragam gejala sosial yang ada di dalam masyarakat; serta memahami keragaman manusia dan budayanya sebagai bagian dari masyarakat multikultural.',
          },
          {
            element: 'Keterampilan Proses',
            description:
              'Pada akhir Fase E, murid memiliki kemampuan mengamati fenomena kehidupan manusia dalam dimensi ruang dan waktu secara sistematis serta menemukan persamaan dan perbedaannya dan potensi-potensi yang ada; membuat pertanyaan secara mandiri untuk menggali informasi tentang fenomena kehidupan manusia dalam dimensi ruang dan waktu secara sistematis; mengumpulkan informasi dari sumber primer dan/atau sekunder, melakukan observasi, dan mendokumentasikannya; menarik simpulan berdasarkan dari informasi yang diperoleh dari sumber primer dan/atau sekunder, hasil observasi dan hasil dokumentasi; mengomunikasikan hasil analisis informasi yang diperoleh dari sumber primer dan/atau sekunder, data hasil observasi, dan hasil dokumentasi dalam bentuk media digital dan/atau nondigital; dan merefleksikan hasil analisis informasi yang diperoleh dari sumber primer dan/atau sekunder, hasil observasi, dan hasil dokumentasi serta menyusun rencana tindak lanjut.',
          },
        ],
        essentialTopics: [
          'Konsep dasar geografi dan pendekatan keruangan, kelingkungan, serta kewilayahan',
          'Fenomena geografi fisik (litosfer, atmosfer, hidrosfer) sebagai ruang hidup',
          'Teknologi geospasial: peta, penginderaan jauh, dan Sistem Informasi Geografis (SIG)',
          'Hakikat ilmu ekonomi, kelangkaan, pilihan, dan mekanisme pasar',
          'Lembaga dan produk keuangan bank dan nonbank dasar',
          'Pengelolaan risiko keuangan dasar dan laporan keuangan pribadi dasar',
          'Fungsi sosiologi sebagai ilmu yang kritis, analitis, kreatif, dan solutif',
          'Status dan peran individu dalam kelompok sosial serta ragam gejala sosial',
          'Keragaman manusia dan budaya dalam masyarakat multikultural',
          'Konsep dasar ilmu sejarah dan langkah penelitian sejarah',
          'Peristiwa penting lokal, nasional, dan global masa kerajaan Hindu-Buddha hingga Islam',
        ],
        officialAtpOutline: [
          '[Kelas X] Memahami konsep dasar ilmu geografi dan fenomena geografi fisik (litosfer, atmosfer, hidrosfer) sebagai ruang hidup',
          '[Kelas X] Mengimplementasikan teknologi geospasial berupa peta, penginderaan jauh, dan Sistem Informasi Geografis (SIG)',
          '[Kelas X] Memahami hakikat ilmu ekonomi sebagai ilmu yang mempelajari upaya manusia dalam memenuhi kebutuhan hidupnya',
          '[Kelas X] Memahami lembaga serta produk keuangan bank dan nonbank dasar',
          '[Kelas X] Memahami pengelolaan risiko keuangan dasar dan menyusun laporan keuangan pribadi dasar',
          '[Kelas X] Memahami fungsi sosiologi sebagai ilmu yang secara kritis, analitis, kreatif, dan solutif mengkaji masyarakat',
          '[Kelas X] Memahami status dan peran individu dalam kelompok sosial serta berbagai ragam gejala sosial dalam masyarakat',
          '[Kelas X] Memahami keragaman manusia dan budayanya sebagai bagian dari masyarakat multikultural',
          '[Kelas X] Memahami konsep dasar ilmu sejarah (manusia, ruang, waktu, kronologi, perubahan dan keberlanjutan)',
          '[Kelas X] Mengimplementasikan penelitian sejarah untuk menganalisis keterhubungan masa lampau, masa kini, dan masa akan datang',
          '[Kelas X] Menganalisis peristiwa penting dalam lingkup lokal, nasional, dan global mulai dari masa kerajaan Hindu-Buddha hingga masa kerajaan Islam',
        ],
        pedagogicalNotes:
          'Pedoman IPS Fase E Kelas X (Panduan 2025 hlm. 10, 19, 24, 89–91): IPS Fase E memadukan Geografi, Ekonomi, Sosiologi, dan Sejarah. Pemahaman Konsep dan Keterampilan Proses merupakan satu kesatuan utuh (Keterampilan Proses tidak dipisah menjadi TP tersendiri). Penyusunan TP dan asesmen berjenjang mengikuti Taksonomi SOLO (Unistructural -> Multistructural -> Relational -> Extended Abstract).',
      },
    },
  },
  {
    id: 'panduan-informatika',
    subject: 'Informatika',
    aliases: ['tik', 'komputer', 'informatika'],
    jenjangLabel: 'SMP/MTs · SMA/SMK/MA',
    phases: ['Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '72–108 JP/tahun (SMP) · 72 JP/tahun (SMA Fase E) · 180 JP/tahun (Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Berpikir Komputasional',
        scopeSummary:
          'Dekomposisi, pengenalan pola, abstraksi, algoritma, struktur data, dan penyelesaian persoalan komputasional secara sistematis.',
      },
      {
        element: 'Literasi Digital',
        scopeSummary:
          'Pemanfaatan teknologi informasi secara cakap, aman, etis, dan produktif; sistem komputer, jaringan internet, keamanan siber, serta dampak sosial informatika.',
      },
      {
        element: 'Analisis Data',
        scopeSummary:
          'Pengelolaan, pembersihan, pemodelan, visualisasi, dan interpretasi data dalam skala sederhana hingga menengah menggunakan perkakas digital.',
      },
      {
        element: 'Algoritma dan Pemrograman',
        scopeSummary:
          'Perancangan logika program, struktur kontrol, fungsi/prosedur, serta implementasi program berbasis blok maupun tekstual.',
      },
    ],
    atpProgressionNotes:
      'Dimulai dari fondasi Berpikir Komputasional dan Literasi Digital, berlanjut ke Analisis Data dan Pemrograman visual menuju pemrograman tekstual serta rekayasa artefak komputasional.',
  },
  {
    id: 'panduan-koding-ka',
    subject: 'Koding dan Kecerdasan Artifisial (KA)',
    aliases: [
      'koding',
      'ka',
      'kecerdasan artifisial',
      'koding dan kecerdasan artifisial',
      'koding & ai',
      'coding',
    ],
    jenjangLabel: 'SD/MI (Fase C) · SMP/MTs (Fase D) · SMA/SMK/MA (Fase E–F)',
    phases: ['Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '72 JP/tahun (mata pelajaran pilihan sesuai struktur SK BSKAP 046/H/KR/2025)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Berpikir Komputasional',
        scopeSummary:
          'Pemecahan masalah logis dengan dekomposisi, pola, abstraksi, dan penyusunan langkah algoritmik sebelum menuliskan kode.',
      },
      {
        element: 'Literasi Digital',
        scopeSummary:
          'Produksi konten digital kolaboratif, keamanan data pribadi, jejak digital, serta pemahaman cara kerja sistem komputasi dan jaringan.',
      },
      {
        element: 'Literasi dan Etika Kecerdasan Artifisial',
        scopeSummary:
          'Memahami prinsip dasar cara kerja KA (data latih, pola, prediksi), keterbatasan/bias KA, hak cipta, serta penggunaan KA yang etis dan bertanggung jawab.',
      },
      {
        element: 'Pemanfaatan dan Pengembangan Kecerdasan Artifisial',
        scopeSummary:
          'Perancangan prompt efektif, klasifikasi/eksperimen model sederhana, serta pengembangan proyek koding & KA terapan untuk memecahkan masalah nyata.',
      },
    ],
    atpProgressionNotes:
      'Mengacu langsung pada lampiran mata pelajaran Koding dan Kecerdasan Artifisial SK BSKAP 046/H/KR/2025: berjenjang dari pemrograman blok & pengenalan KA (Fase C–D) hingga pemrograman tekstual & proyek rekayasa KA (Fase E–F).',
  },
  {
    id: 'panduan-pjok',
    subject: 'Pendidikan Jasmani, Olahraga, dan Kesehatan (PJOK)',
    aliases: ['pjok', 'penjas', 'olahraga', 'penjaskes'],
    jenjangLabel: 'SD/MI · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '108 JP/tahun (SD/SMP) · 72–108 JP/tahun (SMA/SMK)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Terampil Bergerak',
        scopeSummary:
          'Penguasaan pola gerak dasar (lokomotor, nonlokomotor, manipulatif) hingga keterampilan gerak spesifik cabang olahraga dan aktivitas ritmik/senam.',
      },
      {
        element: 'Belajar Melalui Gerak',
        scopeSummary:
          'Penerapan strategi permainan, kerja sama tim, sportivitas, kepemimpinan, dan regulasi emosi dalam situasi aktivitas jasmani.',
      },
      {
        element: 'Bergaya Hidup Aktif',
        scopeSummary:
          'Partisipasi aktif secara rutin, pengukuran kebugaran jasmani, dan pengembangan kebiasaan aktivitas fisik sepanjang hayat.',
      },
      {
        element: 'Memilih Hidup yang Menyehatkan',
        scopeSummary:
          'Pemahaman gizi seimbang, kebersihan diri, kesehatan reproduksi/remaja, pencegahan cedera, P3K, dan penghindaran perilaku berisiko.',
      },
    ],
    atpProgressionNotes:
      'Keempat elemen (redaksi terbaru SK BSKAP 046/H/KR/2025) dipraktikkan terpadu di setiap semester, mulai dari gerak fundamental ke permainan invasi/net/lapangan, atletik, kebugaran, dan edukasi kesehatan.',
  },
  {
    id: 'panduan-seni-budaya',
    subject: 'Seni Budaya (Musik / Rupa / Tari / Teater)',
    aliases: ['seni budaya', 'seni rupa', 'seni musik', 'seni tari', 'seni teater', 'sbdp', 'seni'],
    jenjangLabel: 'SD/MI · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '72–108 JP/tahun',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Mengalami (Experiencing)',
        scopeSummary:
          'Mengamati, mendengar, merasakan, dan mengeksplorasi unsur-unsur dasar seni (rupa, bunyi, gerak, atau peran) dari lingkungan dan budaya Nusantara.',
      },
      {
        element: 'Merefleksikan (Reflecting)',
        scopeSummary:
          'Mengenali, memberi tanggapan estetis, mengevaluasi proses kreatif diri dan karya orang lain secara terbuka dan menghargai.',
      },
      {
        element: 'Berpikir dan Bekerja Artistik (Thinking and Working Artistically)',
        scopeSummary:
          'Bereksperimen dengan bahan, alat, teknik, medium, dan prosedur berkarya seni secara disiplin dan aman.',
      },
      {
        element: 'Menciptakan (Creating)',
        scopeSummary:
          'Merancang dan menghasilkan karya seni orisinal (2D/3D, komposisi musik, koreografi, atau pementasan teater) sesuai gagasan kreatif.',
      },
      {
        element: 'Berdampak (Impacting)',
        scopeSummary:
          'Menunjukkan respons artistik yang menumbuhkan empati, kepedulian sosial-lingkungan, dan kontribusi positif bagi komunitas.',
      },
    ],
    atpProgressionNotes:
      'Siklus 5 elemen artistik bersifat iteratif dari eksplorasi unsur dasar seni di kelas awal menuju proyek kreasi pertunjukan/pameran bermakna.',
  },
  {
    id: 'panduan-prakarya',
    subject: 'Prakarya dan Kewirausahaan (PKWU)',
    aliases: ['prakarya', 'pkwu', 'kerajinan', 'rekayasa', 'budi daya', 'pengolahan'],
    jenjangLabel: 'SMP/MTs · SMA/SMK/MA',
    phases: ['Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '72 JP/tahun',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Observasi dan Eksplorasi',
        scopeSummary:
          'Mengamati potensi bahan alam/buatan, alat, teknik, serta peluang kebutuhan produk/jasa di lingkungan sekitar.',
      },
      {
        element: 'Desain / Perencanaan',
        scopeSummary:
          'Merancang sketsa, spesifikasi produk, kebutuhan bahan/alat, prosedur kerja aman, dan estimasi biaya/kemasan produk.',
      },
      {
        element: 'Produksi',
        scopeSummary:
          'Membuat produk kerajinan, rekayasa, budi daya, atau pengolahan secara terampil, kreatif, higienis, dan bernilai ekonomis.',
      },
      {
        element: 'Refleksi dan Evaluasi',
        scopeSummary:
          'Menilai kualitas, keberlanjutan, daya jual produk, serta merumuskan strategi perbaikan atau pemasaran sederhana.',
      },
    ],
    atpProgressionNotes:
      'Mencakup 4 sub-bidang pilihan (Kerajinan, Rekayasa, Budi Daya, Pengolahan) dengan alur proyek penuh dari observasi pasar hingga evaluasi produk.',
  },
  {
    id: 'panduan-pai',
    subject: 'Pendidikan Agama Islam dan Budi Pekerti',
    aliases: ['pai', 'agama islam', 'pabp', 'pendidikan agama islam'],
    jenjangLabel: 'SD/MI · SMP/MTs · SMA/SMK/MA',
    phases: ['Fase A', 'Fase B', 'Fase C', 'Fase D', 'Fase E', 'Fase F'],
    jpPerYearHint: '108–144 JP/tahun (SD) · 108 JP/tahun (SMP/SMA/SMK)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: `${PANDUAN_MAPEL_REGULATION} (selaras penyesuaian mapel Agama Keputusan BKPDM No. 020/2026)`,
    elements: [
      {
        element: "Al-Qur'an dan Hadis",
        scopeSummary:
          "Membaca tartil, menulis, menghafal, memahami kandungan ayat Al-Qur'an dan hadis pilihan, serta menerapkannya dalam kehidupan.",
      },
      {
        element: 'Akidah',
        scopeSummary:
          'Memahami rukun iman, Asmaul Husna, serta penguatan tauhid yang melahirkan sikap optimistis, jujur, dan bertakwa.',
      },
      {
        element: 'Akhlak',
        scopeSummary:
          'Membiasakan akhlak mulia terhadap Allah, sesama manusia, moderasi beragama, toleransi, dan kepedulian terhadap lingkungan.',
      },
      {
        element: 'Fikih',
        scopeSummary:
          'Memahami ketentuan bersuci, salat, puasa, zakat, muamalah, dan ibadah harian sesuai tuntunan syariat serta konteks kekinian.',
      },
      {
        element: 'Sejarah Peradaban Islam',
        scopeSummary:
          'Mengambil ibrah dari sejarah Nabi Muhammad saw., Khulafaurasyidin, perkembangan peradaban Islam di Nusantara dan dunia.',
      },
    ],
    atpProgressionNotes:
      'Kelima elemen dibagi seimbang di setiap jenjang kelas dan semester dengan penekanan pembiasaan ibadah, akhlak moderat, dan literasi keagamaan kontekstual.',
  },
  {
    id: 'panduan-fisika',
    subject: 'Fisika',
    aliases: ['fisika'],
    jenjangLabel: 'SMA/MA (Fase F)',
    phases: ['Fase F'],
    jpPerYearHint: '180 JP/tahun (Mata pelajaran pilihan Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Fisika',
        scopeSummary:
          'Vektor, kinematika dan dinamika gerak, fluida, termodinamika, gelombang bunyi dan cahaya, listrik statis/dinamis, kemagnetan, induksi elektromagnetik, serta fisika modern.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Merancang eksperimen fisika, mengambil dan mengolah data pengukuran beserta ketidakpastiannya, menganalisis grafik/model matematis, dan mengomunikasikan temuan.',
      },
    ],
    atpProgressionNotes:
      'Kelas XI berfokus pada Mekanika (Vektor, Kinematika, Dinamika), Fluida, Gelombang & Termodinamika; Kelas XII berfokus pada Listrik-Magnet, Rangkaian AC, dan Fisika Modern.',
  },
  {
    id: 'panduan-kimia',
    subject: 'Kimia',
    aliases: ['kimia'],
    jenjangLabel: 'SMA/MA (Fase F)',
    phases: ['Fase F'],
    jpPerYearHint: '180 JP/tahun (Mata pelajaran pilihan Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Kimia',
        scopeSummary:
          'Stoikiometri, struktur atom dan ikatan kimia, termokimia, laju reaksi, kesetimbangan kimia, asam-basa, elektrokimia, serta kimia organik dan makromolekul.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Merancang percobaan laboratorium kimia yang aman, mengolah data kuantitatif stoikiometris, merepresentasikan fenomena makroskopis-submikroskopis-simbolik, dan menyimpulkan hasil.',
      },
    ],
    atpProgressionNotes:
      'Kelas XI membahas Stoikiometri lanjutan, Termokimia, Laju Reaksi, Kesetimbangan, & Asam-Basa; Kelas XII membahas Sifat Koligatif, Redoks-Elektrokimia, dan Kimia Karbon/Polimer.',
  },
  {
    id: 'panduan-biologi',
    subject: 'Biologi',
    aliases: ['biologi'],
    jenjangLabel: 'SMA/MA (Fase F)',
    phases: ['Fase F'],
    jpPerYearHint: '180 JP/tahun (Mata pelajaran pilihan Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Biologi',
        scopeSummary:
          'Struktur dan transpor membran sel, proses metabolisme seluler, sistem organ manusia, genetika dan pewarisan sifat, evolusi, serta bioteknologi modern.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Mengamati spesimen/fenomena hayati, merancang penyelidikan biologis, mengolah data eksperimen, mengevaluasi dampak bioteknologi, dan mengomunikasikan laporan ilmiah.',
      },
    ],
    atpProgressionNotes:
      'Kelas XI memfokuskan Biologi Sel, Jaringan, dan Sistem Organ Manusia; Kelas XII memfokuskan Pertumbuhan-Perkembangan, Metabolisme, Genetika, Evolusi, dan Bioteknologi.',
  },
  {
    id: 'panduan-ekonomi',
    subject: 'Ekonomi',
    aliases: ['ekonomi', 'akuntansi'],
    jenjangLabel: 'SMA/MA (Fase F)',
    phases: ['Fase F'],
    jpPerYearHint: '180 JP/tahun (Mata pelajaran pilihan Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Konsep',
        scopeSummary:
          'Badan usaha dan manajemen, pendapatan nasional, ketenagakerjaan, inflasi dan kebijakan moneter-fiskal, APBN/APBD, perdagangan internasional, serta siklus akuntansi.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Mengumpulkan dan mengolah data indikator ekonomi makro/mikro, menyusun pencatatan transaksi akuntansi dasar, menganalisis studi kasus kebijakan ekonomi, dan menyajikan solusi.',
      },
    ],
    atpProgressionNotes:
      'Kelas XI berfokus pada Ekonomi Mikro lanjutan, Pendapatan Nasional, Ketenagakerjaan, Inflasi & Kebijakan Ekonomi; Kelas XII berfokus pada Perdagangan Internasional & Akuntansi Perusahaan.',
  },
  {
    id: 'panduan-sejarah',
    subject: 'Sejarah',
    aliases: ['sejarah', 'sejarah indonesia'],
    jenjangLabel: 'SMA/SMK/MA (Fase E & F)',
    phases: ['Fase E', 'Fase F'],
    jpPerYearHint: '72–108 JP/tahun',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Konsep Sejarah',
        scopeSummary:
          'Konsep dasar ilmu sejarah, pergerakan nasional Indonesia, pendudukan Jepang, Proklamasi Kemerdekaan, revolusi mempertahankan kemerdekaan, hingga reformasi dan peran global.',
      },
      {
        element: 'Keterampilan Proses Sejarah',
        scopeSummary:
          'Heuristik (pencarian sumber sejarah), kritik sumber, interpretasi kronologis-diakronik-sinkronik, dan historiografi (penulisan narasi sejarah reflektif).',
      },
    ],
    atpProgressionNotes:
      'Disusun secara kronologis dan tematis dari masa kolonialisme dan pergerakan nasional hingga kemerdekaan (Kelas XI) serta dinamika Indonesia pascakemerdekaan sampai era kontemporer (Kelas XII).',
  },
  {
    id: 'panduan-geografi',
    subject: 'Geografi',
    aliases: ['geografi'],
    jenjangLabel: 'SMA/MA (Fase F)',
    phases: ['Fase F'],
    jpPerYearHint: '180 JP/tahun (Mata pelajaran pilihan Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Konsep',
        scopeSummary:
          'Posisi strategis Indonesia dan poros maritim, keanekaragaman hayati dan ketahanan sumber daya, dinamika kependudukan, mitigasi bencana, wilayah/tata ruang, serta penginderaan jauh & SIG.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Membaca dan menganalisis peta tematik/citra satelit, melakukan survei lapangan keruangan, mengolah data spasial/SIG sederhana, serta menyusun kajian kewilayahan.',
      },
    ],
    atpProgressionNotes:
      'Kelas XI membahas Posisi Strategis, Sumber Daya Alam, Kependudukan, dan Mitigasi Bencana; Kelas XII membahas Pengembangan Wilayah, Tata Ruang, SIG, dan Kerja Sama Antarnegara.',
  },
  {
    id: 'panduan-sosiologi',
    subject: 'Sosiologi',
    aliases: ['sosiologi'],
    jenjangLabel: 'SMA/MA (Fase F)',
    phases: ['Fase F'],
    jpPerYearHint: '180 JP/tahun (Mata pelajaran pilihan Fase F)',
    sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    regulation: PANDUAN_MAPEL_REGULATION,
    elements: [
      {
        element: 'Pemahaman Konsep',
        scopeSummary:
          'Kelompok sosial dan struktur sosial, permasalahan sosial, konflik dan integrasi/harmoni sosial, perubahan sosial, globalisasi, serta pemberdayaan komunitas berbasis kearifan lokal.',
      },
      {
        element: 'Keterampilan Proses',
        scopeSummary:
          'Merancang penelitian sosial sederhana, melakukan wawancara/observasi lapangan, menganalisis gejala sosial secara objektif, dan menyusun aksi pemberdayaan komunitas.',
      },
    ],
    atpProgressionNotes:
      'Kelas XI berfokus pada Kelompok Sosial, Ketimpangan & Masalah Sosial, serta Konflik & Harmoni Sosial; Kelas XII berfokus pada Perubahan Sosial, Globalisasi, dan Pemberdayaan Komunitas.',
  },
];

export function findPanduanMapelReference(
  subjectInput: string,
  phaseInput?: string,
): PanduanMapelEntry | undefined {
  const cleanSubject = subjectInput.trim().toLowerCase();
  if (!cleanSubject) return undefined;

  // 1. Exact subject or alias match (preferring entries that also match the requested phase)
  const matches = PANDUAN_MAPEL_DATABASE.filter((entry) => {
    const subjLower = entry.subject.toLowerCase();
    if (subjLower === cleanSubject) return true;
    if (entry.aliases.some((alias) => alias.toLowerCase() === cleanSubject)) return true;
    return subjLower.includes(cleanSubject) || cleanSubject.includes(subjLower);
  });

  if (matches.length === 0) {
    // 2. Partial alias fallback (e.g. "Koding AI" -> "koding")
    const fuzzy = PANDUAN_MAPEL_DATABASE.filter((entry) =>
      entry.aliases.some(
        (alias) => cleanSubject.includes(alias.toLowerCase()) || alias.toLowerCase().includes(cleanSubject),
      ),
    );
    if (fuzzy.length === 0) return undefined;
    if (phaseInput) {
      const byPhase = fuzzy.find((e) => e.phases.includes(phaseInput));
      if (byPhase) return byPhase;
    }
    return fuzzy[0];
  }

  if (phaseInput) {
    const byPhase = matches.find((e) => e.phases.includes(phaseInput));
    if (byPhase) return byPhase;
  }
  return matches[0];
}

export function getAllPanduanSubjectNames(): string[] {
  return PANDUAN_MAPEL_DATABASE.map((entry) => entry.subject);
}
