export type Semester = 'Ganjil' | 'Genap';

export type DimensiProfilLulusan =
  | 'Keimanan & Ketakwaan'
  | 'Kewargaan'
  | 'Penalaran Kritis'
  | 'Kreativitas'
  | 'Kolaborasi'
  | 'Kemandirian'
  | 'Kesehatan'
  | 'Komunikasi';

export interface SchoolProfile {
  schoolName: string;
  npsn: string;
  address: string;
  academicYear: string;
  semester: Semester;
  subject: string;
  teachingSubjects: string[];
  phase: string;
  gradeLevel: string;
  teachingGradeLevels: string[];
  className: string;
  homeroomClass: string;
  teachingClasses: string[];
  teacherName: string;
  teacherNip: string;
  principalName: string;
  principalNip: string;
  kktpThreshold: number;
  scoreWeights: {
    formatif: number;
    tugas: number;
    praktik: number;
    sumatifUh: number;
    sts: number;
    sas: number;
  };
}

export interface CapaianPembelajaran {
  id: string;
  phase: string;
  element: string;
  description: string;
}

export interface TujuanPembelajaran {
  id: string;
  cpId: string;
  code: string;
  description: string;
  materialTopic: string;
  learningScope?: string;
  assessmentIdea?: string;
  gradeLevel?: string;
  semester: Semester;
  orderIndex: number;
  jpAllocation: number;
  profilLulusan: DimensiProfilLulusan[];
}

export interface PromesScheduleItem {
  tpId: string;
  semester: Semester;
  // Format "bulan-pekan", e.g. "Juli-3", "Agustus-1"
  activeWeeks: string[];
}

export type PrinsipPembelajaranMendalam = 'Berkesadaran' | 'Bermakna' | 'Menggembirakan';

export interface RppRubrikRow {
  id: string;
  indikator: string;
  baruMemulai: string;
  berkembang: string;
  cakap: string;
  mahir: string;
}

export interface RppPembelajaranMendalam {
  id: string;
  tpId: string;
  title: string;
  meetingCount: number;
  jpTotal: number;
  dateCreated: string;
  identifikasi: {
    pesertaDidik: string;
    materiPelajaran: string;
    dimensiProfil: DimensiProfilLulusan[];
  };
  desain: {
    capaianPembelajaran?: string;
    lintasDisiplin: string;
    tujuanPembelajaran?: string;
    topikPembelajaran: string;
    praktikPedagogis: string;
    kemitraan: string;
    lingkunganPembelajaran: string;
    pemanfaatanDigital: string;
  };
  pengalamanBelajar: {
    awalDurasi?: string;
    awalPrinsip?: PrinsipPembelajaranMendalam[];
    awal?: string;
    memahamiDurasi?: string;
    memahami: {
      prinsip: PrinsipPembelajaranMendalam[];
      aktivitas: string;
    };
    mengaplikasiDurasi?: string;
    mengaplikasi: {
      prinsip: PrinsipPembelajaranMendalam[];
      aktivitas: string;
    };
    merefleksiDurasi?: string;
    merefleksi: {
      prinsip: PrinsipPembelajaranMendalam[];
      aktivitas: string;
    };
    penutupDurasi?: string;
    penutupPrinsip?: PrinsipPembelajaranMendalam[];
    penutup?: string;
  };
  asesmen: {
    awal: string;
    proses: string;
    akhir: string;
  };
  rubrikPenilaian?: RppRubrikRow[];
}

export type BentukKokurikuler =
  | 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu'
  | 'Gerakan 7KAIH'
  | 'Cara Lainnya';

export type Kebiasaan7Kaih =
  | 'Bangun Pagi'
  | 'Beribadah'
  | 'Berolahraga'
  | 'Makan Sehat dan Bergizi'
  | 'Gemar Belajar'
  | 'Bermasyarakat'
  | 'Tidur Cepat';

export interface KokurikulerRubricRow {
  id: string;
  dimensi: DimensiProfilLulusan | string;
  aspekDinilai: string;
  sangatBaik: string;
  baik: string;
  cukup: string;
  kurang: string;
}

export interface KokurikulerModule {
  id: string;
  title: string;
  bentukKegiatan?: BentukKokurikuler;
  theme: string;
  gradeLevel?: string;
  semester: Semester;
  jpAllocation: number;
  lokasiKegiatan?: string;
  kebiasaan7Kaih?: Kebiasaan7Kaih[];
  targetDimensi: DimensiProfilLulusan[];
  crossSubjects: string[];
  // 8 Komponen Resmi Perencanaan Kokurikuler Kemendikdasmen 2025 (A–H)
  tujuanPembelajaran?: string;
  praktikPedagogis?: string;
  lingkunganBelajar?: string;
  kemitraanPembelajaran?: string;
  pemanfaatanDigital?: string;
  kegiatan?: string;
  asesmenFormatif?: string;
  asesmenSumatif?: string;
  rubrikItems?: KokurikulerRubricRow[];
  pelaporanRapor?: string;
  evaluasiTindakLanjut?: string;
  // Fallback legacy fields for older saved modules
  stages?: {
    orientasi: string;
    kontekstualisasi: string;
    aksiNyata: string;
    refleksi: string;
  };
  assessmentRubric?: string;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  name: string;
  className?: string;
  gender: 'L' | 'P';
  birthPlaceDate: string;
  religion: string;
  address: string;
  parentName: string;
  parentPhone: string;
  status: 'Aktif' | 'Mutasi';
}

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A' | 'T';

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  className: string;
  records: Record<string, { status: AttendanceStatus; note?: string }>;
}

export interface TeachingJournalEntry {
  id: string;
  date: string;
  lessonHour: string;
  className: string;
  tpId: string;
  topicSummary: string;
  deepLearningActivity: string;
  presentCount: number;
  absentCount: number;
  reflection: string;
  followUp: string;
}

export type KktpApproach = 'Deskripsi Kriteria' | 'Rubrik' | 'Interval Nilai';

export interface KktpCriteria {
  id: string;
  tpId: string;
  approach: KktpApproach;
  minScore: number;
  criteriaSummary: string;
  rubricLevels: {
    baruBerkembang: string;
    layak: string;
    cakap: string;
    mahir: string;
  };
}

export type AssessmentCategory =
  | 'Formatif'
  | 'Sumatif Lingkup Materi (UH)'
  | 'Sumatif Tengah Semester (STS)'
  | 'Sumatif Akhir Semester (SAS)';

export type QuestionType =
  | 'Pilihan Ganda'
  | 'PG Kompleks'
  | 'Benar/Salah'
  | 'Isian Singkat'
  | 'Uraian';

export type LiteracyNumeracyFocus = 'Literasi' | 'Numerasi' | 'Literasi & Numerasi';

export type QuestionVisualKind =
  | 'grafik_batang'
  | 'grafik_garis'
  | 'diagram_lingkaran'
  | 'poster_edukasi'
  | 'tabel_data'
  | 'diagram_alur'
  | 'ilustrasi_gambar';

export interface QuestionVisualDataPoint {
  label: string;
  value: number;
  unit?: string;
}

export interface QuestionVisualSvgShape {
  shape: 'rect' | 'circle' | 'line' | 'polygon' | 'text';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  r?: number;
  x2?: number;
  y2?: number;
  points?: string;
  text?: string;
  fill?: string;
  stroke?: string;
  fontSize?: number;
}

export interface QuestionVisual {
  kind: QuestionVisualKind;
  title: string;
  caption?: string;
  unit?: string;
  dataPoints?: QuestionVisualDataPoint[];
  highlights?: string[];
  footerNote?: string;
  tableHeaders?: string[];
  tableRows?: string[][];
  shapes?: QuestionVisualSvgShape[];
  imageDataUrl?: string;
}

export interface QuestionItem {
  id: string;
  category: AssessmentCategory;
  tpId: string;
  tpIds?: string[];
  questionNumber: number;
  indicator: string;
  cognitiveLevel: string; // e.g., "C3 (Mengaplikasikan)"
  questionType: QuestionType;
  literacyNumeracyFocus?: LiteracyNumeracyFocus;
  promptText: string;
  options: string[];
  answerKey: string;
  maxScore: number;
  visual?: QuestionVisual;
}

export interface StudentScoreRow {
  studentId: string;
  formatif: number;
  tugas: number;
  praktik: number;
  sumatifUh: number;
  sts: number;
  sas: number;
}

export interface ItemAnalysisSheet {
  id: string;
  title: string;
  category: AssessmentCategory;
  questionIds: string[];
  // matrix[studentId][questionId] = score achieved (0..maxScore)
  matrix: Record<string, Record<string, number>>;
}

export interface RemedialEnrichmentRecord {
  id: string;
  studentId: string;
  tpId: string;
  type: 'Remedial' | 'Pengayaan';
  date: string;
  method: string;
  initialScore: number;
  finalScore: number;
  notes: string;
  completed: boolean;
}

export interface StudentAchievement {
  id: string;
  studentId: string;
  category: 'Akademik' | 'Non-Akademik' | 'Kokurikuler';
  title: string;
  level: 'Sekolah' | 'Kecamatan' | 'Kabupaten/Kota' | 'Provinsi' | 'Nasional';
  rank: string;
  date: string;
  organizer: string;
}

export interface ReportCardExtra {
  studentId: string;
  customDescription: string;
  kokurikulerNote: string;
  homeroomNote: string;
  extracurriculars: {
    name: string;
    predicate: 'Sangat Baik' | 'Baik' | 'Cukup';
    description: string;
  }[];
}

export interface ClassroomInventoryItem {
  id: string;
  code: string;
  name: string;
  quantity: number;
  condition: 'Baik' | 'Rusak Ringan' | 'Rusak Berat';
  procurementDate: string;
  fundingSource: string;
  notes: string;
}

export interface ParentCoordinationLog {
  id: string;
  date: string;
  studentId: string;
  parentName: string;
  category: 'Akademik' | 'Kehadiran' | 'Perilaku' | 'Kesehatan' | 'Prestasi';
  channel: 'Tatap Muka' | 'WhatsApp' | 'Telepon' | 'Surat Resmi';
  summary: string;
  followUp: string;
  status: 'Dalam Pemantauan' | 'Selesai';
}

export interface CustomPanduanReference {
  id: string;
  subject: string;
  phase: string;
  elementsSummary: string;
  jpPerYearHint: string;
  notes: string;
  sourceUrl?: string;
}

export interface SchoolDatabase {
  profile: SchoolProfile;
  cps: CapaianPembelajaran[];
  tps: TujuanPembelajaran[];
  promes: PromesScheduleItem[];
  rpps: RppPembelajaranMendalam[];
  kokurikuler: KokurikulerModule[];
  students: Student[];
  attendance: AttendanceRecord[];
  journals: TeachingJournalEntry[];
  kktps: KktpCriteria[];
  questions: QuestionItem[];
  scores: StudentScoreRow[];
  itemAnalysis: ItemAnalysisSheet[];
  remedials: RemedialEnrichmentRecord[];
  achievements: StudentAchievement[];
  reportExtras: ReportCardExtra[];
  inventory: ClassroomInventoryItem[];
  parentLogs: ParentCoordinationLog[];
  customPanduanRefs?: CustomPanduanReference[];
  lastModified?: number;
}
