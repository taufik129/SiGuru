import { Download, ImagePlus, Plus, Printer, Save, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type {
  AssessmentCategory,
  KktpApproach,
  KktpCriteria,
  LiteracyNumeracyFocus,
  QuestionItem,
  QuestionType,
  QuestionVisual,
  QuestionVisualDataPoint,
  QuestionVisualKind,
  QuestionVisualSvgShape,
  SchoolDatabase,
  StudentScoreRow,
} from '../../types.ts';
import { requestAiGeneration } from '../../utils/aiAssist.ts';
import {
  calculateFinalScore,
  downloadCsv,
  getScorePredicate,
  summarizeStudentAttendance,
} from '../../utils/calculations.ts';
import { triggerPrint } from '../../utils/printHelper.ts';
import {
  getFilledTeachingClasses,
  getStudentClassName,
  isSameClassName,
} from '../../utils/profileHelpers.ts';
import { AiGenerateButton } from '../AiGenerateButton.tsx';
import { QuestionVisualRenderer, VISUAL_KIND_LABELS } from '../QuestionVisualRenderer.tsx';

interface AssessmentPrepProps {
  section: 'kktp' | 'question-bank' | 'gradebook';
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}

export function AssessmentPrepModule({ section, db, onUpdate }: AssessmentPrepProps) {
  if (section === 'kktp') {
    return <KktpView db={db} onUpdate={onUpdate} />;
  }
  if (section === 'question-bank') {
    return <QuestionBankView db={db} onUpdate={onUpdate} />;
  }
  return <GradebookView db={db} onUpdate={onUpdate} />;
}

/* ============================================================================
 * 3A. KKTP / KKM / KBM VIEW
 * ============================================================================ */
function KktpView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [tpId, setTpId] = useState(db.tps[0]?.id || '');
  const [approach, setApproach] = useState<KktpApproach>('Interval Nilai');
  const [minScore, setMinScore] = useState(db.profile.kktpThreshold);
  const [criteriaSummary, setCriteriaSummary] = useState('');
  const [baru, setBaru] = useState('');
  const [layak, setLayak] = useState('');
  const [cakap, setCakap] = useState('');
  const [mahir, setMahir] = useState('');
  const [aiKktpLoading, setAiKktpLoading] = useState(false);
  const [aiKktpError, setAiKktpError] = useState('');

  const handleGenerateAiKktp = async () => {
    setAiKktpLoading(true);
    setAiKktpError('');
    try {
      const tp = db.tps.find((t) => t.id === tpId);
      const res = await requestAiGeneration<{
        criteriaSummary: string;
        baruBerkembang: string;
        layak: string;
        cakap: string;
        mahir: string;
      }>('kktp', {
        subject: db.profile.subject,
        approach,
        minScore,
        tpCode: tp?.code || '-',
        materialTopic: tp?.materialTopic || '-',
        tpDescription: tp?.description || '-',
      });
      if (res.criteriaSummary) setCriteriaSummary(res.criteriaSummary);
      if (res.baruBerkembang) setBaru(res.baruBerkembang);
      if (res.layak) setLayak(res.layak);
      if (res.cakap) setCakap(res.cakap);
      if (res.mahir) setMahir(res.mahir);
    } catch (err) {
      setAiKktpError(err instanceof Error ? err.message : 'Gagal menghasilkan rubrik KKTP AI.');
    } finally {
      setAiKktpLoading(false);
    }
  };

  const handleAddKktp = (e: React.FormEvent) => {
    e.preventDefault();
    const item: KktpCriteria = {
      id: `kktp-${Date.now()}`,
      tpId,
      approach,
      minScore: Number(minScore) || db.profile.kktpThreshold,
      criteriaSummary:
        criteriaSummary.trim() ||
        'Peserta didik mencapai ketuntasan apabila berada pada minimal kategori Cakap / Interval Baik.',
      rubricLevels: {
        baruBerkembang: baru.trim() || 'Memerlukan bimbingan dasar.',
        layak: layak.trim() || 'Mampu menerapkan konsep dengan panduan.',
        cakap: cakap.trim() || 'Mampu menyelesaikan masalah secara mandiri dan tepat.',
        mahir: mahir.trim() || 'Mampu menganalisis dan memodelkan konteks kompleks.',
      },
    };
    onUpdate((prev) => ({ ...prev, kktps: [...prev.kktps, item] }));
    setCriteriaSummary('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Kurikulum Merdeka · Pendekatan Deskripsi Kriteria, Rubrik &amp; Interval Nilai
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kriteria Ketercapaian Tujuan Pembelajaran (KKTP / KBM)
          </h1>
        </div>
        <div className="flex items-center gap-3 no-print shrink-0">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah KKTP TP
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Global Threshold & Interval Reference */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
          <label className="block text-xs font-medium text-slate-500">
            Ambang Ketuntasan Minimum (KBM / KKTP Kelas)
          </label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={50}
              max={95}
              value={db.profile.kktpThreshold}
              onChange={(e) => {
                const val = Math.min(100, Math.max(0, Number(e.target.value) || 75));
                onUpdate((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, kktpThreshold: val },
                }));
              }}
              className="w-24 rounded-md border border-slate-200 px-3 py-1.5 font-mono text-lg font-semibold text-teal-700 tabular-nums"
            />
            <span className="text-xs text-slate-600">
              Menjadi batas otomatis penentuan Tuntas / Remedial pada Daftar Nilai &amp; Analisis.
            </span>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-900 mb-3">
            Acuan Interval Nilai Kurikulum Merdeka
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded border border-slate-200 p-2.5">
              <p className="font-mono font-semibold text-red-700">0 – 54</p>
              <p className="text-slate-600 mt-0.5">Belum Mencapai (Remedial Total)</p>
            </div>
            <div className="rounded border border-slate-200 p-2.5">
              <p className="font-mono font-semibold text-amber-700">
                55 – {db.profile.kktpThreshold - 1}
              </p>
              <p className="text-slate-600 mt-0.5">Perlu Bimbingan (Remedial Bagian)</p>
            </div>
            <div className="rounded border border-slate-200 p-2.5">
              <p className="font-mono font-semibold text-teal-700">
                {db.profile.kktpThreshold} – 87
              </p>
              <p className="text-slate-600 mt-0.5">Baik (Tuntas)</p>
            </div>
            <div className="rounded border border-slate-200 p-2.5">
              <p className="font-mono font-semibold text-teal-800">88 – 100</p>
              <p className="text-slate-600 mt-0.5">Sangat Baik (Pengayaan)</p>
            </div>
          </div>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddKktp}
          className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 no-print"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Susun Kriteria KKTP Baru</h2>
            <AiGenerateButton
              label="Generate AI Rubrik KKTP"
              loading={aiKktpLoading}
              onClick={handleGenerateAiKktp}
            />
          </div>
          {aiKktpError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {aiKktpError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">TP Terkait</label>
              <select
                value={tpId}
                onChange={(e) => setTpId(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                {db.tps.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.code} — {tp.materialTopic}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Pendekatan</label>
              <select
                value={approach}
                onChange={(e) => setApproach(e.target.value as KktpApproach)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Interval Nilai">Interval Nilai</option>
                <option value="Rubrik">Rubrik 4 Jenjang</option>
                <option value="Deskripsi Kriteria">Deskripsi Kriteria</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Skor Minimal Tuntas
              </label>
              <input
                type="number"
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Ringkasan Kriteria Ketuntasan
            </label>
            <input
              type="text"
              value={criteriaSummary}
              onChange={(e) => setCriteriaSummary(e.target.value)}
              placeholder="Penjelasan batas ketercapaian..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              type="text"
              value={baru}
              onChange={(e) => setBaru(e.target.value)}
              placeholder="Baru Berkembang..."
              className="rounded-md border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={layak}
              onChange={(e) => setLayak(e.target.value)}
              placeholder="Layak..."
              className="rounded-md border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={cakap}
              onChange={(e) => setCakap(e.target.value)}
              placeholder="Cakap (Tuntas)..."
              className="rounded-md border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={mahir}
              onChange={(e) => setMahir(e.target.value)}
              placeholder="Mahir..."
              className="rounded-md border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-md px-3 py-1.5 text-sm text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              Simpan KKTP
            </button>
          </div>
        </form>
      )}

      {/* KKTP Cards */}
      <div className="space-y-4">
        {db.kktps.map((k) => {
          const tp = db.tps.find((t) => t.id === k.tpId);
          return (
            <div key={k.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-medium text-teal-700">
                    <span className="font-mono">{tp?.code || '-'}</span> · Pendekatan {k.approach} ·
                    Batas Minimal <span className="font-mono">{k.minScore}</span>
                  </p>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                    {tp?.materialTopic || 'Tujuan Pembelajaran'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{k.criteriaSummary}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      kktps: prev.kktps.filter((item) => item.id !== k.id),
                    }))
                  }
                  className="no-print text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-red-700">1. Baru Berkembang</p>
                  <p className="text-slate-600 leading-relaxed">{k.rubricLevels.baruBerkembang}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-amber-700">2. Layak</p>
                  <p className="text-slate-600 leading-relaxed">{k.rubricLevels.layak}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-teal-700">3. Cakap (Tuntas)</p>
                  <p className="text-slate-600 leading-relaxed">{k.rubricLevels.cakap}</p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-teal-800">4. Mahir</p>
                  <p className="text-slate-600 leading-relaxed">{k.rubricLevels.mahir}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3B. KISI-KISI & BANK SOAL / NASKAH PENILAIAN
 * ============================================================================ */
const ALL_QUESTION_TYPES: QuestionType[] = [
  'Pilihan Ganda',
  'PG Kompleks',
  'Benar/Salah',
  'Isian Singkat',
  'Uraian',
];

const BLOOM_LEVEL_OPTIONS = [
  { code: 'C1', label: 'C1 (Mengingat)', group: 'LOTS' },
  { code: 'C2', label: 'C2 (Memahami)', group: 'LOTS' },
  { code: 'C3', label: 'C3 (Mengaplikasikan)', group: 'MOTS' },
  { code: 'C4', label: 'C4 (Menganalisis)', group: 'HOTS' },
  { code: 'C5', label: 'C5 (Mengevaluasi)', group: 'HOTS' },
  { code: 'C6', label: 'C6 (Mencipta)', group: 'HOTS' },
] as const;

const QUESTION_OPTIONS_REQUIRED: QuestionType[] = ['Pilihan Ganda', 'PG Kompleks', 'Benar/Salah'];

function getRecommendedTpIdsForCategory(
  tps: SchoolDatabase['tps'],
  profile: SchoolDatabase['profile'],
  promes: SchoolDatabase['promes'],
  category: AssessmentCategory,
): string[] {
  const sorted = [...tps].sort((a, b) => a.orderIndex - b.orderIndex);
  if (sorted.length === 0) return [];

  const byGradeAndSem = sorted.filter(
    (t) =>
      t.semester === profile.semester &&
      (!t.gradeLevel || !profile.gradeLevel || t.gradeLevel === profile.gradeLevel),
  );
  const bySemOnly = sorted.filter((t) => t.semester === profile.semester);
  const activeTps =
    byGradeAndSem.length > 0 ? byGradeAndSem : bySemOnly.length > 0 ? bySemOnly : sorted;

  if (category === 'Formatif') {
    return activeTps.slice(0, 1).map((t) => t.id);
  }
  if (category === 'Sumatif Lingkup Materi (UH)') {
    return activeTps.slice(0, Math.min(2, activeTps.length)).map((t) => t.id);
  }
  if (category === 'Sumatif Tengah Semester (STS)') {
    const earlyMonths =
      profile.semester === 'Ganjil'
        ? ['Juli', 'Agustus', 'September']
        : ['Januari', 'Februari', 'Maret'];
    const midPromesIds = new Set(
      promes
        .filter(
          (p) =>
            p.semester === profile.semester &&
            p.activeWeeks.some((w) => earlyMonths.some((m) => w.startsWith(`${m}-`))),
        )
        .map((p) => p.tpId),
    );
    const midMatched = activeTps.filter((t) => midPromesIds.has(t.id));
    if (midMatched.length > 0) {
      return midMatched.map((t) => t.id);
    }
    const halfCount = Math.max(1, Math.ceil(activeTps.length / 2));
    return activeTps.slice(0, halfCount).map((t) => t.id);
  }
  // Sumatif Akhir Semester (SAS): seluruh TP pada semester berjalan
  return activeTps.map((t) => t.id);
}

function getCategoryTpHint(category: AssessmentCategory, semester: string): string {
  switch (category) {
    case 'Formatif':
      return 'Menyesuaikan Formatif: pilih 1 atau lebih TP yang sedang berlangsung.';
    case 'Sumatif Lingkup Materi (UH)':
      return 'Menyesuaikan UH: pilih 1 atau lebih TP dalam lingkup materi yang diujikan.';
    case 'Sumatif Tengah Semester (STS)':
      return `Menyesuaikan STS: otomatis memilih TP paruh awal Semester ${semester} (dapat disesuaikan).`;
    case 'Sumatif Akhir Semester (SAS)':
      return `Menyesuaikan SAS: otomatis memilih seluruh TP pada Semester ${semester} (dapat disesuaikan).`;
  }
}

function normalizeQuestionTypeValue(raw: string, allowed: QuestionType[]): QuestionType {
  const lower = raw.trim().toLowerCase();
  const matched = ALL_QUESTION_TYPES.find((qt) => qt.toLowerCase() === lower);
  if (matched) return matched;
  if (lower.includes('benar') || lower.includes('salah')) return 'Benar/Salah';
  if (lower.includes('kompleks')) return 'PG Kompleks';
  if (lower.includes('isian')) return 'Isian Singkat';
  if (lower.includes('uraian') || lower.includes('esai')) return 'Uraian';
  if (lower.includes('pilihan')) return 'Pilihan Ganda';
  return allowed[0] || 'Pilihan Ganda';
}

function normalizeTrueFalseStatements(rawOptions?: string[]): string[] {
  const cleaned = (rawOptions || [])
    .map((o) => String(o).trim())
    .filter((o) => o.length > 0 && o.toLowerCase() !== 'benar' && o.toLowerCase() !== 'salah');
  const statements = cleaned.slice(0, 4);
  while (statements.length < 4) {
    statements.push(`${statements.length + 1}. Pernyataan ${statements.length + 1}`);
  }
  return statements;
}

function parseDecimalScore(raw: string | number, fallback = 10): number {
  const normalized = String(raw).replace(',', '.').trim();
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.round(parsed * 100) / 100;
}

function formatDecimalScore(val: number): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

const LITERACY_NUMERACY_OPTIONS: LiteracyNumeracyFocus[] = [
  'Literasi & Numerasi',
  'Literasi',
  'Numerasi',
];

function normalizeLiteracyNumeracyFocus(
  raw?: string,
  fallback: LiteracyNumeracyFocus = 'Literasi & Numerasi',
): LiteracyNumeracyFocus {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('literasi') && lower.includes('numerasi')) return 'Literasi & Numerasi';
  if (lower.includes('numerasi')) return 'Numerasi';
  if (lower.includes('literasi')) return 'Literasi';
  return fallback;
}

const VALID_VISUAL_KINDS: QuestionVisualKind[] = [
  'grafik_batang',
  'grafik_garis',
  'diagram_lingkaran',
  'poster_edukasi',
  'tabel_data',
  'diagram_alur',
  'ilustrasi_gambar',
];

function normalizeVisualKind(raw?: string): QuestionVisualKind {
  const lower = (raw || '').trim().toLowerCase();
  const exact = VALID_VISUAL_KINDS.find((k) => k === lower);
  if (exact) return exact;
  if (lower.includes('batang')) return 'grafik_batang';
  if (lower.includes('garis')) return 'grafik_garis';
  if (lower.includes('lingkaran') || lower.includes('pie')) return 'diagram_lingkaran';
  if (lower.includes('tabel')) return 'tabel_data';
  if (lower.includes('alur') || lower.includes('siklus')) return 'diagram_alur';
  if (lower.includes('ilustrasi') || lower.includes('gambar') || lower.includes('skema')) {
    return 'ilustrasi_gambar';
  }
  return 'poster_edukasi';
}

function normalizeGeneratedVisual(raw: unknown): QuestionVisual | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const kind = normalizeVisualKind(typeof obj.kind === 'string' ? obj.kind : undefined);
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : VISUAL_KIND_LABELS[kind];
  const caption = typeof obj.caption === 'string' ? obj.caption.trim() : undefined;
  const unit = typeof obj.unit === 'string' ? obj.unit.trim() : undefined;
  const footerNote = typeof obj.footerNote === 'string' ? obj.footerNote.trim() : undefined;

  const dataPoints: QuestionVisualDataPoint[] | undefined = Array.isArray(obj.dataPoints)
    ? obj.dataPoints
        .map((dp): QuestionVisualDataPoint | null => {
          if (!dp || typeof dp !== 'object') return null;
          const d = dp as Record<string, unknown>;
          const label = typeof d.label === 'string' ? d.label.trim() : '';
          const val = Number(d.value);
          if (!label || !Number.isFinite(val)) return null;
          return {
            label,
            value: Math.round(val * 100) / 100,
            unit: typeof d.unit === 'string' && d.unit.trim() ? d.unit.trim() : undefined,
          };
        })
        .filter((d): d is QuestionVisualDataPoint => Boolean(d))
    : undefined;

  const highlights: string[] | undefined = Array.isArray(obj.highlights)
    ? obj.highlights.map((h) => String(h).trim()).filter(Boolean)
    : undefined;

  const tableHeaders: string[] | undefined = Array.isArray(obj.tableHeaders)
    ? obj.tableHeaders.map((h) => String(h).trim()).filter(Boolean)
    : undefined;

  const tableRows: string[][] | undefined = Array.isArray(obj.tableRows)
    ? obj.tableRows
        .map((row) => {
          if (Array.isArray(row)) {
            return row.map((c) => String(c).trim());
          }
          if (typeof row === 'string') {
            return row.split('|').map((c) => c.trim());
          }
          return [];
        })
        .filter((r) => r.length > 0)
    : undefined;

  const validShapes = new Set(['rect', 'circle', 'line', 'polygon', 'text']);
  const shapes: QuestionVisualSvgShape[] | undefined = Array.isArray(obj.shapes)
    ? obj.shapes
        .map((sh): QuestionVisualSvgShape | null => {
          if (!sh || typeof sh !== 'object') return null;
          const s = sh as Record<string, unknown>;
          const shapeName = typeof s.shape === 'string' ? s.shape.trim().toLowerCase() : '';
          if (!validShapes.has(shapeName)) return null;
          return {
            shape: shapeName as QuestionVisualSvgShape['shape'],
            x: Number.isFinite(Number(s.x)) ? Number(s.x) : undefined,
            y: Number.isFinite(Number(s.y)) ? Number(s.y) : undefined,
            width: Number.isFinite(Number(s.width)) ? Number(s.width) : undefined,
            height: Number.isFinite(Number(s.height)) ? Number(s.height) : undefined,
            r: Number.isFinite(Number(s.r)) ? Number(s.r) : undefined,
            x2: Number.isFinite(Number(s.x2)) ? Number(s.x2) : undefined,
            y2: Number.isFinite(Number(s.y2)) ? Number(s.y2) : undefined,
            points: typeof s.points === 'string' ? s.points.trim() : undefined,
            text: typeof s.text === 'string' ? s.text.trim() : undefined,
            fill: typeof s.fill === 'string' ? s.fill.trim() : undefined,
            stroke: typeof s.stroke === 'string' ? s.stroke.trim() : undefined,
            fontSize: Number.isFinite(Number(s.fontSize)) ? Number(s.fontSize) : undefined,
          };
        })
        .filter((s): s is QuestionVisualSvgShape => Boolean(s))
    : undefined;

  return {
    kind,
    title,
    caption: caption || undefined,
    unit: unit || undefined,
    footerNote: footerNote || undefined,
    dataPoints: dataPoints && dataPoints.length > 0 ? dataPoints : undefined,
    highlights: highlights && highlights.length > 0 ? highlights : undefined,
    tableHeaders: tableHeaders && tableHeaders.length > 0 ? tableHeaders : undefined,
    tableRows: tableRows && tableRows.length > 0 ? tableRows : undefined,
    shapes: shapes && shapes.length > 0 ? shapes : undefined,
  };
}

function QuestionBankView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [viewMode, setViewMode] = useState<'kisikisi' | 'naskah' | 'kunci'>('kisikisi');
  const [catFilter, setCatFilter] = useState<'Semua' | AssessmentCategory>('Semua');
  const [showAdd, setShowAdd] = useState(true);
  const [confirmClearCat, setConfirmClearCat] = useState(false);

  const [category, setCategory] = useState<AssessmentCategory>('Sumatif Lingkup Materi (UH)');
  const [selectedTpIds, setSelectedTpIds] = useState<string[]>(() =>
    getRecommendedTpIdsForCategory(
      db.tps,
      db.profile,
      db.promes,
      'Sumatif Lingkup Materi (UH)',
    ),
  );
  const [selectedQuestionTypes, setSelectedQuestionTypes] = useState<QuestionType[]>([
    'Pilihan Ganda',
    'Benar/Salah',
  ]);
  const [selectedBloomLevels, setSelectedBloomLevels] = useState<string[]>([
    'C2 (Memahami)',
    'C3 (Mengaplikasikan)',
    'C4 (Menganalisis)',
  ]);
  const [questionCountInput, setQuestionCountInput] = useState('5');
  const [maxScoreInput, setMaxScoreInput] = useState('10');
  const [literacyNumeracyMode, setLiteracyNumeracyMode] =
    useState<LiteracyNumeracyFocus>('Literasi & Numerasi');
  const [includeVisuals, setIncludeVisuals] = useState(true);

  // Manual 1-question fields (also auto-filled when generated batch has 1 item)
  const [manualTpId, setManualTpId] = useState(db.tps[0]?.id || '');
  const [manualType, setManualType] = useState<QuestionType>('Pilihan Ganda');
  const [manualLevel, setManualLevel] = useState('C3 (Mengaplikasikan)');
  const [indicator, setIndicator] = useState('');
  const [promptText, setPromptText] = useState('');
  const [optionsText, setOptionsText] = useState('A. \nB. \nC. \nD. ');
  const [answerKey, setAnswerKey] = useState('');
  const [manualVisual, setManualVisual] = useState<QuestionVisual | undefined>(undefined);

  // Tracks IDs of AI-generated batch items so all generated fields appear & stay editable below
  const [generatedBatchIds, setGeneratedBatchIds] = useState<string[]>([]);
  const [aiQuestionLoading, setAiQuestionLoading] = useState(false);
  const [aiProgressText, setAiProgressText] = useState('');
  const [aiQuestionError, setAiQuestionError] = useState('');
  const [aiQuestionSuccess, setAiQuestionSuccess] = useState('');

  const sortedTps = [...db.tps].sort((a, b) => {
    const aActive = a.semester === db.profile.semester ? 0 : 1;
    const bActive = b.semester === db.profile.semester ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    return a.orderIndex - b.orderIndex;
  });

  const recommendedTpIds = getRecommendedTpIdsForCategory(
    db.tps,
    db.profile,
    db.promes,
    category,
  );

  const validSelectedTpIds = selectedTpIds.filter((id) => db.tps.some((t) => t.id === id));
  const activeTpIds =
    validSelectedTpIds.length > 0 ? validSelectedTpIds : recommendedTpIds;

  const handleCategoryChange = (nextCategory: AssessmentCategory) => {
    setCategory(nextCategory);
    const nextTpIds = getRecommendedTpIdsForCategory(
      db.tps,
      db.profile,
      db.promes,
      nextCategory,
    );
    setSelectedTpIds(nextTpIds);
    if (nextTpIds[0]) setManualTpId(nextTpIds[0]);
    setAiQuestionError('');
  };

  const toggleTpSelection = (id: string) => {
    setSelectedTpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleQuestionTypeSelection = (qt: QuestionType) => {
    setSelectedQuestionTypes((prev) => {
      if (prev.includes(qt)) {
        return prev.length > 1 ? prev.filter((item) => item !== qt) : prev;
      }
      return [...prev, qt];
    });
  };

  const toggleBloomSelection = (label: string) => {
    setSelectedBloomLevels((prev) => {
      if (prev.includes(label)) {
        return prev.length > 1 ? prev.filter((item) => item !== label) : prev;
      }
      return [...prev, label];
    });
  };

  const handleGenerateAiQuestions = async () => {
    setAiQuestionError('');
    setAiQuestionSuccess('');
    setAiProgressText('');

    if (activeTpIds.length === 0) {
      setAiQuestionError('Pilih minimal 1 Tujuan Pembelajaran (TP) terlebih dahulu.');
      return;
    }
    if (selectedQuestionTypes.length === 0) {
      setAiQuestionError('Pilih minimal 1 Bentuk Soal terlebih dahulu.');
      return;
    }
    if (selectedBloomLevels.length === 0) {
      setAiQuestionError('Pilih minimal 1 Level Kognitif (Taksonomi Bloom) terlebih dahulu.');
      return;
    }

    const totalCount = Math.min(150, Math.max(1, Math.round(Number(questionCountInput) || 1)));
    const defaultScore = parseDecimalScore(maxScoreInput, 10);
    setQuestionCountInput(String(totalCount));
    setAiQuestionLoading(true);

    try {
      const selectedTpDetails = activeTpIds
        .map((id) => db.tps.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .map((t) => ({
          id: t.id,
          code: t.code,
          materialTopic: t.materialTopic,
          description: t.description,
        }));

      const CHUNK_SIZE = includeVisuals ? 10 : 15;
      const chunkCounts: number[] = [];
      let remaining = totalCount;
      while (remaining > 0) {
        const nextChunk = Math.min(CHUNK_SIZE, remaining);
        chunkCounts.push(nextChunk);
        remaining -= nextChunk;
      }

      const existingCategoryNumbers = db.questions
        .filter((q) => q.category === category)
        .map((q) => q.questionNumber);
      const baseStartNumber =
        existingCategoryNumbers.length > 0 ? Math.max(...existingCategoryNumbers) + 1 : 1;

      const allCreatedItems: QuestionItem[] = [];
      const avoidPrompts: string[] = [];
      const now = Date.now();

      for (let cIdx = 0; cIdx < chunkCounts.length; cIdx += 1) {
        const chunkCount = chunkCounts[cIdx];
        if (chunkCounts.length > 1) {
          setAiProgressText(
            `Memproses batch ${cIdx + 1}/${chunkCounts.length} (${allCreatedItems.length + 1}–${allCreatedItems.length + chunkCount} dari ${totalCount} soal)...`,
          );
        }

        const res = await requestAiGeneration<{
          questions: Array<{
            tpId?: string;
            tpCode?: string;
            indicator?: string;
            cognitiveLevel?: string;
            questionType?: string;
            literacyNumeracyFocus?: string;
            promptText?: string;
            options?: string[];
            answerKey?: string;
            maxScore?: number;
            visual?: unknown;
          }>;
        }>('question', {
          subject: db.profile.subject,
          gradeLevel: db.profile.gradeLevel,
          semester: db.profile.semester,
          phase: db.profile.phase,
          category,
          questionCount: chunkCount,
          batchStartNumber: baseStartNumber + allCreatedItems.length,
          avoidPrompts,
          selectedTps: selectedTpDetails,
          questionTypes: selectedQuestionTypes,
          cognitiveLevels: selectedBloomLevels,
          literacyNumeracyMode,
          includeVisuals,
          defaultMaxScore: defaultScore,
        });

        const rawItems = Array.isArray(res.questions) ? res.questions : [];
        if (rawItems.length === 0) {
          throw new Error('AI tidak mengembalikan butir soal. Silakan klik Generate AI kembali.');
        }

        rawItems.forEach((raw) => {
          const globalIdx = allCreatedItems.length;
          const fallbackTpId = activeTpIds[globalIdx % activeTpIds.length];
          const matchedTp =
            db.tps.find((t) => t.id === raw.tpId) ||
            db.tps.find((t) => raw.tpCode && t.code.toLowerCase() === raw.tpCode.toLowerCase());
          const resolvedTpId = matchedTp?.id || fallbackTpId;

          const resolvedType = normalizeQuestionTypeValue(
            raw.questionType || selectedQuestionTypes[globalIdx % selectedQuestionTypes.length],
            selectedQuestionTypes,
          );

          const resolvedLevel =
            raw.cognitiveLevel && raw.cognitiveLevel.trim()
              ? raw.cognitiveLevel.trim()
              : selectedBloomLevels[globalIdx % selectedBloomLevels.length];

          const resolvedLitNum = normalizeLiteracyNumeracyFocus(
            raw.literacyNumeracyFocus,
            literacyNumeracyMode,
          );

          let resolvedOptions: string[] = [];
          if (resolvedType === 'Benar/Salah') {
            resolvedOptions = normalizeTrueFalseStatements(raw.options);
          } else if (resolvedType === 'Pilihan Ganda' || resolvedType === 'PG Kompleks') {
            resolvedOptions = Array.isArray(raw.options)
              ? raw.options.map((o) => String(o).trim()).filter(Boolean)
              : [];
          }

          const cleanPrompt =
            (raw.promptText || '').trim() || `Pertanyaan nomor ${baseStartNumber + globalIdx}`;
          avoidPrompts.push(cleanPrompt.slice(0, 120));

          const rawScore = Number(raw.maxScore);
          const resolvedScore =
            Number.isFinite(rawScore) && rawScore > 0
              ? Math.round(rawScore * 100) / 100
              : defaultScore;

          const resolvedVisual = includeVisuals ? normalizeGeneratedVisual(raw.visual) : undefined;

          allCreatedItems.push({
            id: `q-${now}-${globalIdx + 1}`,
            category,
            tpId: resolvedTpId,
            questionNumber: baseStartNumber + globalIdx,
            indicator:
              (raw.indicator || '').trim() || 'Menyelesaikan persoalan kontekstual sesuai TP.',
            cognitiveLevel: resolvedLevel,
            questionType: resolvedType,
            literacyNumeracyFocus: resolvedLitNum,
            promptText: cleanPrompt,
            options: resolvedOptions,
            answerKey: (raw.answerKey || '').trim() || '-',
            maxScore: resolvedScore,
            visual: resolvedVisual,
          });
        });
      }

      onUpdate((prev) => ({
        ...prev,
        questions: [...prev.questions, ...allCreatedItems],
      }));

      setGeneratedBatchIds(allCreatedItems.map((item) => item.id));
      setCatFilter(category);

      // Also sync single-question fallback fields with the first generated item
      const first = allCreatedItems[0];
      if (first) {
        setManualTpId(first.tpId);
        setManualType(first.questionType);
        setManualLevel(first.cognitiveLevel);
        setIndicator(first.indicator);
        setPromptText(first.promptText);
        setOptionsText(first.options.join('\n'));
        setAnswerKey(first.answerKey);
        setManualVisual(first.visual);
      }

      setAiQuestionSuccess(
        `Berhasil membuat ${allCreatedItems.length} butir soal & kisi-kisi AI! Semua isian di bawah serta tabel Kisi-Kisi, Naskah Soal, dan Kunci Jawaban telah terisi otomatis.`,
      );
    } catch (err) {
      setAiQuestionError(err instanceof Error ? err.message : 'Gagal menghasilkan butir soal AI.');
    } finally {
      setAiQuestionLoading(false);
      setAiProgressText('');
    }
  };

  const updateGeneratedQuestion = (
    id: string,
    patch: Partial<QuestionItem>,
  ) => {
    onUpdate((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  };

  const handleUploadImageForQuestion = (
    file: File | undefined,
    onDone: (dataUrl: string, defaultTitle: string) => void,
  ) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setAiQuestionError('Ukuran gambar maksimal 2 MB agar dokumen tetap ringan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const cleanName = file.name.replace(/\.[^.]+$/, '').trim() || 'Gambar Soal';
        onDone(reader.result, cleanName);
      }
    };
    reader.readAsDataURL(file);
  };

  const generatedBatchItems = generatedBatchIds
    .map((id) => db.questions.find((q) => q.id === id))
    .filter((q): q is QuestionItem => Boolean(q));

  const filteredQuestions = db.questions
    .filter((q) => catFilter === 'Semua' || q.category === catFilter)
    .sort((a, b) => a.questionNumber - b.questionNumber);

  const handleAddManualQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (generatedBatchItems.length > 0) {
      // Batch items are already live-synced in db.questions; reset draft view cleanly
      setGeneratedBatchIds([]);
      setIndicator('');
      setPromptText('');
      setAnswerKey('');
      setManualVisual(undefined);
      setShowAdd(false);
      return;
    }

    if (!promptText.trim()) return;
    const sameCatNums = db.questions
      .filter((q) => q.category === category)
      .map((q) => q.questionNumber);
    const nextNum = sameCatNums.length > 0 ? Math.max(...sameCatNums) + 1 : 1;

    const chosenType = manualType || selectedQuestionTypes[0] || 'Pilihan Ganda';
    const primaryTpId = manualTpId || activeTpIds[0] || db.tps[0]?.id || '';
    const parsedOptions =
      chosenType === 'Benar/Salah'
        ? normalizeTrueFalseStatements(optionsText.split('\n'))
        : chosenType === 'Pilihan Ganda' || chosenType === 'PG Kompleks'
          ? optionsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
          : [];

    const item: QuestionItem = {
      id: `q-${Date.now()}`,
      category,
      tpId: primaryTpId,
      tpIds: activeTpIds.length > 1 ? activeTpIds : undefined,
      questionNumber: nextNum,
      indicator: indicator.trim() || 'Menyelesaikan masalah kontekstual sesuai TP.',
      cognitiveLevel: manualLevel || selectedBloomLevels[0] || 'C3 (Mengaplikasikan)',
      questionType: chosenType,
      literacyNumeracyFocus: literacyNumeracyMode,
      promptText: promptText.trim(),
      options: parsedOptions,
      answerKey: answerKey.trim() || '-',
      maxScore: parseDecimalScore(maxScoreInput, 10),
      visual: manualVisual,
    };
    onUpdate((prev) => ({ ...prev, questions: [...prev.questions, item] }));
    setCatFilter(category);
    setIndicator('');
    setPromptText('');
    setAnswerKey('');
    setManualVisual(undefined);
    setShowAdd(false);
  };

  const handleClearFilteredQuestions = () => {
    onUpdate((prev) => ({
      ...prev,
      questions:
        catFilter === 'Semua'
          ? []
          : prev.questions.filter((q) => q.category !== catFilter),
    }));
    setGeneratedBatchIds([]);
    setConfirmClearCat(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Formatif · Sumatif Lingkup Materi (UH) · STS · SAS · Taksonomi Bloom
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kisi-Kisi Soal &amp; Bank Soal / Naskah Penilaian
          </h1>
        </div>
        <div className="flex items-center gap-3 no-print shrink-0">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {showAdd ? 'Tutup Panel Buat Soal' : 'Buat / Generate Soal'}
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('Kisi-Kisi & Naskah Penilaian')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Dokumen
          </button>
        </div>
      </div>

      {/* Mode & Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'kisikisi', label: 'Kisi-Kisi Soal' },
              { id: 'naskah', label: 'Naskah Soal Siap Cetak' },
              { id: 'kunci', label: 'Kunci & Pedoman Skor' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === m.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value as 'Semua' | AssessmentCategory);
              setConfirmClearCat(false);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="Semua">Semua Jenis Penilaian</option>
            <option value="Formatif">Formatif</option>
            <option value="Sumatif Lingkup Materi (UH)">Sumatif Lingkup Materi (UH)</option>
            <option value="Sumatif Tengah Semester (STS)">Sumatif Tengah Semester (STS)</option>
            <option value="Sumatif Akhir Semester (SAS)">Sumatif Akhir Semester (SAS)</option>
          </select>

          {filteredQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearCat(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus ({filteredQuestions.length})
            </button>
          )}
        </div>
      </div>

      {confirmClearCat && (
        <div className="no-print flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Hapus seluruh {filteredQuestions.length} butir soal pada tampilan{' '}
            <strong>{catFilter === 'Semua' ? 'Semua Jenis Penilaian' : catFilter}</strong>?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClearCat(false)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleClearFilteredQuestions}
              className="rounded-md bg-red-600 px-3 py-1 font-medium text-white hover:bg-red-700"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleAddManualQuestion}
          className="rounded-lg border border-slate-200 bg-white p-6 space-y-5 no-print"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Penyusunan Kisi-Kisi &amp; Generator Butir Soal AI
              </h2>
              <p className="text-xs text-slate-500">
                Pilih Jenis Penilaian, beberapa TP, beberapa Bentuk Soal, Level Taksonomi Bloom,
                dan Jumlah Soal, lalu klik Generate AI untuk mengisi seluruh isian di bawahnya.
              </p>
            </div>
            <AiGenerateButton
              label={`Generate AI Butir Soal (${Math.min(150, Math.max(1, Math.round(Number(questionCountInput) || 1)))})`}
              loading={aiQuestionLoading}
              onClick={handleGenerateAiQuestions}
            />
          </div>

          {aiProgressText && (
            <p className="rounded-md border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800">
              {aiProgressText}
            </p>
          )}
          {aiQuestionError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {aiQuestionError}
            </p>
          )}
          {aiQuestionSuccess && (
            <p className="rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-800">
              {aiQuestionSuccess}
            </p>
          )}

          {/* Row 1: Jenis Penilaian, Jumlah Soal, Bobot Default */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                1. Jenis Penilaian
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as AssessmentCategory)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Formatif">Formatif</option>
                <option value="Sumatif Lingkup Materi (UH)">Sumatif Lingkup Materi (UH)</option>
                <option value="Sumatif Tengah Semester (STS)">Sumatif Tengah Semester (STS)</option>
                <option value="Sumatif Akhir Semester (SAS)">Sumatif Akhir Semester (SAS)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jumlah Soal
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={questionCountInput}
                onChange={(e) => setQuestionCountInput(e.target.value.replace(/[^\d]/g, ''))}
                onBlur={() => {
                  const normalized = Math.min(
                    150,
                    Math.max(1, Math.round(Number(questionCountInput) || 1)),
                  );
                  setQuestionCountInput(String(normalized));
                }}
                placeholder="mis. 40 atau 50"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bobot Skor Default (Desimal Didukung)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={maxScoreInput}
                onChange={(e) => setMaxScoreInput(e.target.value)}
                onBlur={() =>
                  setMaxScoreInput(formatDecimalScore(parseDecimalScore(maxScoreInput, 10)))
                }
                placeholder="mis. 2.5 atau 10"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Multi-Select TP Terkait (Menyesuaikan Penilaian) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  2. Tujuan Pembelajaran (TP) Terkait — Bisa Pilih Lebih dari 1 (
                  {activeTpIds.length} TP dipilih)
                </label>
                <p className="text-[11px] text-teal-800">
                  {getCategoryTpHint(category, db.profile.semester)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTpIds(recommendedTpIds)}
                  className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-100"
                >
                  Sesuaikan Penilaian
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTpIds(sortedTps.map((t) => t.id))}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTpIds([])}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            {sortedTps.length > 0 ? (
              <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
                {sortedTps.map((t) => {
                  const checked = selectedTpIds.includes(t.id);
                  const isRecommended = recommendedTpIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 text-xs transition-colors ${
                        checked
                          ? 'border-teal-600 bg-white text-slate-900'
                          : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTpSelection(t.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold text-teal-800">{t.code}</span>
                          <span className="text-[11px] text-slate-500">
                            · Sem {t.semester}
                            {t.gradeLevel ? ` · ${t.gradeLevel}` : ''}
                          </span>
                          {isRecommended && (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">
                              [Sesuai {category === 'Sumatif Lingkup Materi (UH)' ? 'UH' : category.includes('STS') ? 'STS' : category.includes('SAS') ? 'SAS' : 'Formatif'}]
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-slate-800 truncate">{t.materialTopic}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{t.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-amber-700">
                Belum ada TP tersedia. Silakan lengkapi CP, TP &amp; Alur (TP) terlebih dahulu.
              </p>
            )}
          </div>

          {/* Row 3: Multi-Select Bentuk Soal & Level Taksonomi Bloom */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Bentuk Soal Multi-Select */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800">
                  3. Bentuk Soal — Bisa Pilih Lebih dari 1 ({selectedQuestionTypes.length} dipilih)
                </label>
                <button
                  type="button"
                  onClick={() => setSelectedQuestionTypes([...ALL_QUESTION_TYPES])}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Pilih Semua Bentuk
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ALL_QUESTION_TYPES.map((qt) => {
                  const checked = selectedQuestionTypes.includes(qt);
                  return (
                    <label
                      key={qt}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-teal-600 bg-white text-teal-900'
                          : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleQuestionTypeSelection(qt)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>{qt}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Level Kognitif Taksonomi Bloom Multi-Select */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800">
                  4. Level Kognitif (Taksonomi Bloom) ({selectedBloomLevels.length} dipilih)
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBloomLevels(['C1 (Mengingat)', 'C2 (Memahami)'])
                    }
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    LOTS
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBloomLevels(['C3 (Mengaplikasikan)'])}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    MOTS
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBloomLevels([
                        'C4 (Menganalisis)',
                        'C5 (Mengevaluasi)',
                        'C6 (Mencipta)',
                      ])
                    }
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    HOTS
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBloomLevels(BLOOM_LEVEL_OPTIONS.map((b) => b.label))
                    }
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Semua C1–C6
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BLOOM_LEVEL_OPTIONS.map((bl) => {
                  const checked = selectedBloomLevels.includes(bl.label);
                  return (
                    <label
                      key={bl.code}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-teal-600 bg-white text-teal-900'
                          : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBloomSelection(bl.label)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span className="truncate">{bl.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 4: Unsur Literasi & Numerasi + Stimulus Visual Soal */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-teal-200/80 bg-teal-50/40 p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  5. Muatan Literasi &amp; Numerasi (AKM)
                </label>
                <p className="text-[11px] text-slate-600">
                  Soal AI menyertakan stimulus bacaan informasi (Literasi) dan data angka, tabel,
                  persentase, atau penalaran kuantitatif (Numerasi).
                </p>
              </div>
              <select
                value={literacyNumeracyMode}
                onChange={(e) => setLiteracyNumeracyMode(e.target.value as LiteracyNumeracyFocus)}
                aria-label="Muatan Literasi dan Numerasi"
                className="rounded-md border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-900 focus:border-teal-600 focus:outline-none shrink-0"
              >
                <option value="Literasi & Numerasi">Terpadu: Literasi &amp; Numerasi</option>
                <option value="Literasi">Fokus Literasi (Wacana &amp; Informasi)</option>
                <option value="Numerasi">Fokus Numerasi (Data, Angka &amp; Penalaran)</option>
              </select>
            </div>

            <label className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50/60 p-4 flex items-start gap-3 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={includeVisuals}
                onChange={(e) => setIncludeVisuals(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <div>
                <span className="block text-xs font-semibold text-slate-800">
                  6. Sertakan Gambar, Ilustrasi, Grafik &amp; Poster Otomatis (AI)
                </span>
                <span className="block text-[11px] text-slate-600 mt-0.5">
                  AI melengkapi soal dengan grafik batang/garis/lingkaran, tabel data, poster
                  edukasi, diagram alur, atau ilustrasi gambar sesuai topik soal (juga mendukung
                  unggah gambar manual).
                </span>
              </div>
            </label>
          </div>

          {/* Isian di bawahnya: Terisi Otomatis untuk Semua Butir Soal Hasil Generate AI */}
          {generatedBatchItems.length > 0 ? (
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Hasil Isian Otomatis ({generatedBatchItems.length} Butir Soal &amp; Kisi-Kisi)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Semua isian di bawah ini sudah terisi otomatis oleh AI dan langsung tersimpan ke
                    Kisi-Kisi, Naskah Soal, dan Kunci Jawaban. Anda dapat menyunting langsung bila
                    diperlukan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGeneratedBatchIds([]);
                    setAiQuestionSuccess('');
                    setIndicator('');
                    setPromptText('');
                    setAnswerKey('');
                    setManualVisual(undefined);
                  }}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Kosongkan Editor Batch
                </button>
              </div>

              <div className="space-y-4">
                {generatedBatchItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                      <span className="font-mono text-xs font-bold text-teal-800">
                        BUTIR SOAL #{item.questionNumber} (Item {idx + 1} dari{' '}
                        {generatedBatchItems.length})
                      </span>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                        <select
                          value={item.tpId}
                          onChange={(e) =>
                            updateGeneratedQuestion(item.id, { tpId: e.target.value })
                          }
                          aria-label={`TP soal ${item.questionNumber}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                        >
                          {sortedTps.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.code} — {t.materialTopic}
                            </option>
                          ))}
                        </select>
                        <select
                          value={item.questionType}
                          onChange={(e) => {
                            const nextType = e.target.value as QuestionType;
                            updateGeneratedQuestion(item.id, {
                              questionType: nextType,
                              options:
                                nextType === 'Benar/Salah'
                                  ? normalizeTrueFalseStatements(item.options)
                                  : nextType === 'Isian Singkat' || nextType === 'Uraian'
                                    ? []
                                    : item.options.length > 0
                                      ? item.options
                                      : ['A. ', 'B. ', 'C. ', 'D. '],
                            });
                          }}
                          aria-label={`Bentuk soal ${item.questionNumber}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                        >
                          {ALL_QUESTION_TYPES.map((qt) => (
                            <option key={qt} value={qt}>
                              {qt}
                            </option>
                          ))}
                        </select>
                        <select
                          value={item.cognitiveLevel}
                          onChange={(e) =>
                            updateGeneratedQuestion(item.id, { cognitiveLevel: e.target.value })
                          }
                          aria-label={`Level kognitif soal ${item.questionNumber}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                        >
                          {!BLOOM_LEVEL_OPTIONS.some((b) => b.label === item.cognitiveLevel) && (
                            <option value={item.cognitiveLevel}>{item.cognitiveLevel}</option>
                          )}
                          {BLOOM_LEVEL_OPTIONS.map((b) => (
                            <option key={b.code} value={b.label}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={item.literacyNumeracyFocus || 'Literasi & Numerasi'}
                          onChange={(e) =>
                            updateGeneratedQuestion(item.id, {
                              literacyNumeracyFocus: e.target.value as LiteracyNumeracyFocus,
                            })
                          }
                          aria-label={`Muatan literasi numerasi soal ${item.questionNumber}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                        >
                          {LITERACY_NUMERACY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="any"
                          min={0.01}
                          value={item.maxScore}
                          onChange={(e) => {
                            const parsed = Number.parseFloat(e.target.value);
                            if (Number.isFinite(parsed) && parsed >= 0) {
                              updateGeneratedQuestion(item.id, {
                                maxScore: Math.round(parsed * 100) / 100,
                              });
                            }
                          }}
                          aria-label={`Bobot skor soal ${item.questionNumber}`}
                          className="w-24 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Indikator Soal (untuk Kisi-Kisi)
                      </label>
                      <input
                        type="text"
                        value={item.indicator}
                        onChange={(e) =>
                          updateGeneratedQuestion(item.id, { indicator: e.target.value })
                        }
                        className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Rumusan Pertanyaan / Stimulus
                        </label>
                        <textarea
                          rows={3}
                          value={item.promptText}
                          onChange={(e) =>
                            updateGeneratedQuestion(item.id, { promptText: e.target.value })
                          }
                          className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div className="space-y-2.5">
                        {QUESTION_OPTIONS_REQUIRED.includes(item.questionType) && (
                          <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">
                              {item.questionType === 'Benar/Salah'
                                ? '4 Pernyataan Benar/Salah (1 baris per pernyataan)'
                                : 'Opsi Jawaban (1 baris per opsi)'}
                            </label>
                            <textarea
                              rows={item.questionType === 'Benar/Salah' ? 4 : 3}
                              value={item.options.join('\n')}
                              onChange={(e) =>
                                updateGeneratedQuestion(item.id, {
                                  options: e.target.value.replace(/\r/g, '').split('\n'),
                                })
                              }
                              className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs"
                            />
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Kunci Jawaban / Pedoman Penskoran
                          </label>
                          <input
                            type="text"
                            value={item.answerKey}
                            onChange={(e) =>
                              updateGeneratedQuestion(item.id, { answerKey: e.target.value })
                            }
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Visual Stimulus Preview & Controls */}
                    <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Media Visual / Stimulus Soal
                          {item.visual ? ` (${VISUAL_KIND_LABELS[item.visual.kind]})` : ' (Belum ada)'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                            <ImagePlus className="h-3.5 w-3.5 text-teal-700" />
                            <span>{item.visual ? 'Ganti dengan Gambar' : 'Unggah Gambar'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                handleUploadImageForQuestion(file, (dataUrl, defaultTitle) => {
                                  updateGeneratedQuestion(item.id, {
                                    visual: {
                                      kind: 'ilustrasi_gambar',
                                      title: item.visual?.title || defaultTitle,
                                      caption: item.visual?.caption,
                                      imageDataUrl: dataUrl,
                                    },
                                  });
                                });
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {item.visual && (
                            <button
                              type="button"
                              onClick={() =>
                                updateGeneratedQuestion(item.id, { visual: undefined })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                            >
                              <X className="h-3 w-3" />
                              Hapus Visual
                            </button>
                          )}
                        </div>
                      </div>
                      {item.visual && (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={item.visual.title}
                              onChange={(e) =>
                                updateGeneratedQuestion(item.id, {
                                  visual: { ...item.visual!, title: e.target.value },
                                })
                              }
                              placeholder="Judul gambar/grafik/poster..."
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs"
                            />
                            <input
                              type="text"
                              value={item.visual.caption || ''}
                              onChange={(e) =>
                                updateGeneratedQuestion(item.id, {
                                  visual: { ...item.visual!, caption: e.target.value },
                                })
                              }
                              placeholder="Keterangan singkat visual..."
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs"
                            />
                          </div>
                          <QuestionVisualRenderer visual={item.visual} compact />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    TP Utama (untuk 1 Butir Manual)
                  </label>
                  <select
                    value={manualTpId}
                    onChange={(e) => setManualTpId(e.target.value)}
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  >
                    {sortedTps.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.materialTopic}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Bentuk Soal (Manual)
                  </label>
                  <select
                    value={manualType}
                    onChange={(e) => {
                      const next = e.target.value as QuestionType;
                      setManualType(next);
                      if (next === 'Benar/Salah') {
                        setOptionsText('1. \n2. \n3. \n4. ');
                      } else if (next === 'Pilihan Ganda' || next === 'PG Kompleks') {
                        setOptionsText('A. \nB. \nC. \nD. ');
                      }
                    }}
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  >
                    {ALL_QUESTION_TYPES.map((qt) => (
                      <option key={qt} value={qt}>
                        {qt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Level Kognitif (Taksonomi Bloom)
                  </label>
                  <select
                    value={manualLevel}
                    onChange={(e) => setManualLevel(e.target.value)}
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  >
                    {BLOOM_LEVEL_OPTIONS.map((b) => (
                      <option key={b.code} value={b.label}>
                        {b.code} - {b.label.replace(`${b.code} `, '')} ({b.group})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Indikator Soal (untuk Kisi-Kisi)
                </label>
                <input
                  type="text"
                  value={indicator}
                  onChange={(e) => setIndicator(e.target.value)}
                  placeholder="Disajikan situasi..., peserta didik dapat..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Rumusan Pertanyaan / Stimulus
                  </label>
                  <textarea
                    rows={4}
                    required={generatedBatchItems.length === 0}
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    placeholder="Tuliskan pertanyaan atau klik Generate AI Butir Soal di atas..."
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-3">
                  {QUESTION_OPTIONS_REQUIRED.includes(manualType) && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {manualType === 'Benar/Salah'
                          ? '4 Pernyataan Benar/Salah (1 baris per pernyataan)'
                          : 'Opsi Jawaban (1 baris per opsi)'}
                      </label>
                      <textarea
                        rows={manualType === 'Benar/Salah' ? 4 : 3}
                        value={optionsText}
                        onChange={(e) => setOptionsText(e.target.value)}
                        placeholder={
                          manualType === 'Benar/Salah'
                            ? '1. Pernyataan pertama...\n2. Pernyataan kedua...\n3. Pernyataan ketiga...\n4. Pernyataan keempat...'
                            : undefined
                        }
                        className="w-full rounded-md border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Kunci Jawaban / Rubrik Skor
                    </label>
                    <input
                      type="text"
                      value={answerKey}
                      onChange={(e) => setAnswerKey(e.target.value)}
                      className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">
                    Gambar / Ilustrasi / Grafik Pendukung Soal (Opsional)
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
                      <ImagePlus className="h-3.5 w-3.5 text-teal-700" />
                      <span>{manualVisual ? 'Ganti Gambar' : 'Unggah Gambar'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          handleUploadImageForQuestion(file, (dataUrl, defaultTitle) => {
                            setManualVisual({
                              kind: 'ilustrasi_gambar',
                              title: manualVisual?.title || defaultTitle,
                              caption: manualVisual?.caption,
                              imageDataUrl: dataUrl,
                            });
                          });
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {manualVisual && (
                      <button
                        type="button"
                        onClick={() => setManualVisual(undefined)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                      >
                        <X className="h-3 w-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
                {manualVisual && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={manualVisual.title}
                        onChange={(e) =>
                          setManualVisual({ ...manualVisual, title: e.target.value })
                        }
                        placeholder="Judul visual..."
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={manualVisual.caption || ''}
                        onChange={(e) =>
                          setManualVisual({ ...manualVisual, caption: e.target.value })
                        }
                        placeholder="Keterangan singkat..."
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
                      />
                    </div>
                    <QuestionVisualRenderer visual={manualVisual} compact />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              {generatedBatchItems.length > 0 ? 'Simpan & Selesai' : 'Simpan Soal'}
            </button>
          </div>
        </form>
      )}

      {/* Content Display Modes */}
      {viewMode === 'kisikisi' && (
        <section className="print-container rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Kisi-Kisi Penulisan Soal ({filteredQuestions.length} Butir)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3 w-14">No</th>
                  <th className="px-4 py-3 w-28">Kode TP</th>
                  <th className="px-4 py-3 w-44">Jenis Penilaian</th>
                  <th className="px-4 py-3">Indikator Soal</th>
                  <th className="px-4 py-3 w-40">Level Kognitif</th>
                  <th className="px-4 py-3 w-32">Bentuk</th>
                  <th className="px-4 py-3 w-20 text-right">Bobot</th>
                  <th className="px-4 py-3 w-12 no-print"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuestions.map((q) => {
                  const tpCodes =
                    q.tpIds && q.tpIds.length > 0
                      ? q.tpIds
                          .map((id) => db.tps.find((t) => t.id === id)?.code)
                          .filter(Boolean)
                          .join(', ')
                      : db.tps.find((t) => t.id === q.tpId)?.code || '-';
                  return (
                    <tr key={q.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                        {q.questionNumber}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700">
                        {tpCodes}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{q.category}</td>
                      <td className="px-4 py-3 text-slate-800 space-y-1">
                        <p>{q.indicator}</p>
                        {q.literacyNumeracyFocus && (
                          <p className="text-[11px] font-medium text-teal-700">
                            Muatan AKM: {q.literacyNumeracyFocus}
                          </p>
                        )}
                        {q.visual && (
                          <p className="text-[11px] text-slate-500">
                            Media Visual: {VISUAL_KIND_LABELS[q.visual.kind]} — {q.visual.title}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{q.cognitiveLevel}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{q.questionType}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatDecimalScore(q.maxScore)}
                      </td>
                      <td className="px-4 py-3 text-right no-print">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              questions: prev.questions.filter((item) => item.id !== q.id),
                            }))
                          }
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredQuestions.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                      Belum ada butir soal untuk kategori ini. Gunakan panel di atas untuk membuat
                      atau menghasilkan soal dengan AI.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredQuestions.length > 0 && (
                <tfoot className="border-t border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-800">
                  <tr>
                    <td colSpan={6} className="px-4 py-2.5 text-right">
                      Total Bobot Skor ({filteredQuestions.length} Butir)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-teal-800 tabular-nums">
                      {formatDecimalScore(
                        filteredQuestions.reduce((acc, q) => acc + (Number(q.maxScore) || 0), 0),
                      )}
                    </td>
                    <td className="no-print" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      )}

      {viewMode === 'naskah' && (
        <article className="print-container rounded-lg border border-slate-200 bg-white p-8 space-y-6">
          <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              {db.profile.schoolName} · Tahun Ajaran {db.profile.academicYear}
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              NASKAH PENILAIAN {catFilter === 'Semua' ? 'TERPADU' : catFilter.toUpperCase()}
            </h2>
            <p className="text-xs text-slate-600">
              Mata Pelajaran: {db.profile.subject} · Kelas {db.profile.className} · Semester{' '}
              {db.profile.semester}
            </p>
          </div>
          <div className="space-y-5">
            {filteredQuestions.map((q) => (
              <div key={q.id} className="space-y-2 print-break-inside-avoid">
                <div className="flex items-baseline gap-2 text-sm">
                  <span className="font-mono font-semibold text-slate-900">
                    {q.questionNumber}.
                  </span>
                  <p className="text-slate-900 leading-relaxed">{q.promptText}</p>
                </div>
                {q.visual && (
                  <div className="pl-6 py-1">
                    <QuestionVisualRenderer visual={q.visual} />
                  </div>
                )}
                {q.questionType === 'Benar/Salah' ? (
                  <div className="pl-6">
                    <table className="w-full max-w-2xl border-collapse border border-slate-300 text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-700">
                          <th className="border border-slate-300 px-2.5 py-1.5 w-10 text-center">
                            No
                          </th>
                          <th className="border border-slate-300 px-3 py-1.5 text-left">
                            Pernyataan
                          </th>
                          <th className="border border-slate-300 px-3 py-1.5 w-20 text-center">
                            Benar
                          </th>
                          <th className="border border-slate-300 px-3 py-1.5 w-20 text-center">
                            Salah
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {normalizeTrueFalseStatements(q.options).map((stmt, idx) => {
                          const cleanText = stmt.replace(/^\d+[.)]\s*/, '');
                          return (
                            <tr key={idx}>
                              <td className="border border-slate-300 px-2.5 py-2 text-center font-mono text-slate-600">
                                {idx + 1}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 text-slate-800 leading-relaxed">
                                {cleanText}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 text-center">
                                <input
                                  type="radio"
                                  name={`tf-${q.id}-${idx}`}
                                  aria-label={`Soal ${q.questionNumber} Pernyataan ${idx + 1} Benar`}
                                  className="h-4 w-4 accent-teal-700 cursor-pointer"
                                />
                              </td>
                              <td className="border border-slate-300 px-3 py-2 text-center">
                                <input
                                  type="radio"
                                  name={`tf-${q.id}-${idx}`}
                                  aria-label={`Soal ${q.questionNumber} Pernyataan ${idx + 1} Salah`}
                                  className="h-4 w-4 accent-teal-700 cursor-pointer"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  q.options.length > 0 && (
                    <ul className="pl-6 space-y-1 text-sm text-slate-700">
                      {q.options.map((opt, idx) => (
                        <li key={idx}>{opt}</li>
                      ))}
                    </ul>
                  )
                )}
                {q.questionType !== 'Benar/Salah' && q.options.length === 0 && (
                  <p className="pl-6 text-xs text-slate-400 italic">
                    (Soal {q.questionType} — Bobot skor maksimal: {q.maxScore})
                  </p>
                )}
              </div>
            ))}
          </div>
        </article>
      )}

      {viewMode === 'kunci' && (
        <section className="print-container rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-200 pb-3">
            Kunci Jawaban &amp; Pedoman Penskoran
          </h2>
          <div className="divide-y divide-slate-100">
            {filteredQuestions.map((q) => (
              <div key={q.id} className="py-3 flex items-start justify-between gap-4 text-sm">
                <div className="space-y-0.5">
                  <p className="font-medium text-slate-900">
                    Soal No. {q.questionNumber} ({q.questionType} · {q.cognitiveLevel})
                  </p>
                  <p className="text-slate-700">{q.answerKey}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-teal-700 whitespace-nowrap tabular-nums">
                  Skor Maks: {q.maxScore}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ============================================================================
 * 3C. DAFTAR NILAI SISWA TERPADU
 * ============================================================================ */
function GradebookView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const identityClasses = getFilledTeachingClasses(db.profile);
  const studentImportedClasses = Array.from(
    new Set(
      db.students
        .map((s) => (s.className || '').trim())
        .filter(
          (c) => c.length > 0 && !identityClasses.some((idCls) => isSameClassName(idCls, c)),
        ),
    ),
  );
  const defaultClass =
    (db.profile.homeroomClass || '').trim() || identityClasses[0] || db.profile.className || 'VII-A';

  const [selectedClassState, setSelectedClassState] = useState<string>(defaultClass);
  const allAvailableClasses = [...identityClasses, ...studentImportedClasses];
  const selectedClass =
    selectedClassState === 'Semua'
      ? 'Semua'
      : allAvailableClasses.find((c) => isSameClassName(c, selectedClassState)) ||
        allAvailableClasses[0] ||
        defaultClass;

  const activeStudents = db.students.filter((s) => {
    if (s.status !== 'Aktif') return false;
    if (selectedClass === 'Semua') return true;
    return isSameClassName(getStudentClassName(s, db.profile), selectedClass);
  });

  const classAttendances =
    selectedClass === 'Semua'
      ? db.attendance
      : db.attendance.filter((a) =>
          isSameClassName(a.className || defaultClass, selectedClass),
        );

  const weights = db.profile.scoreWeights;
  const [draftScores, setDraftScores] = useState<Record<string, StudentScoreRow>>({});
  const [saveMessage, setSaveMessage] = useState('');

  const getEffectiveScoreRow = (studentId: string): StudentScoreRow => {
    if (draftScores[studentId]) return draftScores[studentId];
    return (
      db.scores.find((sc) => sc.studentId === studentId) || {
        studentId,
        formatif: 0,
        tugas: 0,
        praktik: 0,
        sumatifUh: 0,
        sts: 0,
        sas: 0,
      }
    );
  };

  const hasUnsavedChanges = Object.keys(draftScores).length > 0;

  const updateScoreCell = (
    studentId: string,
    field: keyof Omit<StudentScoreRow, 'studentId'>,
    rawVal: string,
  ) => {
    const parsed = Number.parseFloat(rawVal);
    const val = Number.isFinite(parsed) ? Math.min(100, Math.max(0, Math.round(parsed * 100) / 100)) : 0;
    setSaveMessage('');
    setDraftScores((prev) => {
      const base = prev[studentId] ||
        db.scores.find((s) => s.studentId === studentId) || {
          studentId,
          formatif: 0,
          tugas: 0,
          praktik: 0,
          sumatifUh: 0,
          sts: 0,
          sas: 0,
        };
      return {
        ...prev,
        [studentId]: {
          ...base,
          [field]: val,
        },
      };
    });
  };

  const handleSaveScores = () => {
    if (activeStudents.length === 0) return;
    onUpdate((prev) => {
      const nextByStudent = new Map<string, StudentScoreRow>();
      for (const existing of prev.scores) {
        nextByStudent.set(existing.studentId, existing);
      }
      for (const student of activeStudents) {
        const effective =
          draftScores[student.id] ||
          nextByStudent.get(student.id) || {
            studentId: student.id,
            formatif: 0,
            tugas: 0,
            praktik: 0,
            sumatifUh: 0,
            sts: 0,
            sas: 0,
          };
        nextByStudent.set(student.id, effective);
      }
      for (const [id, row] of Object.entries(draftScores)) {
        nextByStudent.set(id, row);
      }
      return {
        ...prev,
        scores: Array.from(nextByStudent.values()),
      };
    });
    setDraftScores({});
    setSaveMessage(
      `Nilai ${activeStudents.length} siswa (${selectedClass === 'Semua' ? 'Semua Kelas' : `Kelas ${selectedClass}`}) berhasil disimpan.`,
    );
  };

  const updateWeight = (field: keyof typeof weights, rawVal: string) => {
    const val = Math.max(0, Math.min(100, Number(rawVal) || 0));
    onUpdate((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        scoreWeights: { ...prev.profile.scoreWeights, [field]: val },
      },
    }));
  };

  const totalWeight =
    weights.formatif +
    weights.tugas +
    weights.praktik +
    weights.sumatifUh +
    weights.sts +
    weights.sas;

  const exportGradebookCsv = () => {
    downloadCsv(
      `daftar-nilai-${selectedClass}-${db.profile.subject}.csv`,
      [
        'NIS',
        'Nama Siswa',
        'Kelas',
        'Kehadiran (%)',
        'Formatif',
        'Tugas',
        'Praktik',
        'Sumatif UH',
        'STS',
        'SAS',
        'Nilai Akhir',
        'Status KKTP',
      ],
      activeStudents.map((s) => {
        const row = getEffectiveScoreRow(s.id);
        const na = calculateFinalScore(row, weights);
        const pred = getScorePredicate(na, db.profile.kktpThreshold);
        const att = summarizeStudentAttendance(
          s.id,
          db.attendance.filter((a) =>
            isSameClassName(a.className || defaultClass, getStudentClassName(s, db.profile)),
          ),
        );
        return [
          s.nis,
          s.name,
          getStudentClassName(s, db.profile),
          att.totalDays > 0 ? `${att.percentage}%` : '-',
          row.formatif,
          row.tugas,
          row.praktik,
          row.sumatifUh,
          row.sts,
          row.sas,
          na,
          pred.label,
        ];
      }),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {db.profile.subject} · {selectedClass === 'Semua' ? 'Semua Kelas' : `Kelas ${selectedClass}`}{' '}
            ({activeStudents.length} siswa dari data Presensi Siswa) · Ambang KKTP{' '}
            <span className="font-mono">{db.profile.kktpThreshold}</span>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Daftar Nilai Siswa Terpadu
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-2.5 no-print shrink-0">
          <div>
            <label
              htmlFor="gradebook-class-select"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Kelas (Identitas Sekolah &amp; Guru)
            </label>
            <select
              id="gradebook-class-select"
              value={selectedClass}
              onChange={(e) => setSelectedClassState(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none min-w-[140px]"
            >
              <optgroup label="Kelas Sesuai Identitas Sekolah & Guru">
                {identityClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </optgroup>
              {studentImportedClasses.length > 0 && (
                <optgroup label="Kelas Tambahan (Data Presensi / Impor)">
                  {studentImportedClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="Semua">Semua Kelas</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleSaveScores}
            disabled={activeStudents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            Simpan
          </button>
          <button
            type="button"
            onClick={exportGradebookCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => triggerPrint(`Daftar Nilai Siswa Terpadu - ${selectedClass}`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Nilai
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="no-print rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-800">
          {saveMessage}
        </div>
      )}

      {/* Weight Config Strip */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p className="text-xs font-semibold text-slate-900">
            Konfigurasi Bobot Nilai Akhir (%)
          </p>
          <p
            className={`font-mono text-xs font-semibold ${
              totalWeight === 100 ? 'text-teal-700' : 'text-amber-700'
            }`}
          >
            Total Bobot: {totalWeight}% {totalWeight !== 100 && '(Disarankan tepat 100%)'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 text-xs">
          {(
            [
              { key: 'formatif', label: 'Formatif' },
              { key: 'tugas', label: 'Tugas' },
              { key: 'praktik', label: 'Praktik' },
              { key: 'sumatifUh', label: 'Sumatif UH' },
              { key: 'sts', label: 'STS' },
              { key: 'sas', label: 'SAS' },
            ] as const
          ).map((w) => (
            <div key={w.key}>
              <label className="block text-slate-500 mb-1">{w.label}</label>
              <input
                type="number"
                min={0}
                max={100}
                value={weights[w.key]}
                onChange={(e) => updateWeight(w.key, e.target.value)}
                className="w-full rounded border border-slate-200 px-2.5 py-1.5 font-mono text-sm"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Editable Gradebook Grid */}
      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Kelas: <strong className="text-slate-900">{selectedClass === 'Semua' ? 'Semua Kelas' : selectedClass}</strong> · Mata Pelajaran:{' '}
            <strong className="text-slate-900">{db.profile.subject}</strong>
          </span>
          <span>
            Sumber Siswa: <strong className="text-teal-700">Presensi Siswa</strong> ({activeStudents.length} siswa aktif · {classAttendances.length} hari presensi tercatat)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-3 py-3 w-10">No</th>
                <th className="px-3 py-3 min-w-[190px]">Nama Peserta Didik</th>
                <th className="px-3 py-3 w-24">Kelas</th>
                <th className="px-2 py-3 text-right w-20">Formatif</th>
                <th className="px-2 py-3 text-right w-20">Tugas</th>
                <th className="px-2 py-3 text-right w-20">Praktik</th>
                <th className="px-2 py-3 text-right w-24">Sumatif UH</th>
                <th className="px-2 py-3 text-right w-20">STS</th>
                <th className="px-2 py-3 text-right w-20">SAS</th>
                <th className="px-3 py-3 text-right w-24">Nilai Akhir</th>
                <th className="px-3 py-3 min-w-[160px]">Ketercapaian KKTP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeStudents.map((s, idx) => {
                const studentClass = getStudentClassName(s, db.profile);
                const att = summarizeStudentAttendance(
                  s.id,
                  db.attendance.filter((a) =>
                    isSameClassName(a.className || defaultClass, studentClass),
                  ),
                );
                const row = getEffectiveScoreRow(s.id);
                const na = calculateFinalScore(row, weights);
                const pred = getScorePredicate(na, db.profile.kktpThreshold);
                const toneClass =
                  pred.tone === 'emerald'
                    ? 'text-teal-700'
                    : pred.tone === 'amber'
                      ? 'text-amber-700'
                      : 'text-red-700';

                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {s.nis}
                        {att.totalDays > 0 && (
                          <span className="ml-2 text-teal-700">
                            · Hadir {att.percentage}% ({att.H + att.T}/{att.totalDays})
                          </span>
                        )}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-medium text-slate-700">
                      {studentClass}
                    </td>
                    {(['formatif', 'tugas', 'praktik', 'sumatifUh', 'sts', 'sas'] as const).map(
                      (field) => (
                        <td key={field} className="px-2 py-2 text-right">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={row[field]}
                            onChange={(e) => updateScoreCell(s.id, field, e.target.value)}
                            className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                      ),
                    )}
                    <td className="px-3 py-2.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {na.toFixed(1)}
                    </td>
                    <td className={`px-3 py-2.5 text-xs font-medium ${toneClass}`}>
                      {pred.label}
                    </td>
                  </tr>
                );
              })}
              {activeStudents.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-xs text-slate-500">
                    Belum ada data siswa aktif untuk{' '}
                    <strong>{selectedClass === 'Semua' ? 'kelas mana pun' : `Kelas ${selectedClass}`}</strong>{' '}
                    pada data Presensi Siswa. Silakan tambahkan atau impor daftar siswa terlebih dahulu
                    di menu <strong>Presensi Siswa</strong>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Save Action Bar */}
        <div className="no-print flex flex-col gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600">
            {hasUnsavedChanges ? (
              <span className="font-medium text-amber-700">
                Ada perubahan nilai yang belum disimpan. Klik <strong>Simpan</strong> untuk menyimpan hasil nilai siswa.
              </span>
            ) : saveMessage ? (
              <span className="font-medium text-teal-700">{saveMessage}</span>
            ) : (
              <span>
                Input nilai pada kolom tabel di atas, lalu klik <strong>Simpan</strong> untuk menyimpan hasil nilai siswa.
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={handleSaveScores}
            disabled={activeStudents.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Save className="h-4 w-4" />
            Simpan
          </button>
        </div>
      </section>
    </div>
  );
}
