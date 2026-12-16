import { MONTHS_BY_SEMESTER } from '../data/seedData.ts';
import type {
  CapaianPembelajaran,
  DimensiProfilLulusan,
  PromesScheduleItem,
  RppPembelajaranMendalam,
  RppRubrikRow,
  SchoolProfile,
  Semester,
  TujuanPembelajaran,
} from '../types.ts';

export function buildDefaultRppRubrikRows(topic = 'Materi Pembelajaran'): RppRubrikRow[] {
  return [
    {
      id: 'rpp-rub-1',
      indikator: 'Keaktifan Eksplorasi & Bertanya',
      baruMemulai: `Jarang mengajukan pertanyaan atau belum berpartisipasi aktif dalam menggali konsep ${topic}.`,
      berkembang: `Mengajukan pertanyaan relevan sesekali terkait ${topic}, namun masih perlu dorongan guru.`,
      cakap: `Mengajukan pertanyaan yang relevan secara aktif dan menunjukkan rasa ingin tahu terhadap ${topic}.`,
      mahir: `Mengajukan pertanyaan mendalam dan kritis tentang ${topic} hingga memicu diskusi kelas lebih lanjut.`,
    },
    {
      id: 'rpp-rub-2',
      indikator: 'Kerja Sama & Kolaborasi',
      baruMemulai: 'Belum berpartisipasi aktif dalam diskusi kelompok atau kurang menghargai peran rekan.',
      berkembang: 'Berpartisipasi dalam diskusi kelompok sesuai tugas dasar, namun masih perlu diarahkan.',
      cakap: 'Berkontribusi aktif dalam diskusi kelompok, mendengarkan, dan menghargai pendapat anggota lain.',
      mahir: 'Memimpin kolaborasi kelompok secara inklusif, memfasilitasi pembagian peran, dan menyelaraskan solusi tim.',
    },
    {
      id: 'rpp-rub-3',
      indikator: 'Kreativitas & Pemecahan Masalah',
      baruMemulai: `Belum memberikan ide atau pemecahan masalah yang relevan dengan ${topic}.`,
      berkembang: `Memberikan ide atau solusi umum terkait ${topic}, tetapi masih perlu dikembangkan.`,
      cakap: `Memberikan ide atau solusi kontekstual yang tepat dan relevan dengan ${topic}.`,
      mahir: `Menghasilkan gagasan/solusi kreatif, orisinal, dan aplikatif dengan pemahaman mendalam tentang ${topic}.`,
    },
    {
      id: 'rpp-rub-4',
      indikator: 'Kemampuan Komunikasi',
      baruMemulai: 'Masih kesulitan menyampaikan gagasan hasil belajar dengan bahasa yang runtut.',
      berkembang: 'Menyampaikan ide cukup jelas, namun masih perlu perbaikan struktur dan ketepatan istilah.',
      cakap: 'Menyampaikan ide dan kesimpulan secara jelas, terstruktur, serta menggunakan bahasa yang tepat.',
      mahir: 'Menyampaikan temuan dan argumen sangat efektif, persuasif, berbasis bukti, dan mudah dipahami audiens.',
    },
  ];
}

/**
 * Daftar slot pekan efektif pembelajaran dalam satu semester (18–20 pekan),
 * menyisakan pekan awal semester (MPLS Juli-1), STS/PTS, dan SAS/ASAS akhir semester.
 */
const EFFECTIVE_WEEK_SLOTS: Record<Semester, string[]> = {
  Ganjil: [
    'Juli-2',
    'Juli-3',
    'Juli-4',
    'Agustus-1',
    'Agustus-2',
    'Agustus-3',
    'Agustus-4',
    'September-1',
    'September-2',
    'September-3',
    // September-4 cadangan STS/PTS
    'Oktober-1',
    'Oktober-2',
    'Oktober-3',
    'Oktober-4',
    'November-1',
    'November-2',
    'November-3',
    'November-4',
    'Desember-1',
  ],
  Genap: [
    'Januari-1',
    'Januari-2',
    'Januari-3',
    'Januari-4',
    'Februari-1',
    'Februari-2',
    'Februari-3',
    'Februari-4',
    'Maret-1',
    'Maret-2',
    // Maret-3 cadangan STS/PTS
    'April-1',
    'April-2',
    'April-3',
    'April-4',
    'Mei-1',
    'Mei-2',
    'Mei-3',
    'Mei-4',
    'Juni-1',
  ],
};

function getAllSemesterWeekSlots(semester: Semester): string[] {
  const months = MONTHS_BY_SEMESTER[semester];
  const slots: string[] = [];
  for (const m of months) {
    for (let w = 1; w <= 4; w += 1) {
      slots.push(`${m}-${w}`);
    }
  }
  return slots;
}

/**
 * Format array pekan seperti ['Juli-2', 'Juli-3', 'Agustus-1'] menjadi
 * string yang mudah dibaca: "Juli Pekan 2 – Agustus Pekan 1 (3 pekan)".
 */
export function formatPromesWeeksSummary(activeWeeks: string[]): string {
  if (!activeWeeks || activeWeeks.length === 0) {
    return 'Belum dijadwalkan pada Promes';
  }
  const parseLabel = (key: string) => {
    const [month, week] = key.split('-');
    return month && week ? `${month} Pekan ${week}` : key;
  };
  if (activeWeeks.length === 1) {
    return `${parseLabel(activeWeeks[0])} (1 pekan)`;
  }
  const first = parseLabel(activeWeeks[0]);
  const last = parseLabel(activeWeeks[activeWeeks.length - 1]);
  return `${first} – ${last} (${activeWeeks.length} pekan)`;
}

/**
 * Membagikan pekan efektif Promes secara otomatis dan berurutan per kelompok
 * (Jenjang/Kelas + Semester) sesuai proporsi alokasi JP tiap TP.
 */
export function buildAutoPromesSchedule(
  tps: TujuanPembelajaran[],
  fallbackGradeLevel = 'Kelas VII',
): PromesScheduleItem[] {
  if (tps.length === 0) return [];

  const groups = new Map<string, { semester: Semester; items: TujuanPembelajaran[] }>();
  const ordered = [...tps].sort((a, b) => a.orderIndex - b.orderIndex);

  for (const tp of ordered) {
    const gradeKey = (tp.gradeLevel || fallbackGradeLevel || 'Umum').trim();
    const groupKey = `${gradeKey}__${tp.semester}`;
    const bucket = groups.get(groupKey);
    if (bucket) {
      bucket.items.push(tp);
    } else {
      groups.set(groupKey, { semester: tp.semester, items: [tp] });
    }
  }

  const resultMap = new Map<string, PromesScheduleItem>();

  for (const { semester, items } of groups.values()) {
    const effectiveSlots = EFFECTIVE_WEEK_SLOTS[semester];
    const allSlots = getAllSemesterWeekSlots(semester);
    const pool = items.length > effectiveSlots.length ? allSlots : effectiveSlots;
    const totalSlots = pool.length;
    const totalJp = items.reduce((sum, item) => sum + Math.max(1, item.jpAllocation || 4), 0);

    // Hitung jumlah pekan per TP secara proporsional terhadap JP, minimal 1 pekan
    const counts = items.map((item) => {
      const jp = Math.max(1, item.jpAllocation || 4);
      return Math.max(1, Math.round((jp / totalJp) * totalSlots));
    });

    // Koreksi total pekan agar tepat mengisi slot efektif tanpa melewati batas semester
    let currentSum = counts.reduce((a, b) => a + b, 0);
    while (currentSum > totalSlots) {
      let maxIdx = 0;
      for (let i = 1; i < counts.length; i += 1) {
        if (counts[i] > counts[maxIdx]) maxIdx = i;
      }
      if (counts[maxIdx] <= 1) break;
      counts[maxIdx] -= 1;
      currentSum -= 1;
    }
    let addCursor = 0;
    while (currentSum < totalSlots && items.length > 0) {
      // Utamakan TP dengan alokasi JP lebih besar saat menambah sisa pekan
      const targetIdx = addCursor % items.length;
      counts[targetIdx] += 1;
      currentSum += 1;
      addCursor += 1;
    }

    let cursor = 0;
    for (let i = 0; i < items.length; i += 1) {
      const take = counts[i];
      const activeWeeks = pool.slice(cursor, cursor + take);
      cursor += take;
      resultMap.set(items[i].id, {
        tpId: items[i].id,
        semester,
        activeWeeks: activeWeeks.length > 0 ? activeWeeks : [pool[Math.min(i, pool.length - 1)]],
      });
    }
  }

  return ordered.map((tp) => resultMap.get(tp.id) || { tpId: tp.id, semester: tp.semester, activeWeeks: [] });
}

/**
 * Mengurutkan activeWeeks sesuai kalender semester.
 */
export function sortSemesterWeeks(activeWeeks: string[], semester: Semester): string[] {
  const order = new Map<string, number>();
  getAllSemesterWeekSlots(semester).forEach((slot, idx) => order.set(slot, idx));
  return [...activeWeeks].sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999));
}

function getCrossSubjectSuggestions(subject: string): string {
  const lower = subject.toLowerCase();
  if (lower.includes('matematika')) {
    return 'Informatika (pengolahan data/spreadsheet), Ilmu Pengetahuan Alam (pengukuran dan pemodelan), serta Bahasa Indonesia (interpretasi informasi kontekstual).';
  }
  if (lower.includes('bahasa indonesia')) {
    return 'Ilmu Pengetahuan Sosial (isu sosial & budaya), Pendidikan Pancasila (nilai kebangsaan & literasi kritis), serta Informatika (publikasi karya digital).';
  }
  if (lower.includes('bahasa inggris')) {
    return 'Bahasa Indonesia (struktur teks & komunikasi lintas budaya), Informatika (literasi media digital), serta Seni Budaya (ekspresi kreatif).';
  }
  if (lower.includes('ipas') || lower.includes('ipa') || lower.includes('fisika') || lower.includes('kimia') || lower.includes('biologi')) {
    return 'Matematika (pengolahan data & grafik eksperimen), Bahasa Indonesia (laporan ilmiah), serta Informatika (simulasi dan presentasi digital).';
  }
  if (lower.includes('ips') || lower.includes('ekonomi') || lower.includes('sejarah') || lower.includes('geografi') || lower.includes('sosiologi')) {
    return 'Pendidikan Pancasila (kewargaan & keberagaman), Matematika (literasi data statistik), serta Bahasa Indonesia (penulisan analisis kritis).';
  }
  if (lower.includes('informatika') || lower.includes('koding')) {
    return 'Matematika (logika dan algoritma), Bahasa Indonesia (dokumentasi proyek), serta IPAS/IPA (penerapan solusi berbasis data).';
  }
  if (lower.includes('agama') || lower.includes('pai')) {
    return 'Pendidikan Pancasila (toleransi dan akhlak mulia), Bahasa Indonesia (refleksi dan dakwah santun), serta Seni Budaya (kearifan lokal religius).';
  }
  if (lower.includes('pjok') || lower.includes('jasmani')) {
    return 'Biologi/IPA (anatomi dan kebugaran tubuh), Matematika (pengukuran skor & waktu), serta Kesehatan (pola hidup bersih dan sehat).';
  }
  if (lower.includes('seni') || lower.includes('prakarya')) {
    return 'Bahasa Indonesia (apresiasi karya), IPS/Ekonomi (nilai wirausaha kreatif), serta Informatika (desain dan dokumentasi karya digital).';
  }
  return 'Bahasa Indonesia (komunikasi dan laporan), Matematika (literasi numerasi), serta Informatika (pemanfaatan media digital kolaboratif).';
}

function getDigitalToolSuggestions(subject: string): string {
  const lower = subject.toLowerCase();
  if (lower.includes('matematika')) {
    return 'GeoGebra / Desmos, spreadsheet digital, proyektor interaktif, dan lembar kerja kolaboratif daring.';
  }
  if (lower.includes('ipas') || lower.includes('ipa') || lower.includes('fisika') || lower.includes('kimia') || lower.includes('biologi')) {
    return 'Simulasi PhET Interactive, video fenomena sains, aplikasi pengolah data sederhana, dan kuis interaktif digital.';
  }
  if (lower.includes('informatika') || lower.includes('koding')) {
    return 'Perangkat komputer/chromebook, platform pemrograman visual/teks, repository proyek sederhana, dan lembar kerja digital.';
  }
  if (lower.includes('bahasa')) {
    return 'Media audio-visual autentik, kamus daring, aplikasi pengolah kata kolaboratif, dan platform presentasi digital.';
  }
  return 'Tayangan presentasi interaktif, sumber belajar digital terkurasi Kemendikdasmen, video kontekstual, dan LKPD digital.';
}

function distributeJpPerMeeting(meetingCount: number, totalJp: number): number[] {
  const safeMeetings = Math.max(1, meetingCount);
  const safeJp = Math.max(safeMeetings, totalJp);
  const base = Math.floor(safeJp / safeMeetings);
  let remainder = safeJp % safeMeetings;
  const arr: number[] = [];
  for (let i = 0; i < safeMeetings; i += 1) {
    arr.push(base + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder -= 1;
  }
  return arr;
}

/**
 * Menyusun satu RPP Pembelajaran Mendalam lengkap berdasarkan satu TP, CP induk,
 * jadwal pekan efektif Promes, serta profil sekolah.
 */
export function buildRppFromTpAndPromes(params: {
  tp: TujuanPembelajaran;
  cp?: CapaianPembelajaran;
  promes?: PromesScheduleItem;
  profile: SchoolProfile;
  subject?: string;
  phase?: string;
}): RppPembelajaranMendalam {
  const { tp, cp, promes, profile } = params;
  const subject = (params.subject || profile.subject || 'Mata Pelajaran').trim();
  const phase = (params.phase || cp?.phase || profile.phase || 'Fase D').trim();
  const grade = (tp.gradeLevel || profile.gradeLevel || 'Kelas VII').trim();
  const activeWeeks = promes?.activeWeeks?.length
    ? sortSemesterWeeks(promes.activeWeeks, tp.semester)
    : [];
  const jpTotal = Math.max(2, Number(tp.jpAllocation) || 4);
  const meetingCount = Math.max(
    1,
    Math.min(8, activeWeeks.length > 0 ? activeWeeks.length : Math.ceil(jpTotal / 2)),
  );
  const jpChunks = distributeJpPerMeeting(meetingCount, jpTotal);
  const scheduleSummary = formatPromesWeeksSummary(activeWeeks);
  const scopeText = (tp.learningScope || tp.materialTopic).trim();
  const profil: DimensiProfilLulusan[] =
    tp.profilLulusan && tp.profilLulusan.length > 0
      ? tp.profilLulusan
      : ['Penalaran Kritis', 'Kolaborasi', 'Komunikasi'];

  const perMeetingMemahami = jpChunks
    .slice(0, Math.max(1, Math.ceil(meetingCount / 2)))
    .map((jp, idx) => {
      const weekLabel = activeWeeks[idx] ? ` (${activeWeeks[idx].replace('-', ' Pekan ')})` : '';
      return `Pertemuan ${idx + 1}${weekLabel} · ${jp} JP: Peserta didik membangun kesadaran terhadap tujuan pembelajaran dan mengonstruksi pengetahuan aktif terkait "${tp.materialTopic}" (${scopeText}) meliputi pengetahuan esensial, pengetahuan aplikatif, serta pengetahuan nilai dan karakter melalui pengamatan fenomena nyata dan diskusi eksploratif.`;
    })
    .join('\n');

  const applyStartIdx = meetingCount > 1 ? Math.ceil(meetingCount / 2) : 0;
  const perMeetingMengaplikasi = jpChunks
    .slice(applyStartIdx)
    .map((jp, idx) => {
      const meetingNo = applyStartIdx + idx + 1;
      const weekLabel = activeWeeks[meetingNo - 1]
        ? ` (${activeWeeks[meetingNo - 1].replace('-', ' Pekan ')})`
        : '';
      return `Pertemuan ${meetingNo}${weekLabel} · ${jp} JP: Dalam kelompok kolaboratif, peserta didik memperdalam pemahaman dan mengaplikasikan konsep "${tp.materialTopic}" secara kontekstual pada persoalan hidup dan kehidupan sehari-hari, mendokumentasikan temuan pada LKPD, serta mempresentasikan karya/solusi untuk memperoleh umpan balik.`;
    })
    .join('\n');

  const assessmentNote = tp.assessmentIdea?.trim();

  const totalMinutes = jpTotal * 40;
  const awalMin = Math.min(15, Math.max(10, Math.round(totalMinutes * 0.1)));
  const penutupMin = Math.min(15, Math.max(10, Math.round(totalMinutes * 0.1)));
  const coreMin = Math.max(30, totalMinutes - awalMin - penutupMin);
  const memMin = Math.round(coreMin * 0.35);
  const mengMin = Math.round(coreMin * 0.4);
  const merMin = Math.max(15, coreMin - memMin - mengMin);

  return {
    id: `rpp-auto-${tp.id}`,
    tpId: tp.id,
    title: `${tp.materialTopic} (${tp.code})`,
    meetingCount,
    jpTotal,
    dateCreated: new Date().toISOString().slice(0, 10),
    identifikasi: {
      pesertaDidik: `1. Pengetahuan Awal\n• Kesiapan belajar peserta didik ${grade} (${profile.className}) pada ${phase} terkait konsep prasyarat "${tp.materialTopic}" bervariasi.\n2. Minat dan Motivasi\n• Ketertarikan terhadap contoh kontekstual dan keterkaitan materi dengan kehidupan sehari-hari.\n3. Latar Belakang Belajar\n• Pengalaman belajar sebelumnya di kelas serta dukungan belajar sekolah dan keluarga.\n4. Kebutuhan Belajar\n• Diferensiasi gaya belajar visual, kinestetik, dan analitis beserta pendampingan bertahap bagi kelompok dasar hingga tantangan lanjutan bagi kelompok mahir.`,
      materiPelajaran: `Cakupan Pengetahuan: ${subject} — ${tp.materialTopic} mencakup pengetahuan faktual, konseptual, prosedural, dan metakognitif pada lingkup ${scopeText}.\n\nKeterkaitan dengan Kehidupan Nyata: Penerapan konsep "${tp.materialTopic}" dalam pemecahan masalah autentik sehari-hari (Jadwal Promes: ${scheduleSummary}).\n\nNilai dan Kesadaran yang Dibangun: Menumbuhkan karakter sesuai ${profil.join(', ')}.`,
      dimensiProfil: profil,
    },
    desain: {
      capaianPembelajaran: cp ? `${cp.element}: ${cp.description}` : '-',
      lintasDisiplin: getCrossSubjectSuggestions(subject),
      tujuanPembelajaran: `Peserta didik mampu:\n1. Memahami konsep esensial ${tp.materialTopic} (${tp.code}).\n2. ${tp.description}`,
      topikPembelajaran: `${tp.materialTopic} (${grade} · Semester ${tp.semester} · Jadwal Promes: ${scheduleSummary})`,
      praktikPedagogis:
        'Model Pembelajaran: Pembelajaran Berbasis Masalah (Problem-Based Learning) / Inkuiri Kolaboratif.\nMetode Pembelajaran: Eksplorasi kasus nyata, diskusi kelompok, dan presentasi karya.\n• Berkesadaran: Membangun kesadaran proses berpikir ilmiah.\n• Bermakna: Mengaitkan materi langsung dengan persoalan kontekstual.\n• Menggembirakan: Aktivitas kolaboratif yang aktif dan partisipatif.',
      kemitraan: `• Murid sebagai mitra aktif diskusi dan umpan balik sejawat\n• Guru lintas mata pelajaran di ${profile.schoolName}\n• Orang tua/wali, komunitas sekitar, atau praktisi sebagai sumber belajar kontekstual`,
      lingkunganPembelajaran:
        'Ruang Fisik:\n• Ruang kelas fleksibel untuk kerja kelompok kecil dan presentasi.\nRuang Virtual:\n• LMS/grup kelas dan tautan sumber belajar digital.\nBudaya Belajar:\n• Aman, nyaman, saling memuliakan, serta menghargai keberanian bertanya dan berpendapat.',
      pemanfaatanDigital: `• Bahan Ajar & LKPD Digital: Mendukung eksplorasi mandiri.\n• Media Interaktif: ${getDigitalToolSuggestions(subject)}\n• Asesmen & Portofolio Daring: Kuis formatif dan dokumentasi karya.`,
    },
    pengalamanBelajar: {
      awalDurasi: `${awalMin} menit`,
      awalPrinsip: ['Berkesadaran', 'Bermakna', 'Menggembirakan'],
      awal: `Guru membuka pembelajaran dengan salam, doa, dan cek kesiapan peserta didik.\nOrientasi Bermakna: Menampilkan fenomena/pertanyaan pemantik nyata terkait "${tp.materialTopic}".\nApersepsi Kontekstual: Mengingat kembali pengalaman dan materi prasyarat.\nMotivasi Menggembirakan: Menyampaikan tujuan pembelajaran (${tp.code}) dan jadwal Promes (${scheduleSummary}).`,
      memahamiDurasi: `${memMin} menit`,
      memahami: {
        prinsip: ['Berkesadaran', 'Bermakna'],
        aktivitas: perMeetingMemahami,
      },
      mengaplikasiDurasi: `${mengMin} menit`,
      mengaplikasi: {
        prinsip: ['Bermakna', 'Menggembirakan'],
        aktivitas: perMeetingMengaplikasi,
      },
      merefleksiDurasi: `${merMin} menit`,
      merefleksi: {
        prinsip: ['Berkesadaran', 'Bermakna'],
        aktivitas: `• Diskusi Reflektif: Peserta didik mengevaluasi proses dan hasil tindakan nyata pada materi "${tp.materialTopic}", melatih regulasi diri, dan mengenali strategi belajar paling efektif.\n• Presentasi & Umpan Balik: Saling memberi umpan balik konstruktif antar-kelompok serta menentukan tindak lanjut belajar mandiri.`,
      },
      penutupDurasi: `${penutupMin} menit`,
      penutupPrinsip: ['Berkesadaran', 'Bermakna'],
      penutup: `• Guru bersama peserta didik menyimpulkan poin inti "${tp.materialTopic}" dan merefleksikan relevansinya.\n• Guru memberikan umpan balik konstruktif serta merencanakan kegiatan pertemuan berikutnya sesuai alur Promes.`,
    },
    asesmen: {
      awal: `Kuis Diagnostik & Pertanyaan Pemantik:\nMengukur kesiapan belajar dan penguasaan prasyarat terkait "${tp.materialTopic}" sebelum kegiatan inti.`,
      proses:
        assessmentNote ||
        `Observasi Kinerja, Diskusi & Presentasi:\n• Pencatatan keterlibatan, penalaran kritis, dan pengisian LKPD.\n• Penilaian diri (self assessment) & umpan balik sejawat (peer assessment) mengacu Rubrik Penilaian terlampir.`,
      akhir: `Asesmen Sumatif Kognitif & Aplikasi (${tp.code}):\nPenilaian kinerja/proyek/produk kontekstual, laporan/portofolio, atau tes tertulis sesuai indikator ${scopeText} berpedoman KKTP minimal ${profile.kktpThreshold} beserta rencana tindak lanjut.`,
    },
    rubrikPenilaian: buildDefaultRppRubrikRows(tp.materialTopic),
  };
}

/**
 * Menghasilkan seluruh daftar RPP Mendalam yang terhubung 1-per-1 dengan setiap TP
 * pada ATP serta jadwal pekan efektif Promes.
 */
export function buildAutoRppsFromAtpAndPromes(params: {
  tps: TujuanPembelajaran[];
  cps: CapaianPembelajaran[];
  promes: PromesScheduleItem[];
  profile: SchoolProfile;
  subject?: string;
  phase?: string;
}): RppPembelajaranMendalam[] {
  const { tps, cps, promes, profile, subject, phase } = params;
  const ordered = [...tps].sort((a, b) => a.orderIndex - b.orderIndex);
  return ordered.map((tp) => {
    const cp = cps.find((c) => c.id === tp.cpId);
    const schedule = promes.find((p) => p.tpId === tp.id);
    return buildRppFromTpAndPromes({ tp, cp, promes: schedule, profile, subject, phase });
  });
}
