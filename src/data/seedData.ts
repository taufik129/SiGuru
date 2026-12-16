import type { SchoolDatabase } from '../types.ts';

export const DIMENSI_PROFIL_LULUSAN = [
  'Keimanan & Ketakwaan',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
] as const;

export const MONTHS_BY_SEMESTER = {
  Ganjil: ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  Genap: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'],
} as const;

export const INITIAL_SCHOOL_DB: SchoolDatabase = {
  profile: {
    schoolName: 'SMP Negeri 1 Nusantara',
    npsn: '20104518',
    address: 'Jl. Pendidikan No. 45, Kec. Menteng, Kota Nusantara',
    academicYear: '2026/2027',
    semester: 'Ganjil',
    subject: 'Matematika',
    teachingSubjects: ['Matematika', '', ''],
    phase: 'Fase D',
    gradeLevel: 'Kelas VII',
    teachingGradeLevels: ['Kelas VII', '', ''],
    className: 'VII-A',
    homeroomClass: 'VII-A',
    teachingClasses: [
      'VII-A',
      'VII-B',
      'VII-C',
      'VII-D',
      'VII-E',
      'VII-F',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    teacherName: 'Dra. Ratna Kusumawardhani, M.Pd.',
    teacherNip: '19820415 200902 2 004',
    principalName: 'H. Ahmad Fauzi Rahman, M.Pd.',
    principalNip: '19740812 200003 1 007',
    kktpThreshold: 75,
    scoreWeights: {
      formatif: 20,
      tugas: 15,
      praktik: 15,
      sumatifUh: 20,
      sts: 15,
      sas: 15,
    },
  },
  cps: [
    {
      id: 'cp-bilangan',
      phase: 'Fase D',
      element: 'Bilangan',
      description:
        'Peserta didik dapat membaca, menulis, dan membandingkan bilangan bulat, bilangan rasional dan irasional, bilangan desimal, bilangan berpangkat bulat dan akar, serta menggunakan operasi aritmetika dan faktorisasi prima untuk menyelesaikan masalah kontekstual.',
    },
    {
      id: 'cp-aljabar',
      phase: 'Fase D',
      element: 'Aljabar',
      description:
        'Peserta didik dapat mengenali, memprediksi, dan menggeneralisasi pola dalam bentuk susunan benda dan bilangan; menyatakan suatu situasi ke dalam bentuk aljabar; serta menyelesaikan persamaan dan pertidaksamaan linear satu variabel.',
    },
    {
      id: 'cp-geometri',
      phase: 'Fase D',
      element: 'Pengukuran & Geometri',
      description:
        'Peserta didik dapat menjelaskan cara menentukan luas lingkaran dan menyelesaikan masalah terkait, serta menggunakan hubungan antar-sudut yang terbentuk oleh dua garis berpotongan dan garis sejajar yang dipotong garis transversal.',
    },
  ],
  tps: [
    {
      id: 'tp-7-1',
      cpId: 'cp-bilangan',
      code: 'TP.7.1',
      description:
        'Membandingkan dan melakukan operasi hitung bilangan bulat positif dan negatif dalam konteks suhu, elevasi, dan transaksi keuangan sehari-hari.',
      materialTopic: 'Bilangan Bulat & Operasinya',
      gradeLevel: 'Kelas VII',
      semester: 'Ganjil',
      orderIndex: 1,
      jpAllocation: 12,
      profilLulusan: ['Penalaran Kritis', 'Kemandirian'],
    },
    {
      id: 'tp-7-2',
      cpId: 'cp-bilangan',
      code: 'TP.7.2',
      description:
        'Mengubah bentuk bilangan rasional (pecahan, desimal, persen) dan menerapkannya pada masalah perbandingan senilai, skala, serta diskon.',
      materialTopic: 'Bilangan Rasional & Rasio',
      gradeLevel: 'Kelas VII',
      semester: 'Ganjil',
      orderIndex: 2,
      jpAllocation: 16,
      profilLulusan: ['Penalaran Kritis', 'Kolaborasi', 'Komunikasi'],
    },
    {
      id: 'tp-7-3',
      cpId: 'cp-aljabar',
      code: 'TP.7.3',
      description:
        'Memodelkan situasi dunia nyata ke dalam bentuk aljabar dan menyederhanakan operasi bentuk aljabar menggunakan sifat distributif dan komutatif.',
      materialTopic: 'Bentuk Aljabar & Pemodelan',
      gradeLevel: 'Kelas VII',
      semester: 'Ganjil',
      orderIndex: 3,
      jpAllocation: 16,
      profilLulusan: ['Penalaran Kritis', 'Kreativitas'],
    },
    {
      id: 'tp-7-4',
      cpId: 'cp-aljabar',
      code: 'TP.7.4',
      description:
        'Menyelesaikan persamaan dan pertidaksamaan linear satu variabel serta menafsirkan solusinya pada konteks anggaran dan pengukuran.',
      materialTopic: 'Persamaan Linear Satu Variabel',
      gradeLevel: 'Kelas VII',
      semester: 'Genap',
      orderIndex: 4,
      jpAllocation: 16,
      profilLulusan: ['Penalaran Kritis', 'Kemandirian'],
    },
    {
      id: 'tp-7-5',
      cpId: 'cp-geometri',
      code: 'TP.7.5',
      description:
        'Menganalisis hubungan antar-sudut pada garis sejajar yang dipotong garis transversal dan menerapkannya pada rancangan konstruksi sederhana.',
      materialTopic: 'Garis dan Sudut',
      gradeLevel: 'Kelas VII',
      semester: 'Genap',
      orderIndex: 5,
      jpAllocation: 14,
      profilLulusan: ['Kreativitas', 'Kolaborasi', 'Penalaran Kritis'],
    },
  ],
  promes: [
    {
      tpId: 'tp-7-1',
      semester: 'Ganjil',
      activeWeeks: ['Juli-3', 'Juli-4', 'Agustus-1'],
    },
    {
      tpId: 'tp-7-2',
      semester: 'Ganjil',
      activeWeeks: ['Agustus-2', 'Agustus-3', 'Agustus-4', 'September-1'],
    },
    {
      tpId: 'tp-7-3',
      semester: 'Ganjil',
      activeWeeks: ['Oktober-1', 'Oktober-2', 'Oktober-3', 'November-1'],
    },
    {
      tpId: 'tp-7-4',
      semester: 'Genap',
      activeWeeks: ['Januari-2', 'Januari-3', 'Januari-4', 'Februari-1'],
    },
    {
      tpId: 'tp-7-5',
      semester: 'Genap',
      activeWeeks: ['Februari-2', 'Februari-3', 'Maret-1', 'Maret-2'],
    },
  ],
  rpps: [
    {
      id: 'rpp-1',
      tpId: 'tp-7-2',
      title: 'Investigasi Harga Satuan, Diskon, dan Rasio Gizi Jajanan Sekolah',
      meetingCount: 3,
      jpTotal: 6,
      dateCreated: '2026-08-05',
      identifikasi: {
        pesertaDidik:
          '1. Pengetahuan Awal\n• Sebagian besar peserta didik kelas VII-A (60%) sudah lancar operasi pecahan dasar.\n• 25% peserta didik masih memerlukan penguatan konversi pecahan–desimal–persen.\n2. Minat dan Motivasi\n• Ketertarikan tinggi pada konteks jajanan kantin dan perbandingan harga hemat sehari-hari.\n3. Latar Belakang Belajar\n• Pengalaman belanja mandiri dan membaca label produk kemasan di rumah.\n4. Kebutuhan Belajar\n• Gaya belajar visual (tabel/grafik), kinestetik (observasi kemasan nyata), serta pendampingan berdiferensiasi bagi kelompok dasar dan tantangan rasio majemuk bagi kelompok mahir.',
        materiPelajaran:
          'Cakupan Pengetahuan: Bilangan Rasional (pecahan, desimal, persen) dan rasio mencakup pengetahuan faktual (contoh label produk), konseptual (kesetaraan pecahan-persen), prosedural (langkah hitung harga satuan & kadar gula), dan metakognitif (memilih strategi hitung tercepat).\n\nKeterkaitan dengan Kehidupan Nyata: Menentukan kemasan jajanan paling hemat dan membaca takaran gula/gizi pada produk kantin.\n\nNilai dan Kesadaran yang Dibangun: Menumbuhkan kesadaran memilih pangan sehat, ketelitian numerasi, dan kejujuran pelaporan data.',
        dimensiProfil: ['Penalaran Kritis', 'Kolaborasi', 'Komunikasi'],
      },
      desain: {
        capaianPembelajaran:
          'Bilangan: Peserta didik dapat membaca, menulis, dan membandingkan bilangan bulat, bilangan rasional dan irasional, bilangan desimal, bilangan berpangkat bulat dan akar, serta menggunakan operasi aritmetika dan faktorisasi prima untuk menyelesaikan masalah kontekstual.',
        lintasDisiplin:
          'Informatika: Pengolahan tabel spreadsheet sederhana dan penyajian data perbandingan.\nIlmu Pengetahuan Alam (IPA): Analisis informasi nilai gizi dan kadar gula harian pada label kemasan pangan.',
        tujuanPembelajaran:
          'Peserta didik mampu:\n1. Mengonversi berbagai bentuk bilangan rasional (pecahan, desimal, dan persen) secara tepat (TP.7.2).\n2. Menghitung perbandingan harga satuan dan persentase kandungan gizi pada kemasan produk nyata.\n3. Mempresentasikan rekomendasi pemilihan jajanan sehat dan hemat berbasis data numerasi.',
        topikPembelajaran: 'Membandingkan Kemasan Hemat & Menghitung Persentase Kandungan Gizi',
        praktikPedagogis:
          'Model Pembelajaran: Pembelajaran Berbasis Masalah (Problem-Based Learning).\nMetode Pembelajaran: Observasi kemasan, diskusi kelompok heterogen, dan galeri berjalan (gallery walk).\n• Berkesadaran: Menyadari pentingnya ketelitian numerasi dalam konsumsi sehari-hari.\n• Bermakna: Mengaitkan hitung pecahan-persen langsung dengan jajanan kantin sekolah.\n• Menggembirakan: Aktivitas investigasi kelompok dan galeri karya interaktif.',
        kemitraan:
          '• Murid sebagai mitra aktif investigasi dan umpan balik sejawat\n• Kolaborasi guru Matematika dan IPA\n• Pengelola Kantin Sehat Sekolah sebagai narasumber data harga dan kemasan\n• Orang tua mendampingi pembiasaan membaca label gizi di rumah',
        lingkunganPembelajaran:
          'Ruang Fisik:\n• Ruang kelas dengan tata meja kelompok 4 orang dan sudut pajang kemasan produk.\nRuang Virtual:\n• Spreadsheet kelompok, simulasi PhET Fractions, dan folder portofolio digital.\nBudaya Belajar:\n• Penalaran Kritis, Kolaborasi saling menghargai pendapat, serta keberanian bertanya dan mempresentasikan strategi hitung.',
        pemanfaatanDigital:
          '• Simulasi PhET Fractions/Equality: Visualisasi kesetaraan pecahan, desimal, dan persen.\n• Spreadsheet Kolaboratif: Pengolahan data perbandingan harga satuan antar kemasan.\n• Kuis Interaktif Daring: Evaluasi diagnostik awal dan formatif.',
      },
      pengalamanBelajar: {
        awalDurasi: '15 menit',
        awalPrinsip: ['Berkesadaran', 'Bermakna', 'Menggembirakan'],
        awal:
          'Guru membuka pelajaran dengan salam, doa bersama, dan sapaan ramah.\nOrientasi Bermakna: Menampilkan dua kemasan minuman berbeda ukuran dan harga di kantin, lalu mengajukan pertanyaan pemantik ("Kemasan mana yang sebenarnya lebih hemat?", "Berapa persen batas gula harian dalam satu botol ini?").\nApersepsi Kontekstual: Mengingat kembali makna pecahan senilai dan persen.\nMotivasi Menggembirakan: Menyampaikan tujuan pembelajaran dan tantangan detektif gizi kantin.',
        memahamiDurasi: '60 menit',
        memahami: {
          prinsip: ['Berkesadaran', 'Bermakna'],
          aktivitas:
            '• Aktivitas 1: Eksplorasi Konseptual\n  - Siswa mengamati contoh kemasan produk dan menggunakan simulasi interaktif pecahan senilai–desimal–persen.\n  - Diskusi terbimbing merumuskan langkah konversi antar bentuk bilangan rasional serta cara menghitung harga per satuan gram/ml.\n  - Prinsip: Berkesadaran (memahami makna konsep), Bermakna (aplikasi nyata).\n• Aktivitas 2: Analisis Label Gizi\n  - Siswa dibagi dalam kelompok kecil (4 orang) untuk membedah 2 contoh label nilai gizi.\n  - Setiap kelompok mengidentifikasi informasi takaran saji dan persentase AKG.',
        },
        mengaplikasiDurasi: '90 menit',
        mengaplikasi: {
          prinsip: ['Bermakna', 'Menggembirakan'],
          aktivitas:
            '• Aktivitas 3: Investigasi Kemasan Jajanan Sekolah\n  - Setiap kelompok menganalisis 4 produk kemasan nyata, mengonversi gramasi gula terhadap takaran saji ke pecahan, desimal, dan persen, serta menghitung harga per unit bersih.\n  - Guru memfasilitasi kelompok yang membutuhkan bimbingan berdiferensiasi.\n  - Prinsip: Bermakna (investigasi konteks nyata), Penalaran Kritis.\n• Aktivitas 4: Penyusunan Poster Mini Rekomendasi\n  - Kelompok merangkum data perhitungan menjadi poster rekomendasi jajanan sehat dan hemat.',
        },
        merefleksiDurasi: '60 menit',
        merefleksi: {
          prinsip: ['Berkesadaran', 'Bermakna'],
          aktivitas:
            '• Aktivitas 5: Galeri Berjalan (Gallery Walk) & Umpan Balik\n  - Setiap kelompok mempresentasikan hasil investigasi dan kelompok lain memberi umpan balik konstruktif atas akurasi perhitungan.\n• Aktivitas 6: Kartu Refleksi Diri\n  - Siswa mengisi refleksi "Strategi Konversi Termudah & Kebiasaan Memilih Jajanan Sehat" untuk melatih regulasi diri.\n  - Prinsip: Berkesadaran (refleksi diri), Komunikasi.',
        },
        penutupDurasi: '15 menit',
        penutupPrinsip: ['Berkesadaran', 'Bermakna'],
        penutup:
          '• Guru bersama peserta didik menyimpulkan strategi konversi pecahan, desimal, persen, dan rasio harga satuan.\n• Guru memberikan umpan balik konstruktif atas karya kelompok serta penugasan lanjutan mengamati 2 label produk pangan di rumah.',
      },
      asesmen: {
        awal:
          'Kuis Diagnostik Awal (3 soal isian singkat):\nMengukur kesiapan nilai tempat desimal, pecahan senilai, dan arti persen sebelum investigasi kelompok.',
        proses:
          'Observasi Kinerja Diskusi & Presentasi:\n• Pencatatan keterlibatan, ketepatan proses hitung pada LKPD, dan komunikasi saat Gallery Walk.\n• Penilaian diri (self assessment) & umpan balik sejawat (peer assessment) mengacu Rubrik Penilaian terlampir.',
        akhir:
          'Penilaian Produk Poster Investigasi Gizi & Tes Tertulis Ringkas:\n1. Hitunglah harga per 100 ml dari dua kemasan minuman (250 ml seharga Rp4.500 vs 400 ml seharga Rp6.800)!\n2. Jika satu kemasan mengandung 18 g gula dari batas harian 50 g, nyatakan dalam bentuk pecahan paling sederhana, desimal, dan persen!',
      },
      rubrikPenilaian: [
        {
          id: 'rpp-rub-1',
          indikator: 'Keaktifan Bertanya & Eksplorasi',
          baruMemulai: 'Jarang bertanya atau belum terlibat aktif saat mengamati contoh label produk.',
          berkembang: 'Mengajukan pertanyaan relevan sesekali, namun masih perlu dorongan guru.',
          cakap: 'Aktif bertanya dan menggali hubungan antar bentuk pecahan, desimal, dan persen.',
          mahir: 'Mengajukan pertanyaan kritis dan analitis terkait perbandingan rasio majemuk yang memicu diskusi.',
        },
        {
          id: 'rpp-rub-2',
          indikator: 'Kerja Sama Kelompok',
          baruMemulai: 'Pasif dalam kelompok atau belum berbagi tugas pengumpulan data kemasan.',
          berkembang: 'Menjalankan tugas kelompok dasar, namun koordinasi masih perlu diarahkan.',
          cakap: 'Berkontribusi aktif membagi tugas hitung dan menghargai pendapat anggota tim.',
          mahir: 'Memimpin kolaborasi tim, memeriksa ketelitian hasil rekan, dan menjaga kekompakan.',
        },
        {
          id: 'rpp-rub-3',
          indikator: 'Kreativitas & Pemecahan Masalah',
          baruMemulai: 'Belum mampu memilih strategi konversi yang tepat untuk masalah nyata.',
          berkembang: 'Mampu menghitung perbandingan sederhana dengan bimbingan bertahap.',
          cakap: 'Menyelesaikan konversi harga satuan dan persentase gizi secara tepat dan runtut.',
          mahir: 'Merumuskan rekomendasi hemat-sehat yang kreatif, akurat, dan disertai visualisasi informatif.',
        },
        {
          id: 'rpp-rub-4',
          indikator: 'Kemampuan Komunikasi',
          baruMemulai: 'Kesulitan menjelaskan langkah perhitungan saat presentasi Gallery Walk.',
          berkembang: 'Menjelaskan hasil cukup jelas, namun struktur argumen masih perlu diperbaiki.',
          cakap: 'Mempresentasikan data perhitungan dengan jelas, terstruktur, dan tepat istilah.',
          mahir: 'Menyampaikan argumen persuasif berbasis bukti angka dan menjawab pertanyaan dengan lugas.',
        },
      ],
    },
  ],
  kokurikuler: [
    {
      id: 'koku-1',
      title: 'Audit Sampah & Ekonomi Sirkular Sekolah Berbasis Data',
      bentukKegiatan: 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
      theme: 'Gaya Hidup Berkelanjutan',
      gradeLevel: 'Kelas VII',
      semester: 'Ganjil',
      jpAllocation: 36,
      lokasiKegiatan: 'Lingkungan Sekolah, Bank Sampah Sekolah, dan Ruang Kelas',
      targetDimensi: ['Penalaran Kritis', 'Kolaborasi', 'Kreativitas', 'Kewargaan'],
      crossSubjects: ['Matematika', 'IPA', 'IPS', 'Bahasa Indonesia'],
      tujuanPembelajaran:
        'Murid mampu menganalisis data volume dan komposisi sampah sekolah secara kritis lintas mata pelajaran, merancang serta melaksanakan aksi pemilahan dan ekonomi sirkular secara kolaboratif dan kreatif, serta menunjukkan kepedulian sebagai warga sekolah terhadap kelestarian lingkungan.',
      praktikPedagogis:
        'Pembelajaran Berbasis Proyek (PjBL), Inkuiri Kontekstual, Observasi Lapangan, Diskusi Kelompok, dan Unjuk Karya/Pameran Infografis.',
      lingkunganBelajar:
        'Ruang kelas kolaboratif, area taman/bank sampah sekolah sebagai laboratorium nyata, dan lingkungan sekitar rumah dengan budaya belajar yang aman, terbuka, inklusif, dan saling menghargai.',
      kemitraanPembelajaran:
        'Catur Pusat Pendidikan: (1) Satuan Pendidikan: kolaborasi guru Matematika, IPA, IPS, dan Bahasa Indonesia bersama tim Adiwiyata sekolah; (2) Keluarga: orang tua mendampingi pembiasaan pemilahan sampah di rumah; (3) Masyarakat: pengelola bank sampah setempat/komunitas lingkungan; (4) Media: dokumentasi kampanye eco-literacy melalui mading digital dan kanal resmi sekolah.',
      pemanfaatanDigital:
        'Lembar kerja digital/spreadsheet pengolah data timbangan sampah, aplikasi desain grafis (Canva/PowerPoint) untuk infografis, dokumentasi foto/video, serta kuesioner refleksi daring.',
      kegiatan:
        '1. [Memahami] Guru dan murid mengidentifikasi persoalan pengelolaan sampah sekolah, mengamati video/studi kasus ekonomi sirkular, dan menyepakati protokol audit sampah.\n2. [Memahami & Mengaplikasi] Dalam kelompok lintas minat, murid menimbang dan mengklasifikasi sampah organik–anorganik harian tiap zona kelas selama 3 hari, lalu mengolah data persentase serta dampaknya (Matematika, IPA, IPS).\n3. [Mengaplikasi] Murid merancang dan melaksanakan aksi nyata bank sampah kelas, pembuatan kompos sederhana, dan poster kampanye persuasif (Bahasa Indonesia).\n4. [Merefleksi] Murid mempresentasikan infografis perubahan volume residu sampah pada gelar karya sekolah, melakukan refleksi diri dan umpan balik antarkelompok, serta menyepakati komitmen kebiasaan ramah lingkungan berkelanjutan.',
      asesmenFormatif:
        'Teknik observasi selama proses berlangsung menggunakan catatan anekdotal dan daftar centang (checklist) keaktifan murid dalam identifikasi masalah, pengolahan data audit sampah, dan kerja sama kelompok.',
      asesmenSumatif:
        'Penilaian kinerja atas laporan audit data, aksi nyata bank sampah/kompos, dan presentasi infografis menggunakan rubrik 4 predikat resmi (Sangat Baik, Baik, Cukup, Kurang).',
      rubrikItems: [
        {
          id: 'rub-1',
          dimensi: 'Penalaran Kritis',
          aspekDinilai: 'Ketepatan analisis data audit sampah dan perumusan solusi berbasis bukti',
          sangatBaik:
            'Mampu mengolah data timbangan sampah secara akurat lintas rasio/persentase serta merumuskan solusi ekonomi sirkular berbasis bukti yang logis dan mendalam.',
          baik:
            'Mampu mengolah data sampah dengan tepat dan merumuskan solusi yang relevan sesuai data lapangan.',
          cukup:
            'Mampu mencatat data dasar sampah, namun analisis hubungan antarvariabel dan solusinya masih sederhana.',
          kurang:
            'Memerlukan bimbingan penuh dalam mencatat, mengolah data, dan menghubungkan temuan dengan solusi.',
        },
        {
          id: 'rub-2',
          dimensi: 'Kolaborasi',
          aspekDinilai: 'Berbagi peran, komunikasi efektif, dan tanggung jawab dalam tim',
          sangatBaik:
            'Aktif berinisiatif membagi peran secara adil, menghargai gagasan rekan, dan menjaga kekompakan tim hingga aksi selesai.',
          baik:
            'Mampu bekerja sama dan menjalankan pembagian tugas kelompok dengan baik dan bertanggung jawab.',
          cukup:
            'Mau bekerja dalam kelompok pada tugas tertentu, namun masih perlu dorongan untuk berkoordinasi aktif.',
          kurang:
            'Cenderung pasif atau bekerja sendiri tanpa koordinasi dengan anggota tim.',
        },
        {
          id: 'rub-3',
          dimensi: 'Kreativitas',
          aspekDinilai: 'Orisinalitas karya infografis dan produk aksi ekonomi sirkular',
          sangatBaik:
            'Menghasilkan infografis dan solusi daur ulang/kompos yang sangat komunikatif, orisinal, dan aplikatif bagi warga sekolah.',
          baik:
            'Menghasilkan infografis dan produk aksi nyata yang menarik, jelas, dan berfungsi dengan baik.',
          cukup:
            'Menghasilkan karya sesuai contoh standar tanpa banyak pengembangan ide baru.',
          kurang:
            'Karya belum lengkap atau belum menunjukkan upaya pengembangan gagasan secara mandiri.',
        },
        {
          id: 'rub-4',
          dimensi: 'Kewargaan',
          aspekDinilai: 'Kepedulian terhadap lingkungan sekolah dan komitmen kebiasaan berkelanjutan',
          sangatBaik:
            'Konsisten menjadi teladan dalam pemilahan sampah serta aktif mengajak warga sekolah menjaga kebersihan lingkungan.',
          baik:
            'Menunjukkan kepedulian dan disiplin memilah sampah selama kegiatan berlangsung.',
          cukup:
            'Mulai berpartisipasi menjaga kebersihan lingkungan saat diingatkan oleh guru atau tim.',
          kurang:
            'Belum menunjukkan kesadaran dan kepedulian terhadap pengelolaan sampah di sekitar.',
        },
      ],
      pelaporanRapor:
        'Ananda menunjukkan capaian Sangat Baik pada dimensi Penalaran Kritis dan Kolaborasi dalam kegiatan Audit Sampah & Ekonomi Sirkular Sekolah, serta Baik pada dimensi Kreativitas dan Kewargaan. Terus pertahankan kepedulian terhadap kelestarian lingkungan dalam keseharian.',
      evaluasiTindakLanjut:
        'Evaluasi Input–Proses–Keluaran–Hasil (IPOO): meninjau kesiapan alat timbang/komposter dan koordinasi jadwal antar-guru (Masukan), partisipasi murid serta kemitraan bank sampah dan orang tua (Proses), kualitas infografis dan unit kompos (Keluaran), serta penurunan residu sampah kelas dan keberlanjutan pembiasaan (Hasil) untuk perbaikan semester berikutnya.',
      stages: {
        orientasi:
          'Observasi volume sampah harian tiap blok kelas selama 3 hari dan pemetaan jenis sampah organik vs anorganik.',
        kontekstualisasi:
          'Pengolahan data timbangan sampah ke dalam persentase, rasio pengurangan, dan diagram batang lintas kelas.',
        aksiNyata:
          'Kampanye pemilahan bank sampah sekolah serta pembuatan kompos kelas dengan pencatatan berkala.',
        refleksi:
          'Pameran infografis data penurunan residu sampah dan refleksi kebiasaan ramah lingkungan siswa.',
      },
      assessmentRubric:
        'Asesmen formatif (observasi catatan anekdotal/checklist) dan asesmen sumatif penilaian kinerja dengan rubrik 4 predikat resmi (Sangat Baik, Baik, Cukup, Kurang).',
    },
  ],
  students: [
    {
      id: 'std-1',
      nis: '26270701',
      nisn: '0134589001',
      name: 'Aditya Pratama Wijaya',
      className: 'VII-A',
      gender: 'L',
      birthPlaceDate: 'Jakarta, 14 Maret 2014',
      religion: 'Islam',
      address: 'Jl. Melati Raya No. 12',
      parentName: 'Hendra Wijaya',
      parentPhone: '0812-8840-1122',
      status: 'Aktif',
    },
    {
      id: 'std-2',
      nis: '26270702',
      nisn: '0134589002',
      name: 'Aisyah Nurul Hidayah',
      className: 'VII-A',
      gender: 'P',
      birthPlaceDate: 'Bandung, 22 Mei 2014',
      religion: 'Islam',
      address: 'Jl. Kenanga Barat No. 8',
      parentName: 'Siti Aminah',
      parentPhone: '0813-4510-2299',
      status: 'Aktif',
    },
    {
      id: 'std-3',
      nis: '26270703',
      nisn: '0134589003',
      name: 'Bagas Satria Nugroho',
      className: 'VII-A',
      gender: 'L',
      birthPlaceDate: 'Semarang, 09 Januari 2014',
      religion: 'Kristen',
      address: 'Jl. Cempaka Putih No. 27',
      parentName: 'Bambang Nugroho',
      parentPhone: '0811-9023-4411',
      status: 'Aktif',
    },
    {
      id: 'std-4',
      nis: '26270704',
      nisn: '0134589004',
      name: 'Clarissa Putri Maharani',
      className: 'VII-A',
      gender: 'P',
      birthPlaceDate: 'Surabaya, 30 Agustus 2014',
      religion: 'Katolik',
      address: 'Jl. Anggrek Bulan No. 4',
      parentName: 'Antonius Budi',
      parentPhone: '0815-7721-9088',
      status: 'Aktif',
    },
    {
      id: 'std-5',
      nis: '26270705',
      nisn: '0134589005',
      name: 'Dimas Arya Saputra',
      className: 'VII-A',
      gender: 'L',
      birthPlaceDate: 'Yogyakarta, 17 November 2013',
      religion: 'Islam',
      address: 'Jl. Diponegoro No. 55',
      parentName: 'Agus Saputra',
      parentPhone: '0852-3310-6543',
      status: 'Aktif',
    },
    {
      id: 'std-6',
      nis: '26270706',
      nisn: '0134589006',
      name: 'Fathiya Zahra Ramadhani',
      className: 'VII-A',
      gender: 'P',
      birthPlaceDate: 'Bogor, 03 Juli 2014',
      religion: 'Islam',
      address: 'Jl. Flamboyan II No. 19',
      parentName: 'Nurhadi',
      parentPhone: '0812-6677-8810',
      status: 'Aktif',
    },
    {
      id: 'std-7',
      nis: '26270707',
      nisn: '0134589007',
      name: 'Gilang Ramadhan Putra',
      className: 'VII-A',
      gender: 'L',
      birthPlaceDate: 'Bekasi, 19 April 2014',
      religion: 'Islam',
      address: 'Jl. Merpati No. 31',
      parentName: 'Yusuf Ramadhan',
      parentPhone: '0819-4402-7765',
      status: 'Aktif',
    },
    {
      id: 'std-8',
      nis: '26270708',
      nisn: '0134589008',
      name: 'Nadia Kusuma Dewi',
      className: 'VII-A',
      gender: 'P',
      birthPlaceDate: 'Denpasar, 11 Februari 2014',
      religion: 'Hindu',
      address: 'Jl. Teratai Indah No. 6',
      parentName: 'I Made Suardana',
      parentPhone: '0813-8891-3302',
      status: 'Aktif',
    },
  ],
  attendance: [
    {
      id: 'att-2026-08-03',
      date: '2026-08-03',
      className: 'VII-A',
      records: {
        'std-1': { status: 'H' },
        'std-2': { status: 'H' },
        'std-3': { status: 'S', note: 'Demam, surat dokter terlampir' },
        'std-4': { status: 'H' },
        'std-5': { status: 'H' },
        'std-6': { status: 'H' },
        'std-7': { status: 'I', note: 'Acara keluarga' },
        'std-8': { status: 'H' },
      },
    },
    {
      id: 'att-2026-08-05',
      date: '2026-08-05',
      className: 'VII-A',
      records: {
        'std-1': { status: 'H' },
        'std-2': { status: 'H' },
        'std-3': { status: 'H' },
        'std-4': { status: 'H' },
        'std-5': { status: 'A', note: 'Tanpa keterangan, sudah dikonfirmasi WA' },
        'std-6': { status: 'H' },
        'std-7': { status: 'H' },
        'std-8': { status: 'H' },
      },
    },
    {
      id: 'att-2026-08-10',
      date: '2026-08-10',
      className: 'VII-A',
      records: {
        'std-1': { status: 'H' },
        'std-2': { status: 'H' },
        'std-3': { status: 'H' },
        'std-4': { status: 'H' },
        'std-5': { status: 'H' },
        'std-6': { status: 'H' },
        'std-7': { status: 'T', note: 'Terlambat 10 menit' },
        'std-8': { status: 'H' },
      },
    },
  ],
  journals: [
    {
      id: 'jrn-1',
      date: '2026-08-03',
      lessonHour: 'Jam 1 - 2',
      className: 'VII-A',
      tpId: 'tp-7-1',
      topicSummary: 'Operasi penjumlahan dan pengurangan bilangan bulat menggunakan garis bilangan.',
      deepLearningActivity:
        'Eksplorasi kartu suhu kota dunia dan permainan garis bilangan berpasangan (Bermakna & Menggembirakan).',
      presentCount: 6,
      absentCount: 2,
      reflection:
        'Mayoritas siswa antusias saat simulasi suhu; 2 siswa masih tertukar tanda negatif pada pengurangan beruntun.',
      followUp: 'Sediakan latihan terbimbing 10 menit di awal pertemuan berikutnya untuk 2 siswa tersebut.',
    },
    {
      id: 'jrn-2',
      date: '2026-08-05',
      lessonHour: 'Jam 3 - 4',
      className: 'VII-A',
      tpId: 'tp-7-2',
      topicSummary: 'Konversi pecahan, desimal, dan persen pada konteks label gizi.',
      deepLearningActivity:
        'Diskusi kelompok analisis 4 label kemasan jajanan kantin dan gallery walk (Berkesadaran & Bermakna).',
      presentCount: 7,
      absentCount: 1,
      reflection: 'Kolaborasi kelompok berjalan efektif, pemahaman konsep persen meningkat signifikan.',
      followUp: 'Hubungi orang tua Dimas Arya terkait ketidakhadiran tanpa keterangan.',
    },
  ],
  kktps: [
    {
      id: 'kktp-1',
      tpId: 'tp-7-1',
      approach: 'Interval Nilai',
      minScore: 75,
      criteriaSummary:
        '0–40 Perlu Bimbingan; 41–74 Cukup (Remedial pada bagian tertentu); 75–87 Baik (Tuntas); 88–100 Sangat Baik (Pengayaan).',
      rubricLevels: {
        baruBerkembang: 'Belum mampu membedakan arah operasi negatif pada garis bilangan.',
        layak: 'Mampu menghitung operasi bilangan bulat dasar namun keliru pada soal cerita bertingkat.',
        cakap: 'Mampu menyelesaikan operasi campuran bilangan bulat dan soal cerita kontekstual secara tepat.',
        mahir: 'Mampu menalar pola operasi bilangan bulat dan membuat pemodelan masalah sendiri.',
      },
    },
    {
      id: 'kktp-2',
      tpId: 'tp-7-2',
      approach: 'Rubrik',
      minScore: 75,
      criteriaSummary:
        'Peserta didik dianggap mencapai tujuan pembelajaran apabila minimal berada pada kriteria Cakap di 3 dari 4 indikator.',
      rubricLevels: {
        baruBerkembang: 'Kesulitan mengubah pecahan biasa menjadi bentuk desimal atau persen.',
        layak: 'Dapat mengonversi bentuk bilangan rasional sederhana dengan bantuan tabel.',
        cakap: 'Mampu membandingkan rasio dan menghitung diskon/persentase secara mandiri dan akurat.',
        mahir: 'Mampu membandingkan efisiensi harga majemuk serta mengomunikasikan argumen matematis.',
      },
    },
    {
      id: 'kktp-3',
      tpId: 'tp-7-3',
      approach: 'Deskripsi Kriteria',
      minScore: 75,
      criteriaSummary:
        'Memadai apabila siswa mampu memodelkan kalimat sehari-hari ke bentuk aljabar dan menyederhanakan suku sejenis dengan benar.',
      rubricLevels: {
        baruBerkembang: 'Belum memahami perbedaan variabel dan konstanta.',
        layak: 'Dapat mengidentifikasi suku sejenis namun masih keliru operasi tanda.',
        cakap: 'Mampu menyederhanakan bentuk aljabar dan menyusun model kontekstual.',
        mahir: 'Mampu membuktikan kesetaraan dua bentuk aljabar dan menerapkannya pada pola bilangan.',
      },
    },
  ],
  questions: [
    {
      id: 'q-1',
      category: 'Sumatif Lingkup Materi (UH)',
      tpId: 'tp-7-1',
      questionNumber: 1,
      indicator: 'Menentukan selisih suhu dua kota dengan bilangan bulat negatif.',
      cognitiveLevel: 'C3 (Aplikasi)',
      questionType: 'Pilihan Ganda',
      promptText:
        'Suhu di puncak gunung pada pagi hari adalah -4°C. Menjelang siang hari suhu naik sebesar 11°C. Berapakah suhu di puncak gunung pada siang hari?',
      options: ['A. -15°C', 'B. -7°C', 'C. 7°C', 'D. 15°C'],
      answerKey: 'C. 7°C (-4 + 11 = 7)',
      maxScore: 20,
    },
    {
      id: 'q-2',
      category: 'Sumatif Lingkup Materi (UH)',
      tpId: 'tp-7-1',
      questionNumber: 2,
      indicator: 'Menyelesaikan operasi hitung campuran bilangan bulat dalam permainan skor.',
      cognitiveLevel: 'C3 (Aplikasi)',
      questionType: 'Pilihan Ganda',
      promptText:
        'Dalam sebuah kompetisi sains, jawaban benar bernilai +4, salah bernilai -2, dan tidak dijawab -1. Dari 25 soal, Rina menjawab benar 18 soal dan salah 4 soal. Berapakah total skor Rina?',
      options: ['A. 61', 'B. 64', 'C. 68', 'D. 72'],
      answerKey: 'A. 61 ((18×4) + (4×-2) + (3×-1) = 72 - 8 - 3 = 61)',
      maxScore: 20,
    },
    {
      id: 'q-3',
      category: 'Sumatif Lingkup Materi (UH)',
      tpId: 'tp-7-2',
      questionNumber: 3,
      indicator: 'Mengurutkan bilangan rasional dalam bentuk pecahan, desimal, dan persen.',
      cognitiveLevel: 'C4 (Analisis)',
      questionType: 'Pilihan Ganda',
      promptText:
        'Urutan bilangan berikut dari yang terkecil hingga terbesar adalah: 0,65 ; 5/8 ; 62% ; 0,7',
      options: [
        'A. 62% ; 5/8 ; 0,65 ; 0,7',
        'B. 5/8 ; 62% ; 0,65 ; 0,7',
        'C. 62% ; 0,65 ; 5/8 ; 0,7',
        'D. 0,65 ; 62% ; 5/8 ; 0,7',
      ],
      answerKey: 'A. 62% (0,62) ; 5/8 (0,625) ; 0,65 ; 0,7',
      maxScore: 20,
    },
    {
      id: 'q-4',
      category: 'Sumatif Lingkup Materi (UH)',
      tpId: 'tp-7-2',
      questionNumber: 4,
      indicator: 'Menghitung harga akhir setelah diskon bertingkat pada masalah belanja.',
      cognitiveLevel: 'C4 (Analisis)',
      questionType: 'Uraian',
      promptText:
        'Sebuah toko buku memberikan diskon 20% untuk semua tas sekolah. Jika harga awal sebuah tas adalah Rp180.000,00, berapa rupiah yang harus dibayar oleh pembeli?',
      options: [],
      answerKey: 'Diskon = 20% × 180.000 = 36.000. Harga bayar = 180.000 - 36.000 = Rp144.000,00.',
      maxScore: 20,
    },
    {
      id: 'q-5',
      category: 'Sumatif Lingkup Materi (UH)',
      tpId: 'tp-7-3',
      questionNumber: 5,
      indicator: 'Menyederhanakan bentuk aljabar dari masalah kontekstual keliling bangun.',
      cognitiveLevel: 'C4 (Analisis)',
      questionType: 'Uraian',
      promptText:
        'Sebuah taman berbentuk persegi panjang memiliki panjang (3x + 4) meter dan lebar (2x - 1) meter. Nyatakan keliling taman tersebut dalam bentuk aljabar paling sederhana!',
      options: [],
      answerKey: 'K = 2((3x + 4) + (2x - 1)) = 2(5x + 3) = (10x + 6) meter.',
      maxScore: 20,
    },
  ],
  scores: [
    { studentId: 'std-1', formatif: 86, tugas: 88, praktik: 84, sumatifUh: 85, sts: 82, sas: 86 },
    { studentId: 'std-2', formatif: 92, tugas: 94, praktik: 90, sumatifUh: 92, sts: 90, sas: 94 },
    { studentId: 'std-3', formatif: 70, tugas: 74, praktik: 72, sumatifUh: 64, sts: 68, sas: 70 },
    { studentId: 'std-4', formatif: 88, tugas: 90, praktik: 92, sumatifUh: 86, sts: 88, sas: 89 },
    { studentId: 'std-5', formatif: 64, tugas: 68, praktik: 70, sumatifUh: 58, sts: 62, sas: 65 },
    { studentId: 'std-6', formatif: 82, tugas: 85, praktik: 80, sumatifUh: 78, sts: 80, sas: 82 },
    { studentId: 'std-7', formatif: 76, tugas: 78, praktik: 75, sumatifUh: 74, sts: 72, sas: 76 },
    { studentId: 'std-8', formatif: 90, tugas: 88, praktik: 92, sumatifUh: 88, sts: 86, sas: 90 },
  ],
  itemAnalysis: [
    {
      id: 'ia-uh1',
      title: 'Analisis Butir UH 1 — Bilangan Bulat, Rasional & Aljabar Dasar',
      category: 'Sumatif Lingkup Materi (UH)',
      questionIds: ['q-1', 'q-2', 'q-3', 'q-4', 'q-5'],
      matrix: {
        'std-1': { 'q-1': 20, 'q-2': 20, 'q-3': 20, 'q-4': 15, 'q-5': 10 },
        'std-2': { 'q-1': 20, 'q-2': 20, 'q-3': 20, 'q-4': 18, 'q-5': 14 },
        'std-3': { 'q-1': 20, 'q-2': 0, 'q-3': 20, 'q-4': 14, 'q-5': 10 },
        'std-4': { 'q-1': 20, 'q-2': 20, 'q-3': 20, 'q-4': 16, 'q-5': 10 },
        'std-5': { 'q-1': 20, 'q-2': 0, 'q-3': 0, 'q-4': 20, 'q-5': 18 },
        'std-6': { 'q-1': 20, 'q-2': 20, 'q-3': 20, 'q-4': 10, 'q-5': 8 },
        'std-7': { 'q-1': 20, 'q-2': 20, 'q-3': 0, 'q-4': 18, 'q-5': 16 },
        'std-8': { 'q-1': 20, 'q-2': 20, 'q-3': 20, 'q-4': 16, 'q-5': 12 },
      },
    },
  ],
  remedials: [
    {
      id: 'rem-1',
      studentId: 'std-3',
      tpId: 'tp-7-1',
      type: 'Remedial',
      date: '2026-08-12',
      method: 'Bimbingan Kelompok Kecil & Latihan Garis Bilangan',
      initialScore: 70,
      finalScore: 78,
      notes: 'Sudah memahami pengurangan bilangan negatif setelah latihan visual.',
      completed: true,
    },
    {
      id: 'rem-2',
      studentId: 'std-5',
      tpId: 'tp-7-2',
      type: 'Remedial',
      date: '2026-08-14',
      method: 'Bimbingan Individu & Penugasan Terstruktur',
      initialScore: 64,
      finalScore: 72,
      notes: 'Perlu pendampingan lanjutan konversi pecahan campuran ke persen.',
      completed: false,
    },
    {
      id: 'rem-3',
      studentId: 'std-2',
      tpId: 'tp-7-2',
      type: 'Pengayaan',
      date: '2026-08-14',
      method: 'Proyek Eksplorasi Bunga Majemuk Sederhana & Perbandingan Bertingkat',
      initialScore: 92,
      finalScore: 95,
      notes: 'Menyelesaikan tantangan pemodelan diskon berantai dengan sangat baik.',
      completed: true,
    },
  ],
  achievements: [
    {
      id: 'ach-1',
      studentId: 'std-2',
      category: 'Akademik',
      title: 'Juara 1 Olimpiade Matematika Tingkat Kota (OSN-K)',
      level: 'Kabupaten/Kota',
      rank: 'Juara 1',
      date: '2026-09-18',
      organizer: 'Dinas Pendidikan Kota Nusantara',
    },
    {
      id: 'ach-2',
      studentId: 'std-4',
      category: 'Non-Akademik',
      title: 'Medali Perak Lomba Karya Tulis Ilmiah Remaja',
      level: 'Provinsi',
      rank: 'Juara 2',
      date: '2026-10-05',
      organizer: 'Balai Pengembangan Talenta Provinsi',
    },
    {
      id: 'ach-3',
      studentId: 'std-1',
      category: 'Kokurikuler',
      title: 'Koordinator Terbaik Proyek Audit Sampah Kelas VII',
      level: 'Sekolah',
      rank: 'Terbaik 1',
      date: '2026-11-12',
      organizer: 'SMP Negeri 1 Nusantara',
    },
  ],
  reportExtras: [
    {
      studentId: 'std-1',
      customDescription: '',
      kokurikulerNote:
        'Menunjukkan perkembangan sangat baik pada dimensi Kolaborasi dan Penalaran Kritis dalam proyek Audit Sampah Sekolah.',
      homeroomNote: 'Pertahankan kedisiplinan, keaktifan diskusi, dan semangat membantu rekan sekelas.',
      extracurriculars: [
        { name: 'Pramuka', predicate: 'Sangat Baik', description: 'Aktif dalam kegiatan kepanduan dan kerja tim.' },
        { name: 'Klub Robotika', predicate: 'Baik', description: 'Mampu merakit sensor dasar dengan rapi.' },
      ],
    },
    {
      studentId: 'std-2',
      customDescription: '',
      kokurikulerNote:
        'Sangat menonjol pada dimensi Penalaran Kritis dan Komunikasi saat mempresentasikan data pengurangan sampah.',
      homeroomNote: 'Prestasi akademik luar biasa; terus kembangkan ketekunan dan kerendahan hati.',
      extracurriculars: [
        { name: 'KIR Matematika', predicate: 'Sangat Baik', description: 'Sangat tekun memecahkan soal olimpiade.' },
      ],
    },
  ],
  inventory: [
    {
      id: 'inv-1',
      code: 'INV-VIIA-01',
      name: 'Meja & Kursi Siswa Kayu Jati (Set)',
      quantity: 32,
      condition: 'Baik',
      procurementDate: '2025-07-01',
      fundingSource: 'BOS Reguler',
      notes: 'Lengkap sesuai jumlah kapasitas ruang kelas.',
    },
    {
      id: 'inv-2',
      code: 'INV-VIIA-02',
      name: 'Proyektor LCD Epson EB-X500',
      quantity: 1,
      condition: 'Baik',
      procurementDate: '2025-09-12',
      fundingSource: 'BOS Reguler',
      notes: 'Terpasang di plafon, kabel HDMI berfungsi normal.',
    },
    {
      id: 'inv-3',
      code: 'INV-VIIA-03',
      name: 'Papan Tulis Whiteboard Magnetik 120×240 cm',
      quantity: 1,
      condition: 'Baik',
      procurementDate: '2024-06-15',
      fundingSource: 'BOSDA',
      notes: 'Permukaan bersih, dilengkapi tempat spidol.',
    },
    {
      id: 'inv-4',
      code: 'INV-VIIA-04',
      name: 'Rak Buku Sudut Baca & Literasi',
      quantity: 2,
      condition: 'Rusak Ringan',
      procurementDate: '2023-08-20',
      fundingSource: 'Komite Sekolah',
      notes: '1 engsel pintu bawah perlu diperbaiki.',
    },
  ],
  parentLogs: [
    {
      id: 'pl-1',
      date: '2026-08-06',
      studentId: 'std-5',
      parentName: 'Agus Saputra',
      category: 'Kehadiran',
      channel: 'WhatsApp',
      summary:
        'Konfirmasi ketidakhadiran Dimas pada 5 Agustus 2026 tanpa surat izin serta komunikasi jadwal belajar rumah.',
      followUp: 'Orang tua berkomitmen mengantar tepat waktu dan memantau tugas remedial bilangan rasional.',
      status: 'Dalam Pemantauan',
    },
    {
      id: 'pl-2',
      date: '2026-09-20',
      studentId: 'std-2',
      parentName: 'Siti Aminah',
      category: 'Prestasi',
      channel: 'Tatap Muka',
      summary:
        'Koordinasi persiapan pembinaan lanjutan pasca juara 1 OSN-K Matematika serta penyesuaian jadwal latihan.',
      followUp: 'Orang tua menyetujui jadwal pengayaan setiap Rabu sore di perpustakaan.',
      status: 'Selesai',
    },
  ],
};
