import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Database,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  PANDUAN_MAPEL_DATABASE,
  PANDUAN_MAPEL_REGULATION,
  PANDUAN_MAPEL_SOURCE_URL,
  findPanduanMapelReference,
  getAllPanduanSubjectNames,
  getGradeLevelsForPhase,
} from '../../data/panduanMapelDb.ts';
import { DIMENSI_PROFIL_LULUSAN, MONTHS_BY_SEMESTER } from '../../data/seedData.ts';
import type {
  BentukKokurikuler,
  CapaianPembelajaran,
  CustomPanduanReference,
  DimensiProfilLulusan,
  Kebiasaan7Kaih,
  KokurikulerModule,
  KokurikulerRubricRow,
  PrinsipPembelajaranMendalam,
  RppPembelajaranMendalam,
  RppRubrikRow,
  SchoolDatabase,
  Semester,
  TujuanPembelajaran,
} from '../../types.ts';
import { requestAiGeneration } from '../../utils/aiAssist.ts';
import {
  buildAutoPromesSchedule,
  buildAutoRppsFromAtpAndPromes,
  buildDefaultRppRubrikRows,
  buildRppFromTpAndPromes,
  formatPromesWeeksSummary,
} from '../../utils/curriculumSync.ts';
import {
  exportActiveDocumentToPdf,
  exportActiveDocumentToWord,
  exportRppBundleToPdf,
  exportRppBundleToWord,
  triggerPrint,
} from '../../utils/printHelper.ts';
import {
  TEACHING_GRADE_LEVEL_SLOTS,
  TEACHING_SUBJECT_SLOTS,
  getFilledTeachingGradeLevels,
  getFilledTeachingSubjects,
  normalizeFixedSlots,
} from '../../utils/profileHelpers.ts';
import { AiGenerateButton } from '../AiGenerateButton.tsx';

interface LearningAdminProps {
  section: 'cp-tp-atp' | 'prota-promes' | 'rpp' | 'kokurikuler';
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}

export function LearningAdminModule({ section, db, onUpdate }: LearningAdminProps) {
  if (section === 'cp-tp-atp') {
    return <CpTpAtpView db={db} onUpdate={onUpdate} />;
  }
  if (section === 'prota-promes') {
    return <ProtaPromesView db={db} onUpdate={onUpdate} />;
  }
  if (section === 'rpp') {
    return <RppMendalamView db={db} onUpdate={onUpdate} />;
  }
  return <KokurikulerView db={db} onUpdate={onUpdate} />;
}

/* ============================================================================
 * 1A. CP, TP & ATP VIEW
 * ============================================================================ */
const FASE_KURIKULUM_OPTIONS = [
  { value: 'Fase Fondasi', label: 'Fase Fondasi (PAUD / TK)' },
  { value: 'Fase A', label: 'Fase A (Kelas I–II SD/MI)' },
  { value: 'Fase B', label: 'Fase B (Kelas III–IV SD/MI)' },
  { value: 'Fase C', label: 'Fase C (Kelas V–VI SD/MI)' },
  { value: 'Fase D', label: 'Fase D (Kelas VII–IX SMP/MTs)' },
  { value: 'Fase E', label: 'Fase E (Kelas X SMA/SMK/MA)' },
  { value: 'Fase F', label: 'Fase F (Kelas XI–XII SMA/SMK/MA)' },
];

const MAPEL_SUGGESTIONS = getAllPanduanSubjectNames();

const CP_DRAFT_STORAGE_KEY = 'siguru_cp_inputs_v1';

function readCpDraft(profile: SchoolDatabase['profile']) {
  try {
    const raw = window.localStorage.getItem(CP_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        phase?: string;
        subject?: string;
      };
      return {
        phase: parsed.phase || profile.phase || 'Fase D',
        subject: parsed.subject ?? profile.subject ?? 'Matematika',
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    phase: profile.phase || 'Fase D',
    subject: profile.subject || 'Matematika',
  };
}

function saveCpDraft(draft: { phase: string; subject: string }) {
  try {
    window.localStorage.setItem(CP_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage write errors
  }
}

function CpTpAtpView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [semesterFilter, setSemesterFilter] = useState<'Semua' | Semester>('Semua');
  const [gradeFilter, setGradeFilter] = useState<string>('Semua');
  const [showCpForm, setShowCpForm] = useState(false);
  const [cpElement, setCpElement] = useState('');
  const [cpDesc, setCpDesc] = useState('');

  // Input pengisian otomatis CP, TP & ATP berdasarkan Fase & Mata Pelajaran
  const initialDraft = readCpDraft(db.profile);
  const [genPhase, setGenPhase] = useState(initialDraft.phase);
  const [genSubject, setGenSubject] = useState(initialDraft.subject);
  const [genMode, setGenMode] = useState<'replace' | 'append'>('replace');
  const [syncProfileMeta, setSyncProfileMeta] = useState(true);
  const [aiFullLoading, setAiFullLoading] = useState(false);
  const [aiFullError, setAiFullError] = useState('');
  const [aiFullSuccess, setAiFullSuccess] = useState('');

  const [tpCpId, setTpCpId] = useState(db.cps[0]?.id || '');
  const [tpCode, setTpCode] = useState(`TP.7.${db.tps.length + 1}`);
  const [tpGradeLevel, setTpGradeLevel] = useState(db.profile.gradeLevel || 'Kelas VII');
  const [tpTopic, setTpTopic] = useState('');
  const [tpDesc, setTpDesc] = useState('');
  const [tpScope, setTpScope] = useState('');
  const [tpAssessment, setTpAssessment] = useState('');
  const [tpSemester, setTpSemester] = useState<Semester>(db.profile.semester);
  const [tpJp, setTpJp] = useState(12);
  const [tpProfil, setTpProfil] = useState<DimensiProfilLulusan[]>(['Penalaran Kritis']);
  const [aiTpLoading, setAiTpLoading] = useState(false);
  const [aiTpError, setAiTpError] = useState('');

  // Basis Data Referensi Panduan Mapel Kemendikdasmen
  const [showDbCatalog, setShowDbCatalog] = useState(false);
  const [dbSearch, setDbSearch] = useState('');
  const [dbPhaseFilter, setDbPhaseFilter] = useState('Semua');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customSubject, setCustomSubject] = useState('');
  const [customPhase, setCustomPhase] = useState(initialDraft.phase);
  const [customElementsSummary, setCustomElementsSummary] = useState('');
  const [customJpHint, setCustomJpHint] = useState('72 JP/tahun');
  const [customNotes, setCustomNotes] = useState('');

  const customRefs = db.customPanduanRefs || [];
  const normalizedGenSubject = genSubject.trim().toLowerCase();
  const activeCustomRef =
    customRefs.find(
      (r) =>
        r.subject.trim().toLowerCase() === normalizedGenSubject &&
        (r.phase === genPhase || r.phase === 'Semua Fase'),
    ) ||
    customRefs.find(
      (r) =>
        normalizedGenSubject.length > 2 &&
        (r.subject.trim().toLowerCase().includes(normalizedGenSubject) ||
          normalizedGenSubject.includes(r.subject.trim().toLowerCase())),
    );
  const activeOfficialRef = findPanduanMapelReference(genSubject, genPhase);
  const activePhaseDetail = activeOfficialRef?.phaseDetails?.[genPhase];

  const buildCustomReferencePayload = (ref?: CustomPanduanReference) =>
    ref
      ? `Mapel: ${ref.subject} (${ref.phase}). Elemen/Cakupan: ${ref.elementsSummary}. Alokasi: ${ref.jpPerYearHint}. Pedoman ATP: ${ref.notes}`
      : undefined;

  const handleAddCustomRef = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSubject.trim() || !customElementsSummary.trim()) return;
    const newRef: CustomPanduanReference = {
      id: `panduan-custom-${Date.now()}`,
      subject: customSubject.trim(),
      phase: customPhase,
      elementsSummary: customElementsSummary.trim(),
      jpPerYearHint: customJpHint.trim() || '72 JP/tahun',
      notes: customNotes.trim() || 'Disusun bertahap dari pemahaman konsep dasar ke aplikasi kontekstual.',
      sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
    };
    onUpdate((prev) => ({
      ...prev,
      customPanduanRefs: [newRef, ...(prev.customPanduanRefs || [])],
    }));
    setGenSubject(newRef.subject);
    if (newRef.phase !== 'Semua Fase') {
      setGenPhase(newRef.phase);
      saveCpDraft({ phase: newRef.phase, subject: newRef.subject });
    } else {
      saveCpDraft({ phase: genPhase, subject: newRef.subject });
    }
    setCustomSubject('');
    setCustomElementsSummary('');
    setCustomNotes('');
    setShowCustomForm(false);
  };

  const handleGenerateFullCpTpAtp = async () => {
    const cleanSubject = genSubject.trim();
    if (!cleanSubject) {
      setAiFullError('Mohon isi Mata Pelajaran terlebih dahulu.');
      return;
    }

    setAiFullLoading(true);
    setAiFullError('');
    setAiFullSuccess('');

    try {
      const res = await requestAiGeneration<{
        cps: { element: string; description: string }[];
        tps: {
          cpElement: string;
          code: string;
          materialTopic: string;
          description: string;
          learningScope?: string;
          assessmentIdea?: string;
          gradeLevel?: string;
          semester: string;
          jpAllocation: number;
          profilLulusan: string[];
        }[];
      }>('cp_tp_atp', {
        phase: genPhase,
        subject: cleanSubject,
        customReference: buildCustomReferencePayload(activeCustomRef),
      });

      const stamp = Date.now();
      const rawCps = Array.isArray(res.cps) ? res.cps : [];
      const rawTps = Array.isArray(res.tps) ? res.tps : [];

      if (rawCps.length === 0 || rawTps.length === 0) {
        throw new Error('Hasil AI belum lengkap. Silakan klik Generate AI kembali.');
      }

      const createdCps: CapaianPembelajaran[] = rawCps.map((item, idx) => ({
        id: `cp-ai-${stamp}-${idx + 1}`,
        phase: genPhase,
        element: (item.element || `Elemen ${idx + 1}`).trim(),
        description: (item.description || '').trim(),
      }));

      const findCpIdByElement = (
        cpElementName: string,
        pool: CapaianPembelajaran[],
      ): string => {
        const needle = (cpElementName || '').trim().toLowerCase();
        const exact = pool.find((c) => c.element.trim().toLowerCase() === needle);
        if (exact) return exact.id;
        const partial = pool.find(
          (c) =>
            c.element.trim().toLowerCase().includes(needle) ||
            needle.includes(c.element.trim().toLowerCase()),
        );
        return partial?.id || pool[0]?.id || '';
      };

      const startOrder = genMode === 'append' ? db.tps.length : 0;
      const createdTps: TujuanPembelajaran[] = rawTps.map((item, idx) => {
        const validProfil = Array.isArray(item.profilLulusan)
          ? item.profilLulusan.filter((d): d is DimensiProfilLulusan =>
              (DIMENSI_PROFIL_LULUSAN as readonly string[]).includes(d),
            )
          : [];
        const sem: Semester =
          typeof item.semester === 'string' && item.semester.toLowerCase().includes('genap')
            ? 'Genap'
            : 'Ganjil';

        return {
          id: `tp-ai-${stamp}-${idx + 1}`,
          cpId: findCpIdByElement(item.cpElement, createdCps),
          code: (item.code || `TP.${idx + 1}`).trim(),
          materialTopic: (item.materialTopic || `Materi ${idx + 1}`).trim(),
          description: (item.description || '').trim(),
          learningScope: (item.learningScope || '').trim() || undefined,
          assessmentIdea: (item.assessmentIdea || '').trim() || undefined,
          gradeLevel: (item.gradeLevel || '').trim() || db.profile.gradeLevel,
          semester: sem,
          orderIndex: startOrder + idx + 1,
          jpAllocation: Math.max(2, Number(item.jpAllocation) || 8),
          profilLulusan: validProfil.length > 0 ? validProfil : ['Penalaran Kritis'],
        };
      });

      const createdPromes = buildAutoPromesSchedule(createdTps, db.profile.gradeLevel);
      const effectiveProfile = syncProfileMeta
        ? {
            ...db.profile,
            phase: genPhase,
            subject: cleanSubject,
          }
        : db.profile;
      const createdRpps = buildAutoRppsFromAtpAndPromes({
        tps: createdTps,
        cps: createdCps,
        promes: createdPromes,
        profile: effectiveProfile,
        subject: cleanSubject,
        phase: genPhase,
      });

      onUpdate((prev) => {
        const nextCps = genMode === 'replace' ? createdCps : [...prev.cps, ...createdCps];
        const nextTps = genMode === 'replace' ? createdTps : [...prev.tps, ...createdTps];
        const nextPromes =
          genMode === 'replace'
            ? createdPromes
            : [
                ...prev.promes.filter((p) => !createdPromes.some((cp) => cp.tpId === p.tpId)),
                ...createdPromes,
              ];
        const nextRpps = genMode === 'replace' ? createdRpps : [...prev.rpps, ...createdRpps];
        const nextProfile = syncProfileMeta
          ? (() => {
              const nextSubjects = normalizeFixedSlots(
                prev.profile.teachingSubjects,
                TEACHING_SUBJECT_SLOTS,
                cleanSubject,
              );
              nextSubjects[0] = cleanSubject;
              return {
                ...prev.profile,
                phase: genPhase,
                subject: cleanSubject,
                teachingSubjects: nextSubjects,
              };
            })()
          : prev.profile;

        return {
          ...prev,
          profile: nextProfile,
          cps: nextCps,
          tps: nextTps,
          promes: nextPromes,
          rpps: nextRpps,
        };
      });

      setGradeFilter('Semua');
      if (createdCps[0]) {
        setTpCpId(createdCps[0].id);
      }
      setTpCode(`TP.${createdTps.length + 1}`);
      const totalGeneratedJp = createdTps.reduce((sum, tp) => sum + tp.jpAllocation, 0);
      const coveredGrades = Array.from(
        new Set(createdTps.map((tp) => tp.gradeLevel).filter((g): g is string => Boolean(g))),
      );
      setAiFullSuccess(
        `Berhasil menyusun ${createdCps.length} elemen CP, ${createdTps.length} Tujuan Pembelajaran (${totalGeneratedJp} JP) mencakup ${coveredGrades.join(', ')}, jadwal Prota & Promes otomatis, serta ${createdRpps.length} RPP Pembelajaran Mendalam siap download untuk ${cleanSubject} · ${genPhase}${
          activeOfficialRef
            ? ` merujuk basis data resmi "${activeOfficialRef.subject}"`
            : activeCustomRef
              ? ` merujuk referensi lokal "${activeCustomRef.subject}"`
              : ''
        }.`,
      );
    } catch (err) {
      setAiFullError(
        err instanceof Error ? err.message : 'Gagal menghasilkan CP, TP & ATP dengan AI.',
      );
    } finally {
      setAiFullLoading(false);
    }
  };

  const handleGenerateAiTp = async () => {
    setAiTpLoading(true);
    setAiTpError('');
    try {
      const cp = db.cps.find((c) => c.id === tpCpId) || db.cps[0];
      const res = await requestAiGeneration<{
        code: string;
        materialTopic: string;
        description: string;
        learningScope?: string;
        assessmentIdea?: string;
        jpAllocation: number;
        profilLulusan: string[];
      }>('tp', {
        subject: genSubject.trim() || db.profile.subject,
        phase: genPhase || db.profile.phase,
        gradeLevel: tpGradeLevel.trim() || db.profile.gradeLevel,
        semester: tpSemester,
        cpElement: cp?.element || '-',
        cpDescription: cp?.description || '-',
        topicHint: tpTopic.trim() || undefined,
        customReference: buildCustomReferencePayload(activeCustomRef),
      });
      if (res.code) setTpCode(res.code);
      if (res.materialTopic) setTpTopic(res.materialTopic);
      if (res.description) setTpDesc(res.description);
      if (res.learningScope) setTpScope(res.learningScope);
      if (res.assessmentIdea) setTpAssessment(res.assessmentIdea);
      if (res.jpAllocation) setTpJp(res.jpAllocation);
      if (Array.isArray(res.profilLulusan) && res.profilLulusan.length > 0) {
        const valid = res.profilLulusan.filter((d): d is DimensiProfilLulusan =>
          (DIMENSI_PROFIL_LULUSAN as readonly string[]).includes(d),
        );
        if (valid.length > 0) setTpProfil(valid);
      }
    } catch (err) {
      setAiTpError(err instanceof Error ? err.message : 'Gagal menghasilkan TP dengan AI.');
    } finally {
      setAiTpLoading(false);
    }
  };

  const availableGradeLevels = Array.from(
    new Set(
      db.tps
        .map((t) => (t.gradeLevel || db.profile.gradeLevel || '').trim())
        .filter((g) => g.length > 0),
    ),
  );

  const sortedTps = [...db.tps]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .filter((t) => semesterFilter === 'Semua' || t.semester === semesterFilter)
    .filter((t) => {
      if (gradeFilter === 'Semua') return true;
      return (t.gradeLevel || db.profile.gradeLevel || '').trim() === gradeFilter;
    });

  const atpGradeSummary = availableGradeLevels.map((grade) => {
    const inGrade = db.tps.filter(
      (t) => (t.gradeLevel || db.profile.gradeLevel || '').trim() === grade,
    );
    const ganjil = inGrade.filter((t) => t.semester === 'Ganjil');
    const genap = inGrade.filter((t) => t.semester === 'Genap');
    return {
      grade,
      ganjilCount: ganjil.length,
      ganjilJp: ganjil.reduce((acc, t) => acc + t.jpAllocation, 0),
      genapCount: genap.length,
      genapJp: genap.reduce((acc, t) => acc + t.jpAllocation, 0),
      totalCount: inGrade.length,
      totalJp: inGrade.reduce((acc, t) => acc + t.jpAllocation, 0),
    };
  });
  const totalAllJp = db.tps.reduce((acc, t) => acc + t.jpAllocation, 0);

  const handleAddCp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpElement.trim() || !cpDesc.trim()) return;
    const newCp: CapaianPembelajaran = {
      id: `cp-${Date.now()}`,
      phase: db.profile.phase,
      element: cpElement.trim(),
      description: cpDesc.trim(),
    };
    onUpdate((prev) => ({ ...prev, cps: [...prev.cps, newCp] }));
    setCpElement('');
    setCpDesc('');
    setShowCpForm(false);
    if (!tpCpId) setTpCpId(newCp.id);
  };

  const handleAddTp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tpCode.trim() || !tpDesc.trim()) return;
    const newTp: TujuanPembelajaran = {
      id: `tp-${Date.now()}`,
      cpId: tpCpId || db.cps[0]?.id || '',
      code: tpCode.trim(),
      materialTopic: tpTopic.trim() || tpCode.trim(),
      description: tpDesc.trim(),
      learningScope: tpScope.trim() || undefined,
      assessmentIdea: tpAssessment.trim() || undefined,
      gradeLevel: tpGradeLevel.trim() || db.profile.gradeLevel,
      semester: tpSemester,
      orderIndex: db.tps.length + 1,
      jpAllocation: Math.max(1, Number(tpJp) || 4),
      profilLulusan: tpProfil.length > 0 ? tpProfil : ['Penalaran Kritis'],
    };
    onUpdate((prev) => {
      const nextTps = [...prev.tps, newTp];
      const autoSchedule = buildAutoPromesSchedule(nextTps, prev.profile.gradeLevel);
      const newSchedule =
        autoSchedule.find((item) => item.tpId === newTp.id) || {
          tpId: newTp.id,
          semester: newTp.semester,
          activeWeeks: [],
        };
      const nextPromes = [...prev.promes, newSchedule];
      const parentCp = prev.cps.find((c) => c.id === newTp.cpId);
      const autoRpp = buildRppFromTpAndPromes({
        tp: newTp,
        cp: parentCp,
        promes: newSchedule,
        profile: prev.profile,
      });
      return {
        ...prev,
        tps: nextTps,
        promes: nextPromes,
        rpps: [...prev.rpps, autoRpp],
      };
    });
    setTpCode(`TP.7.${db.tps.length + 2}`);
    setTpTopic('');
    setTpDesc('');
    setTpScope('');
    setTpAssessment('');
  };

  const moveTp = (tpId: string, dir: -1 | 1) => {
    onUpdate((prev) => {
      const ordered = [...prev.tps].sort((a, b) => a.orderIndex - b.orderIndex);
      const idx = ordered.findIndex((t) => t.id === tpId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= ordered.length) return prev;
      const copy = [...ordered];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      const reindexed = copy.map((t, i) => ({ ...t, orderIndex: i + 1 }));
      return { ...prev, tps: reindexed };
    });
  };

  const toggleProfil = (dim: DimensiProfilLulusan) => {
    setTpProfil((prev) => (prev.includes(dim) ? prev.filter((x) => x !== dim) : [...prev, dim]));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Kurikulum Merdeka · {db.profile.subject} · {db.profile.phase}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Capaian Pembelajaran (CP), TP &amp; Alur Tujuan Pembelajaran (ATP)
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowCpForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah Elemen CP
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('Alur Tujuan Pembelajaran (ATP)')}
            className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak ATP
          </button>
        </div>
      </div>

      {/* Panel Isi Otomatis CP, TP & ATP dengan AI (Panduan Kurikulum Revisi Terbaru) */}
      <section className="no-print rounded-lg border border-teal-200 bg-white p-5 space-y-4">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Pengisian Otomatis CP, TP &amp; ATP Sesuai Panduan Mapel Revisi Terbaru
            </h2>
            <p className="text-xs text-slate-500">
              Pilih Fase dan Mata Pelajaran, lalu klik tombol Generate AI untuk menyusun seluruh
              elemen CP dan Alur Tujuan Pembelajaran (ATP) lengkap dengan jenjang kelas, semester,
              serta alokasi JP.
            </p>
          </div>
          <AiGenerateButton
            label="Generate AI CP, TP & ATP"
            loading={aiFullLoading}
            onClick={handleGenerateFullCpTpAtp}
            size="sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fase</label>
            <select
              value={genPhase}
              onChange={(e) => {
                const nextVal = e.target.value;
                setGenPhase(nextVal);
                saveCpDraft({ phase: nextVal, subject: genSubject });
              }}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              {FASE_KURIKULUM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mata Pelajaran
            </label>
            <input
              type="text"
              list="mapel-kurikulum-options"
              value={genSubject}
              onChange={(e) => {
                const nextVal = e.target.value;
                setGenSubject(nextVal);
                saveCpDraft({ phase: genPhase, subject: nextVal });
              }}
              placeholder="Mis. Matematika, IPAS, Bahasa Indonesia"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <datalist id="mapel-kurikulum-options">
              {Array.from(
                new Set([...getFilledTeachingSubjects(db.profile), ...MAPEL_SUGGESTIONS]),
              ).map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mode Pengisian Daftar
            </label>
            <select
              value={genMode}
              onChange={(e) => setGenMode(e.target.value as 'replace' | 'append')}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="replace">Ganti isi CP, TP &amp; ATP saat ini</option>
              <option value="append">Tambahkan ke daftar yang ada</option>
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={syncProfileMeta}
            onChange={(e) => setSyncProfileMeta(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span>
            Terapkan juga Fase dan Mata Pelajaran ini ke Identitas Utama &amp; Kop Dokumen
          </span>
        </label>

        {/* Panel Basis Data Referensi Panduan Mapel Kemendikdasmen */}
        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <BookMarked className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Basis Data Referensi Panduan Mapel Kemendikdasmen
                </p>
                <p className="text-[11px] text-slate-500">
                  {PANDUAN_MAPEL_REGULATION} ·{' '}
                  <a
                    href={PANDUAN_MAPEL_SOURCE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                  >
                    kurikulum.kemendikdasmen.go.id/panduan-mapel
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowDbCatalog((v) => !v);
                  setShowCustomForm(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Database className="h-3.5 w-3.5 text-teal-700" />
                {showDbCatalog
                  ? 'Tutup Katalog Panduan'
                  : `Lihat Database (${PANDUAN_MAPEL_DATABASE.length + customRefs.length} Mapel)`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomSubject(genSubject);
                  setCustomPhase(genPhase);
                  setShowCustomForm((v) => !v);
                  setShowDbCatalog(true);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Referensi Mapel
              </button>
            </div>
          </div>

          {activeOfficialRef ? (
            <div className="rounded-md border border-teal-200 bg-white p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-teal-900">
                  Referensi Terdeteksi: {activeOfficialRef.subject}{' '}
                  <span className="font-normal text-slate-500">
                    ({activeOfficialRef.jenjangLabel} · Target {genPhase}:{' '}
                    {getGradeLevelsForPhase(genPhase).join(', ')})
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-medium text-slate-600">
                    {activeOfficialRef.jpPerYearHint}
                  </span>
                  {activeOfficialRef.documentUrl && (
                    <a
                      href={activeOfficialRef.documentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 hover:bg-teal-100"
                    >
                      <FileText className="h-3 w-3" />
                      Buka Dokumen PDF Resmi
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeOfficialRef.elements.map((el) => (
                  <span
                    key={el.element}
                    title={el.scopeSummary}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    Elemen: {el.element}
                  </span>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                <span className="font-medium text-slate-800">Pedoman ATP: </span>
                {activeOfficialRef.atpProgressionNotes}
              </p>
              {activePhaseDetail && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-800">
                    Data Dokumen Resmi {genPhase} Aktif:{' '}
                    <span className="font-normal text-slate-600">
                      {activePhaseDetail.officialCpByElement.length} Rumusan CP Resmi ·{' '}
                      {activePhaseDetail.essentialTopics.length} Materi Esensial ·{' '}
                      {activePhaseDetail.officialAtpOutline.length} Butir Alur Resmi Berjenjang
                    </span>
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    {activePhaseDetail.pedagogicalNotes}
                  </p>
                </div>
              )}
              {activeCustomRef && (
                <p className="rounded border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900">
                  <span className="font-semibold">Tambahan Lokal Aktif:</span>{' '}
                  {activeCustomRef.elementsSummary} ({activeCustomRef.notes})
                </p>
              )}
            </div>
          ) : activeCustomRef ? (
            <div className="rounded-md border border-teal-200 bg-white p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-teal-900">
                  Referensi Lokal Sekolah: {activeCustomRef.subject} · {activeCustomRef.phase}
                </p>
                <span className="font-mono text-[11px] text-slate-600">
                  {activeCustomRef.jpPerYearHint}
                </span>
              </div>
              <p className="text-xs text-slate-700">
                <span className="font-medium">Elemen &amp; Cakupan: </span>
                {activeCustomRef.elementsSummary}
              </p>
              <p className="text-xs text-slate-600">
                <span className="font-medium">Pedoman ATP: </span>
                {activeCustomRef.notes}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              Mata pelajaran <span className="font-medium text-slate-800">"{genSubject || '-'}"</span>{' '}
              belum terdaftar spesifik di katalog bawaan (akan tetap disusun AI mengikuti kerangka
              BSKAP 046/H/KR/2025 untuk {getGradeLevelsForPhase(genPhase).join(', ')}). Anda dapat
              klik <span className="font-medium text-teal-800">Tambah Referensi Mapel</span> untuk
              menyimpan elemen CP khusus mapel muatan lokal/kejuruan.
            </p>
          )}

          {showDbCatalog && (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              {showCustomForm && (
                <form
                  onSubmit={handleAddCustomRef}
                  className="rounded-md border border-teal-200 bg-white p-3.5 space-y-3"
                >
                  <p className="text-xs font-semibold text-slate-900">
                    Simpan Referensi Panduan Mapel Lokal / Kejuruan ke Database
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Nama Mata Pelajaran
                      </label>
                      <input
                        type="text"
                        required
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        placeholder="Mis. Bahasa Jawa / Dasar Teknik Komputer"
                        className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Fase Berlaku
                      </label>
                      <select
                        value={customPhase}
                        onChange={(e) => setCustomPhase(e.target.value)}
                        className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      >
                        <option value="Semua Fase">Semua Fase</option>
                        {FASE_KURIKULUM_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Alokasi JP/Tahun
                      </label>
                      <input
                        type="text"
                        value={customJpHint}
                        onChange={(e) => setCustomJpHint(e.target.value)}
                        placeholder="Mis. 72 JP/tahun"
                        className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Daftar Elemen CP &amp; Ruang Lingkup Materi
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={customElementsSummary}
                        onChange={(e) => setCustomElementsSummary(e.target.value)}
                        placeholder="Mis. Menyimak, Membaca Aksara Jawa, Berbicara Unggah-Ungguh, Menulis Teks Budaya"
                        className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Catatan Alur / Pembagian Kelas &amp; Semester
                      </label>
                      <textarea
                        rows={2}
                        value={customNotes}
                        onChange={(e) => setCustomNotes(e.target.value)}
                        placeholder="Mis. Kelas VII teks narasi & unggah-ungguh dasar; Kelas VIII teks deskripsi & aksara pasangan"
                        className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCustomForm(false)}
                      className="rounded-md px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-teal-700 px-3 py-1 text-xs font-medium text-white hover:bg-teal-800"
                    >
                      Simpan ke Database
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="text"
                  value={dbSearch}
                  onChange={(e) => setDbSearch(e.target.value)}
                  placeholder="Cari mata pelajaran atau elemen CP di database panduan..."
                  className="w-full sm:max-w-sm rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                />
                <select
                  value={dbPhaseFilter}
                  onChange={(e) => setDbPhaseFilter(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
                >
                  <option value="Semua">Semua Fase</option>
                  {FASE_KURIKULUM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200 bg-white divide-y divide-slate-100">
                {customRefs
                  .filter((ref) => {
                    const q = dbSearch.trim().toLowerCase();
                    const matchText =
                      !q ||
                      ref.subject.toLowerCase().includes(q) ||
                      ref.elementsSummary.toLowerCase().includes(q);
                    const matchPhase =
                      dbPhaseFilter === 'Semua' ||
                      ref.phase === 'Semua Fase' ||
                      ref.phase === dbPhaseFilter;
                    return matchText && matchPhase;
                  })
                  .map((ref) => (
                    <div
                      key={ref.id}
                      className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between bg-amber-50/30"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {ref.subject}{' '}
                          <span className="font-normal text-amber-800">
                            · Referensi Lokal ({ref.phase}) · {ref.jpPerYearHint}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-600 truncate">
                          Elemen: {ref.elementsSummary}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const nextPhase = ref.phase !== 'Semua Fase' ? ref.phase : genPhase;
                            setGenSubject(ref.subject);
                            setGenPhase(nextPhase);
                            saveCpDraft({ phase: nextPhase, subject: ref.subject });
                            setShowDbCatalog(false);
                          }}
                          className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                        >
                          Gunakan
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              customPanduanRefs: (prev.customPanduanRefs || []).filter(
                                (item) => item.id !== ref.id,
                              ),
                            }))
                          }
                          className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Hapus referensi lokal"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                {PANDUAN_MAPEL_DATABASE.filter((entry) => {
                  const q = dbSearch.trim().toLowerCase();
                  const matchText =
                    !q ||
                    entry.subject.toLowerCase().includes(q) ||
                    entry.aliases.some((a) => a.toLowerCase().includes(q)) ||
                    entry.elements.some((el) => el.element.toLowerCase().includes(q));
                  const matchPhase =
                    dbPhaseFilter === 'Semua' || entry.phases.includes(dbPhaseFilter);
                  return matchText && matchPhase;
                }).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {entry.subject}{' '}
                        <span className="font-normal text-slate-500">
                          · {entry.phases.join(', ')} · {entry.jpPerYearHint}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Elemen Resmi: {entry.elements.map((e) => e.element).join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {entry.documentUrl && (
                        <a
                          href={entry.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          title={entry.documentTitle || 'Buka Dokumen PDF Resmi'}
                        >
                          <FileText className="h-3 w-3 text-teal-700" />
                          PDF Resmi
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const nextPhase = entry.phases.includes(genPhase)
                            ? genPhase
                            : entry.phases[0];
                          setGenSubject(entry.subject);
                          setGenPhase(nextPhase);
                          saveCpDraft({ phase: nextPhase, subject: entry.subject });
                          setShowDbCatalog(false);
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:border-teal-300 hover:bg-teal-50"
                      >
                        Gunakan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {aiFullError && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            {aiFullError}
          </p>
        )}
        {aiFullSuccess && (
          <p className="rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
            {aiFullSuccess}
          </p>
        )}
      </section>

      {/* Add CP Form */}
      {showCpForm && (
        <form
          onSubmit={handleAddCp}
          className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 no-print"
        >
          <h2 className="text-sm font-semibold text-slate-900">Tambah Capaian Pembelajaran Baru</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Elemen</label>
              <input
                type="text"
                required
                value={cpElement}
                onChange={(e) => setCpElement(e.target.value)}
                placeholder="Mis. Analisis Data & Peluang"
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Rumusan Capaian Pembelajaran ({db.profile.phase})
              </label>
              <textarea
                rows={2}
                required
                value={cpDesc}
                onChange={(e) => setCpDesc(e.target.value)}
                placeholder="Salin rumusan resmi CP dari regulasi Kemendikdasmen..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCpForm(false)}
              className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              Simpan CP
            </button>
          </div>
        </form>
      )}

      {/* CP List */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Daftar Capaian Pembelajaran ({db.cps.length} Elemen)
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {db.cps.map((cp) => (
            <div key={cp.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-teal-700">
                  {cp.phase} · Elemen {cp.element}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      cps: prev.cps.filter((c) => c.id !== cp.id),
                    }))
                  }
                  className="no-print text-slate-400 hover:text-red-600"
                  title="Hapus CP"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">{cp.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ATP Table + Filter */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Alur Tujuan Pembelajaran (ATP)
            </h2>
            <p className="text-xs text-slate-500">
              Urutan TP berikut disusun berjenjang sesuai panduan mapel revisi terbaru dan otomatis
              menjadi dasar Prota, Promes, RPP, KKTP, serta Kisi-Kisi Soal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            {availableGradeLevels.length > 1 && (
              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                aria-label="Filter jenjang atau kelas"
              >
                <option value="Semua">Semua Jenjang/Kelas</option>
                {availableGradeLevels.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['Semua', 'Ganjil', 'Genap'] as const).map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setSemesterFilter(sem)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    semesterFilter === sem
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sem === 'Semua' ? 'Semua Semester' : `Semester ${sem}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {db.tps.length > 0 && (
          <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-semibold text-slate-800">
              Rekap ATP: {db.tps.length} TP · {totalAllJp} JP Total
            </span>
            {atpGradeSummary.map((row) => (
              <span
                key={row.grade}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-700"
              >
                <span className="font-semibold text-slate-900">{row.grade}:</span> Ganjil (
                {row.ganjilCount} TP · {row.ganjilJp} JP) · Genap ({row.genapCount} TP ·{' '}
                {row.genapJp} JP) ={' '}
                <span className="font-mono font-semibold text-teal-700">{row.totalJp} JP</span>
              </span>
            ))}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-16">Alur</th>
                <th className="px-4 py-3 w-24">Kode TP</th>
                <th className="px-4 py-3">Materi, Rumusan TP &amp; Rencana Pembelajaran</th>
                <th className="px-4 py-3 w-44">Dimensi Profil Lulusan</th>
                <th className="px-4 py-3 w-28">Jenjang / Kelas</th>
                <th className="px-4 py-3 w-24">Semester</th>
                <th className="px-4 py-3 w-20 text-right">JP</th>
                <th className="px-4 py-3 w-28 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTps.map((tp) => {
                const cp = db.cps.find((c) => c.id === tp.cpId);
                return (
                  <tr key={tp.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      #{tp.orderIndex}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700 whitespace-nowrap">
                      {tp.code}
                    </td>
                    <td className="px-4 py-3 space-y-1.5">
                      <p className="font-medium text-slate-900">
                        {tp.materialTopic}{' '}
                        <span className="font-normal text-xs text-slate-500">
                          · Elemen {cp?.element || '-'}
                        </span>
                      </p>
                      <p className="text-slate-600 leading-relaxed">{tp.description}</p>
                      {(tp.learningScope || tp.assessmentIdea) && (
                        <div className="space-y-0.5 border-l-2 border-teal-200 pl-2.5 text-xs text-slate-500">
                          {tp.learningScope && (
                            <p>
                              <span className="font-medium text-slate-700">Lingkup Materi:</span>{' '}
                              {tp.learningScope}
                            </p>
                          )}
                          {tp.assessmentIdea && (
                            <p>
                              <span className="font-medium text-slate-700">
                                Asesmen &amp; Pendekatan:
                              </span>{' '}
                              {tp.assessmentIdea}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {tp.profilLulusan.join(' · ')}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {tp.gradeLevel || db.profile.gradeLevel}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {tp.semester}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm font-medium text-slate-900 text-right tabular-nums">
                      {tp.jpAllocation}
                    </td>
                    <td className="px-4 py-3 text-right no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveTp(tp.id, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Naikkan urutan"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTp(tp.id, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Turunkan urutan"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              tps: prev.tps.filter((x) => x.id !== tp.id),
                            }))
                          }
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Hapus TP"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sortedTps.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                    Belum ada Tujuan Pembelajaran untuk filter ini. Tambahkan TP baru di bawah.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form Tambah TP */}
      <form
        onSubmit={handleAddTp}
        className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Tambah Tujuan Pembelajaran (TP) ke ATP
          </h3>
          <AiGenerateButton
            label="Generate AI TP"
            loading={aiTpLoading}
            onClick={handleGenerateAiTp}
          />
        </div>
        {aiTpError && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {aiTpError}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Elemen CP Induk</label>
            <select
              value={tpCpId}
              onChange={(e) => setTpCpId(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              {db.cps.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.element} ({cp.phase})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Kode TP</label>
            <input
              type="text"
              required
              value={tpCode}
              onChange={(e) => setTpCode(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Jenjang / Kelas</label>
            <input
              type="text"
              list="manual-tp-grade-options"
              value={tpGradeLevel}
              onChange={(e) => setTpGradeLevel(e.target.value)}
              placeholder="Mis. Kelas VII"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <datalist id="manual-tp-grade-options">
              {getFilledTeachingGradeLevels(db.profile).map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Semester</label>
            <select
              value={tpSemester}
              onChange={(e) => setTpSemester(e.target.value as Semester)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Alokasi JP</label>
            <input
              type="number"
              min={1}
              max={60}
              value={tpJp}
              onChange={(e) => setTpJp(Number(e.target.value))}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Materi / Topik</label>
            <input
              type="text"
              required
              value={tpTopic}
              onChange={(e) => setTpTopic(e.target.value)}
              placeholder="Mis. Penyajian Data & Diagram"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Rumusan Tujuan Pembelajaran
            </label>
            <input
              type="text"
              required
              value={tpDesc}
              onChange={(e) => setTpDesc(e.target.value)}
              placeholder="Kompetensi + Lingkup Materi..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Lingkup Materi / Subtopik (Opsional)
            </label>
            <input
              type="text"
              value={tpScope}
              onChange={(e) => setTpScope(e.target.value)}
              placeholder="Mis. Tabel frekuensi, diagram batang, lingkaran, garis"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Rencana Asesmen &amp; Pendekatan (Opsional)
            </label>
            <input
              type="text"
              value={tpAssessment}
              onChange={(e) => setTpAssessment(e.target.value)}
              placeholder="Mis. Asesmen formatif proyek survei kelas (Pembelajaran Bermakna)"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-600 mb-2">
            8 Dimensi Profil Lulusan (Pembelajaran Mendalam)
          </p>
          <div className="flex flex-wrap gap-2">
            {DIMENSI_PROFIL_LULUSAN.map((dim) => {
              const active = tpProfil.includes(dim);
              return (
                <button
                  key={dim}
                  type="button"
                  onClick={() => toggleProfil(dim)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {dim}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Tambahkan ke ATP
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 1B. PROTA & PROMES VIEW
 * ============================================================================ */
function ProtaPromesView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [activeSemester, setActiveSemester] = useState<Semester>(db.profile.semester);
  const [gradeFilter, setGradeFilter] = useState<string>('Semua');
  const [syncNotice, setSyncNotice] = useState('');
  const months = MONTHS_BY_SEMESTER[activeSemester];
  const weeks = [1, 2, 3, 4];

  const availableGradeLevels = Array.from(
    new Set(
      db.tps
        .map((t) => (t.gradeLevel || db.profile.gradeLevel || '').trim())
        .filter((g) => g.length > 0),
    ),
  );

  const orderedTps = [...db.tps]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .filter((t) => {
      if (gradeFilter === 'Semua') return true;
      return (t.gradeLevel || db.profile.gradeLevel || '').trim() === gradeFilter;
    });

  const ganjilJp = orderedTps
    .filter((t) => t.semester === 'Ganjil')
    .reduce((sum, t) => sum + t.jpAllocation, 0);
  const genapJp = orderedTps
    .filter((t) => t.semester === 'Genap')
    .reduce((sum, t) => sum + t.jpAllocation, 0);

  const semesterTps = orderedTps.filter((t) => t.semester === activeSemester);
  const scheduledTpCount = semesterTps.filter((tp) => {
    const s = db.promes.find((p) => p.tpId === tp.id);
    return s && s.activeWeeks.length > 0;
  }).length;

  const handleAutoSyncPromesAndRpp = () => {
    onUpdate((prev) => {
      const nextPromes = buildAutoPromesSchedule(prev.tps, prev.profile.gradeLevel);
      const nextRpps = buildAutoRppsFromAtpAndPromes({
        tps: prev.tps,
        cps: prev.cps,
        promes: nextPromes,
        profile: prev.profile,
      });
      return {
        ...prev,
        promes: nextPromes,
        rpps: nextRpps,
      };
    });
    setSyncNotice(
      'Jadwal pekan efektif Promes dan draf RPP Mendalam berhasil disinkronkan ulang mengikuti urutan ATP & alokasi JP.',
    );
  };

  const toggleWeek = (tpId: string, weekKey: string) => {
    onUpdate((prev) => {
      const existing = prev.promes.find((p) => p.tpId === tpId);
      if (!existing) {
        return {
          ...prev,
          promes: [...prev.promes, { tpId, semester: activeSemester, activeWeeks: [weekKey] }],
        };
      }
      const has = existing.activeWeeks.includes(weekKey);
      const nextWeeks = has
        ? existing.activeWeeks.filter((w) => w !== weekKey)
        : [...existing.activeWeeks, weekKey];
      return {
        ...prev,
        promes: prev.promes.map((p) => (p.tpId === tpId ? { ...p, activeWeeks: nextWeeks } : p)),
      };
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {db.profile.schoolName} · {db.profile.subject} · {db.profile.phase}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Program Tahunan (Prota) &amp; Program Semester (Promes)
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
          {availableGradeLevels.length > 1 && (
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              aria-label="Filter jenjang atau kelas Prota dan Promes"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="Semua">Semua Jenjang/Kelas</option>
              {availableGradeLevels.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleAutoSyncPromesAndRpp}
            disabled={db.tps.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sinkronkan Pekan Otomatis
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('Program Tahunan & Program Semester')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Prota &amp; Promes
          </button>
        </div>
      </div>

      {syncNotice && (
        <p className="no-print rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
          {syncNotice}
        </p>
      )}

      {/* Prota Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Program Tahunan (Prota) Tahun Ajaran {db.profile.academicYear}
            </h2>
            <p className="text-xs text-slate-500">
              Terisi dan disinkronkan otomatis dari Alur Tujuan Pembelajaran (ATP)
              {gradeFilter !== 'Semua' ? ` · ${gradeFilter}` : ''}.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-700 font-mono tabular-nums">
            <span>Ganjil: {ganjilJp} JP</span>
            <span aria-hidden="true">·</span>
            <span>Genap: {genapJp} JP</span>
            <span aria-hidden="true">·</span>
            <span className="text-teal-700">Total: {ganjilJp + genapJp} JP</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-28">Jenjang / Kelas</th>
                <th className="px-4 py-3 w-20">Semester</th>
                <th className="px-4 py-3 w-24">Kode TP</th>
                <th className="px-4 py-3">Materi Pokok &amp; Tujuan Pembelajaran</th>
                <th className="px-4 py-3 w-28 text-right">Alokasi JP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orderedTps.map((tp) => (
                <tr key={tp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                    {tp.gradeLevel || db.profile.gradeLevel}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700">{tp.semester}</td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700 whitespace-nowrap">
                    {tp.code}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{tp.materialTopic}</p>
                    <p className="text-xs text-slate-600">{tp.description}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                    {tp.jpAllocation} JP
                  </td>
                </tr>
              ))}
              {orderedTps.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    Belum ada Tujuan Pembelajaran. Silakan generate atau tambah TP pada menu CP, TP
                    &amp; Alur (ATP).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Promes Matrix */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Program Semester (Promes) — Distribusi Pekan Efektif
            </h2>
            <p className="text-xs text-slate-500">
              {scheduledTpCount} dari {semesterTps.length} TP pada Semester {activeSemester} sudah
              terjadwal otomatis. Klik sel pekan (1–4) untuk menyesuaikan secara manual.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 no-print shrink-0">
            {(['Ganjil', 'Genap'] as const).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setActiveSemester(sem)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeSemester === sem
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semester {sem}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr className="border-b border-slate-200">
                <th rowSpan={2} className="border-r border-slate-200 px-3 py-2 text-left min-w-[220px]">
                  TP / Materi Pokok
                </th>
                <th rowSpan={2} className="border-r border-slate-200 px-3 py-2 text-right w-14">
                  JP
                </th>
                {months.map((m) => (
                  <th
                    key={m}
                    colSpan={4}
                    className="border-r border-slate-200 px-2 py-1.5 text-center font-semibold"
                  >
                    {m}
                  </th>
                ))}
              </tr>
              <tr className="border-b border-slate-200">
                {months.flatMap((m) =>
                  weeks.map((w) => (
                    <th
                      key={`${m}-${w}`}
                      className="border-r border-slate-200 px-1 py-1 text-center font-mono text-[11px] font-normal text-slate-500 w-7"
                    >
                      {w}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {semesterTps.map((tp) => {
                const schedule = db.promes.find((p) => p.tpId === tp.id);
                const activeWeeks = schedule?.activeWeeks || [];
                return (
                  <tr key={tp.id} className="hover:bg-slate-50/70">
                    <td className="border-r border-slate-200 px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-semibold text-teal-700">{tp.code}</span>
                        <span className="text-[11px] text-slate-500">
                          · {tp.gradeLevel || db.profile.gradeLevel}
                        </span>
                      </div>
                      <p className="font-medium text-slate-900">{tp.materialTopic}</p>
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {tp.jpAllocation}
                    </td>
                    {months.flatMap((m) =>
                      weeks.map((w) => {
                        const key = `${m}-${w}`;
                        const checked = activeWeeks.includes(key);
                        return (
                          <td
                            key={key}
                            className="border-r border-slate-100 p-0.5 text-center align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => toggleWeek(tp.id, key)}
                              aria-label={`${tp.code} ${m} pekan ${w}`}
                              className={`h-6 w-6 rounded text-[11px] font-semibold transition-colors ${
                                checked
                                  ? 'bg-teal-700 text-white'
                                  : 'bg-transparent text-slate-300 hover:bg-slate-100 hover:text-slate-500'
                              }`}
                            >
                              {checked ? '✓' : '·'}
                            </button>
                          </td>
                        );
                      }),
                    )}
                  </tr>
                );
              })}
              {semesterTps.length === 0 && (
                <tr>
                  <td colSpan={2 + months.length * 4} className="px-4 py-8 text-center text-slate-500">
                    Belum ada TP pada Semester {activeSemester}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * 1C. RPP PEMBELAJARAN MENDALAM VIEW
 * ============================================================================ */
const PRINSIP_MENDALAM: PrinsipPembelajaranMendalam[] = [
  'Berkesadaran',
  'Bermakna',
  'Menggembirakan',
];

function sanitizeDimensiList(items: unknown, fallback: DimensiProfilLulusan[]): DimensiProfilLulusan[] {
  if (!Array.isArray(items)) return fallback;
  const valid = items.filter((d): d is DimensiProfilLulusan =>
    (DIMENSI_PROFIL_LULUSAN as readonly string[]).includes(String(d)),
  );
  return valid.length > 0 ? valid : fallback;
}

function sanitizePrinsipList(
  items: unknown,
  fallback: PrinsipPembelajaranMendalam[],
): PrinsipPembelajaranMendalam[] {
  if (!Array.isArray(items)) return fallback;
  const valid = items.filter((p): p is PrinsipPembelajaranMendalam =>
    (PRINSIP_MENDALAM as readonly string[]).includes(String(p)),
  );
  return valid.length > 0 ? valid : fallback;
}

function RppMendalamView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(db.rpps[0]?.id || '');
  const [gradeFilter, setGradeFilter] = useState<string>('Semua');
  const [semesterFilter, setSemesterFilter] = useState<'Semua' | Semester>('Semua');
  const [isCreating, setIsCreating] = useState(db.rpps.length === 0);
  const [editingRppId, setEditingRppId] = useState<string | null>(null);
  const [downloadNotice, setDownloadNotice] = useState('');

  const availableGradeLevels = Array.from(
    new Set(
      db.tps
        .map((t) => (t.gradeLevel || db.profile.gradeLevel || '').trim())
        .filter((g) => g.length > 0),
    ),
  );

  const filteredRpps = db.rpps.filter((r) => {
    const tp = db.tps.find((t) => t.id === r.tpId);
    const tpGrade = (tp?.gradeLevel || db.profile.gradeLevel || '').trim();
    const tpSem = tp?.semester || db.profile.semester;
    if (gradeFilter !== 'Semua' && tpGrade !== gradeFilter) return false;
    if (semesterFilter !== 'Semua' && tpSem !== semesterFilter) return false;
    return true;
  });

  const selectedRpp =
    filteredRpps.find((r) => r.id === selectedId) ||
    filteredRpps[0] ||
    db.rpps.find((r) => r.id === selectedId) ||
    db.rpps[0];
  const defaultTp = db.tps[0];
  const defaultPromes = defaultTp ? db.promes.find((p) => p.tpId === defaultTp.id) : undefined;

  // 4 Input Awal Guru
  const [newTitle, setNewTitle] = useState('');
  const [newTpId, setNewTpId] = useState(defaultTp?.id || '');
  const [newMeetings, setNewMeetings] = useState(
    Math.max(1, defaultPromes?.activeWeeks.length || Math.ceil((defaultTp?.jpAllocation || 4) / 2)),
  );
  const [newJp, setNewJp] = useState(defaultTp?.jpAllocation || 4);

  // 1. Identifikasi
  const [newPesertaDidik, setNewPesertaDidik] = useState('');
  const [newMateriPelajaran, setNewMateriPelajaran] = useState('');
  const [newDimensiProfil, setNewDimensiProfil] = useState<DimensiProfilLulusan[]>(
    defaultTp?.profilLulusan?.length ? defaultTp.profilLulusan : ['Penalaran Kritis', 'Kolaborasi'],
  );

  // 2. Desain Pembelajaran
  const defaultCp = defaultTp ? db.cps.find((c) => c.id === defaultTp.cpId) : undefined;
  const [newCapaianPembelajaran, setNewCapaianPembelajaran] = useState(
    defaultCp ? `${defaultCp.element}: ${defaultCp.description}` : '',
  );
  const [newLintas, setNewLintas] = useState('');
  const [newTujuanPembelajaran, setNewTujuanPembelajaran] = useState(
    defaultTp ? `${defaultTp.code} — ${defaultTp.description}` : '',
  );
  const [newTopikPembelajaran, setNewTopikPembelajaran] = useState('');
  const [newPedagogik, setNewPedagogik] = useState('');
  const [newKemitraan, setNewKemitraan] = useState('');
  const [newLingkungan, setNewLingkungan] = useState('');
  const [newDigital, setNewDigital] = useState('');

  // 3. Pengalaman Belajar (Awal · Inti [Memahami, Mengaplikasi, Merefleksi] · Penutup)
  const [newAwalPrinsip, setNewAwalPrinsip] = useState<PrinsipPembelajaranMendalam[]>([
    'Berkesadaran',
    'Bermakna',
    'Menggembirakan',
  ]);
  const [newAwalDurasi, setNewAwalDurasi] = useState('15 menit');
  const [newAwal, setNewAwal] = useState('');
  const [newMemahamiPrinsip, setNewMemahamiPrinsip] = useState<PrinsipPembelajaranMendalam[]>([
    'Berkesadaran',
    'Bermakna',
  ]);
  const [newMemahamiDurasi, setNewMemahamiDurasi] = useState('30 menit');
  const [newMemahami, setNewMemahami] = useState('');
  const [newMengaplikasiPrinsip, setNewMengaplikasiPrinsip] = useState<
    PrinsipPembelajaranMendalam[]
  >(['Bermakna', 'Menggembirakan']);
  const [newMengaplikasiDurasi, setNewMengaplikasiDurasi] = useState('45 menit');
  const [newMengaplikasi, setNewMengaplikasi] = useState('');
  const [newMerefleksiPrinsip, setNewMerefleksiPrinsip] = useState<PrinsipPembelajaranMendalam[]>([
    'Berkesadaran',
    'Bermakna',
  ]);
  const [newMerefleksiDurasi, setNewMerefleksiDurasi] = useState('30 menit');
  const [newMerefleksi, setNewMerefleksi] = useState('');
  const [newPenutupPrinsip, setNewPenutupPrinsip] = useState<PrinsipPembelajaranMendalam[]>([
    'Berkesadaran',
    'Bermakna',
  ]);
  const [newPenutupDurasi, setNewPenutupDurasi] = useState('15 menit');
  const [newPenutup, setNewPenutup] = useState('');

  // 4. Asesmen Pembelajaran & Rubrik Penilaian
  const [newAsesmenAwal, setNewAsesmenAwal] = useState('');
  const [newAsesmenProses, setNewAsesmenProses] = useState('');
  const [newAsesmenAkhir, setNewAsesmenAkhir] = useState('');
  const [newRubrikPenilaian, setNewRubrikPenilaian] = useState<RppRubrikRow[]>(() =>
    buildDefaultRppRubrikRows(defaultTp?.materialTopic || 'Pembelajaran Mendalam'),
  );

  const [aiRppLoading, setAiRppLoading] = useState(false);
  const [aiRppError, setAiRppError] = useState('');
  const [aiRppSuccess, setAiRppSuccess] = useState('');

  const resetFormFields = (tpFallback = db.tps[0]) => {
    const cpFallback = tpFallback ? db.cps.find((c) => c.id === tpFallback.cpId) : undefined;
    const promesFallback = tpFallback ? db.promes.find((p) => p.tpId === tpFallback.id) : undefined;
    const baseMinutes = Math.max(80, (tpFallback?.jpAllocation || 4) * 40);
    setEditingRppId(null);
    setNewTitle('');
    setNewTpId(tpFallback?.id || '');
    setNewMeetings(
      Math.max(1, promesFallback?.activeWeeks.length || Math.ceil((tpFallback?.jpAllocation || 4) / 2)),
    );
    setNewJp(tpFallback?.jpAllocation || 4);
    setNewPesertaDidik('');
    setNewMateriPelajaran('');
    setNewDimensiProfil(
      tpFallback?.profilLulusan?.length
        ? tpFallback.profilLulusan
        : ['Penalaran Kritis', 'Kolaborasi'],
    );
    setNewCapaianPembelajaran(cpFallback ? `${cpFallback.element}: ${cpFallback.description}` : '');
    setNewLintas('');
    setNewTujuanPembelajaran(tpFallback ? `${tpFallback.code} — ${tpFallback.description}` : '');
    setNewTopikPembelajaran('');
    setNewPedagogik('');
    setNewKemitraan('');
    setNewLingkungan('');
    setNewDigital('');
    setNewAwalPrinsip(['Berkesadaran', 'Bermakna', 'Menggembirakan']);
    setNewAwalDurasi('15 menit');
    setNewAwal('');
    setNewMemahamiPrinsip(['Berkesadaran', 'Bermakna']);
    setNewMemahamiDurasi(`${Math.round(baseMinutes * 0.25)} menit`);
    setNewMemahami('');
    setNewMengaplikasiPrinsip(['Bermakna', 'Menggembirakan']);
    setNewMengaplikasiDurasi(`${Math.round(baseMinutes * 0.4)} menit`);
    setNewMengaplikasi('');
    setNewMerefleksiPrinsip(['Berkesadaran', 'Bermakna']);
    setNewMerefleksiDurasi(`${Math.max(20, Math.round(baseMinutes * 0.2))} menit`);
    setNewMerefleksi('');
    setNewPenutupPrinsip(['Berkesadaran', 'Bermakna']);
    setNewPenutupDurasi('15 menit');
    setNewPenutup('');
    setNewAsesmenAwal('');
    setNewAsesmenProses('');
    setNewAsesmenAkhir('');
    setNewRubrikPenilaian(
      buildDefaultRppRubrikRows(tpFallback?.materialTopic || 'Pembelajaran Mendalam'),
    );
    setAiRppError('');
    setAiRppSuccess('');
  };

  const openEditForm = (rpp: RppPembelajaranMendalam) => {
    const linkedTp = db.tps.find((t) => t.id === rpp.tpId) || db.tps[0];
    const linkedCp = linkedTp ? db.cps.find((c) => c.id === linkedTp.cpId) : undefined;
    setEditingRppId(rpp.id);
    setNewTitle(rpp.title);
    setNewTpId(rpp.tpId || db.tps[0]?.id || '');
    setNewMeetings(rpp.meetingCount);
    setNewJp(rpp.jpTotal);
    setNewPesertaDidik(rpp.identifikasi.pesertaDidik);
    setNewMateriPelajaran(rpp.identifikasi.materiPelajaran);
    setNewDimensiProfil(
      rpp.identifikasi.dimensiProfil.length > 0
        ? rpp.identifikasi.dimensiProfil
        : ['Penalaran Kritis'],
    );
    setNewCapaianPembelajaran(
      rpp.desain.capaianPembelajaran ||
        (linkedCp ? `${linkedCp.element}: ${linkedCp.description}` : ''),
    );
    setNewLintas(rpp.desain.lintasDisiplin);
    setNewTujuanPembelajaran(
      rpp.desain.tujuanPembelajaran ||
        (linkedTp ? `${linkedTp.code} — ${linkedTp.description}` : ''),
    );
    setNewTopikPembelajaran(rpp.desain.topikPembelajaran);
    setNewPedagogik(rpp.desain.praktikPedagogis);
    setNewKemitraan(rpp.desain.kemitraan);
    setNewLingkungan(rpp.desain.lingkunganPembelajaran);
    setNewDigital(rpp.desain.pemanfaatanDigital);
    setNewAwalPrinsip(
      rpp.pengalamanBelajar.awalPrinsip?.length
        ? rpp.pengalamanBelajar.awalPrinsip
        : ['Berkesadaran', 'Bermakna'],
    );
    setNewAwalDurasi(rpp.pengalamanBelajar.awalDurasi || '15 menit');
    setNewAwal(rpp.pengalamanBelajar.awal || '');
    setNewMemahamiPrinsip(rpp.pengalamanBelajar.memahami.prinsip);
    setNewMemahamiDurasi(rpp.pengalamanBelajar.memahamiDurasi || '45 menit');
    setNewMemahami(rpp.pengalamanBelajar.memahami.aktivitas);
    setNewMengaplikasiPrinsip(rpp.pengalamanBelajar.mengaplikasi.prinsip);
    setNewMengaplikasiDurasi(rpp.pengalamanBelajar.mengaplikasiDurasi || '60 menit');
    setNewMengaplikasi(rpp.pengalamanBelajar.mengaplikasi.aktivitas);
    setNewMerefleksiPrinsip(rpp.pengalamanBelajar.merefleksi.prinsip);
    setNewMerefleksiDurasi(rpp.pengalamanBelajar.merefleksiDurasi || '30 menit');
    setNewMerefleksi(rpp.pengalamanBelajar.merefleksi.aktivitas);
    setNewPenutupPrinsip(
      rpp.pengalamanBelajar.penutupPrinsip?.length
        ? rpp.pengalamanBelajar.penutupPrinsip
        : ['Berkesadaran', 'Bermakna'],
    );
    setNewPenutupDurasi(rpp.pengalamanBelajar.penutupDurasi || '15 menit');
    setNewPenutup(rpp.pengalamanBelajar.penutup || '');
    setNewAsesmenAwal(rpp.asesmen.awal);
    setNewAsesmenProses(rpp.asesmen.proses);
    setNewAsesmenAkhir(rpp.asesmen.akhir);
    setNewRubrikPenilaian(
      rpp.rubrikPenilaian && rpp.rubrikPenilaian.length > 0
        ? rpp.rubrikPenilaian
        : buildDefaultRppRubrikRows(rpp.desain.topikPembelajaran || rpp.title),
    );
    setAiRppError('');
    setAiRppSuccess('');
    setIsCreating(true);
  };

  const toggleDimensi = (dim: DimensiProfilLulusan) => {
    setNewDimensiProfil((prev) =>
      prev.includes(dim) ? prev.filter((x) => x !== dim) : [...prev, dim],
    );
  };

  const togglePrinsip = (
    stage: 'awal' | 'memahami' | 'mengaplikasi' | 'merefleksi' | 'penutup',
    prinsip: PrinsipPembelajaranMendalam,
  ) => {
    const updater = (prev: PrinsipPembelajaranMendalam[]) =>
      prev.includes(prinsip) ? prev.filter((x) => x !== prinsip) : [...prev, prinsip];
    if (stage === 'awal') setNewAwalPrinsip(updater);
    else if (stage === 'memahami') setNewMemahamiPrinsip(updater);
    else if (stage === 'mengaplikasi') setNewMengaplikasiPrinsip(updater);
    else if (stage === 'merefleksi') setNewMerefleksiPrinsip(updater);
    else setNewPenutupPrinsip(updater);
  };

  const handleUpdateRubrikRow = (
    rowId: string,
    field: 'indikator' | 'baruMemulai' | 'berkembang' | 'cakap' | 'mahir',
    value: string,
  ) => {
    setNewRubrikPenilaian((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
    );
  };

  const handleAddRubrikRow = () => {
    setNewRubrikPenilaian((prev) => [
      ...prev,
      {
        id: `rub-${Date.now()}`,
        indikator: '',
        baruMemulai: '',
        berkembang: '',
        cakap: '',
        mahir: '',
      },
    ]);
  };

  const handleRemoveRubrikRow = (rowId: string) => {
    setNewRubrikPenilaian((prev) => prev.filter((row) => row.id !== rowId));
  };

  const activeFormTp = db.tps.find((t) => t.id === newTpId) || db.tps[0];
  const activeFormCp = activeFormTp ? db.cps.find((c) => c.id === activeFormTp.cpId) : undefined;

  const handleGenerateAiRpp = async () => {
    setAiRppLoading(true);
    setAiRppError('');
    setAiRppSuccess('');
    try {
      const tp = activeFormTp;
      const cp = activeFormCp;
      const cleanTitle = newTitle.trim();
      const meetings = Math.max(1, Number(newMeetings) || 1);
      const totalJp = Math.max(1, Number(newJp) || 2);

      const res = await requestAiGeneration<{
        title?: string;
        pesertaDidik?: string;
        materiPelajaran?: string;
        dimensiProfil?: string[];
        capaianPembelajaran?: string;
        lintasDisiplin?: string;
        tujuanPembelajaran?: string;
        topikPembelajaran?: string;
        pedagogik?: string;
        kemitraan?: string;
        lingkunganPembelajaran?: string;
        digital?: string;
        awalPrinsip?: string[];
        awalDurasi?: string;
        awal?: string;
        memahamiPrinsip?: string[];
        memahamiDurasi?: string;
        memahami?: string;
        mengaplikasiPrinsip?: string[];
        mengaplikasiDurasi?: string;
        mengaplikasi?: string;
        merefleksiPrinsip?: string[];
        merefleksiDurasi?: string;
        merefleksi?: string;
        penutupPrinsip?: string[];
        penutupDurasi?: string;
        penutup?: string;
        asesmenAwal?: string;
        asesmenProses?: string;
        asesmenAkhir?: string;
        rubrikPenilaian?: Array<{
          indikator?: string;
          baruMemulai?: string;
          berkembang?: string;
          cakap?: string;
          mahir?: string;
        }>;
      }>('rpp', {
        schoolName: db.profile.schoolName,
        subject: db.profile.subject,
        phase: db.profile.phase,
        gradeLevel: tp?.gradeLevel || db.profile.gradeLevel,
        className: db.profile.className,
        semester: tp?.semester || db.profile.semester,
        cpElement: cp?.element || '-',
        cpDescription: cp?.description || '-',
        tpCode: tp?.code || '-',
        materialTopic: tp?.materialTopic || '-',
        tpDescription: tp?.description || '-',
        tpProfilLulusan: tp?.profilLulusan || [],
        title: cleanTitle || undefined,
        meetingCount: meetings,
        jpTotal: totalJp,
      });

      const resolvedTitle = cleanTitle || (res.title || '').trim();
      if (!cleanTitle && res.title) setNewTitle(res.title.trim());

      // 1. Identifikasi
      if (res.pesertaDidik) setNewPesertaDidik(res.pesertaDidik.trim());
      if (res.materiPelajaran) setNewMateriPelajaran(res.materiPelajaran.trim());
      setNewDimensiProfil(
        sanitizeDimensiList(
          res.dimensiProfil,
          tp?.profilLulusan?.length ? tp.profilLulusan : ['Penalaran Kritis', 'Kolaborasi'],
        ),
      );

      // 2. Desain Pembelajaran
      setNewCapaianPembelajaran(
        (res.capaianPembelajaran || '').trim() ||
          (cp ? `${cp.element}: ${cp.description}` : ''),
      );
      if (res.lintasDisiplin) setNewLintas(res.lintasDisiplin.trim());
      setNewTujuanPembelajaran(
        (res.tujuanPembelajaran || '').trim() ||
          (tp ? `${tp.code} — ${tp.description}` : ''),
      );
      setNewTopikPembelajaran((res.topikPembelajaran || '').trim() || resolvedTitle);
      if (res.pedagogik) setNewPedagogik(res.pedagogik.trim());
      if (res.kemitraan) setNewKemitraan(res.kemitraan.trim());
      if (res.lingkunganPembelajaran) setNewLingkungan(res.lingkunganPembelajaran.trim());
      if (res.digital) setNewDigital(res.digital.trim());

      // 3. Pengalaman Belajar
      setNewAwalPrinsip(
        sanitizePrinsipList(res.awalPrinsip, ['Berkesadaran', 'Bermakna', 'Menggembirakan']),
      );
      if (res.awalDurasi) setNewAwalDurasi(res.awalDurasi.trim());
      if (res.awal) setNewAwal(res.awal.trim());
      setNewMemahamiPrinsip(sanitizePrinsipList(res.memahamiPrinsip, ['Berkesadaran', 'Bermakna']));
      if (res.memahamiDurasi) setNewMemahamiDurasi(res.memahamiDurasi.trim());
      if (res.memahami) setNewMemahami(res.memahami.trim());
      setNewMengaplikasiPrinsip(
        sanitizePrinsipList(res.mengaplikasiPrinsip, ['Bermakna', 'Menggembirakan']),
      );
      if (res.mengaplikasiDurasi) setNewMengaplikasiDurasi(res.mengaplikasiDurasi.trim());
      if (res.mengaplikasi) setNewMengaplikasi(res.mengaplikasi.trim());
      setNewMerefleksiPrinsip(
        sanitizePrinsipList(res.merefleksiPrinsip, ['Berkesadaran', 'Bermakna']),
      );
      if (res.merefleksiDurasi) setNewMerefleksiDurasi(res.merefleksiDurasi.trim());
      if (res.merefleksi) setNewMerefleksi(res.merefleksi.trim());
      setNewPenutupPrinsip(sanitizePrinsipList(res.penutupPrinsip, ['Berkesadaran', 'Bermakna']));
      if (res.penutupDurasi) setNewPenutupDurasi(res.penutupDurasi.trim());
      if (res.penutup) setNewPenutup(res.penutup.trim());

      // 4. Asesmen Pembelajaran & Rubrik Penilaian
      if (res.asesmenAwal) setNewAsesmenAwal(res.asesmenAwal.trim());
      if (res.asesmenProses) setNewAsesmenProses(res.asesmenProses.trim());
      if (res.asesmenAkhir) setNewAsesmenAkhir(res.asesmenAkhir.trim());

      if (Array.isArray(res.rubrikPenilaian) && res.rubrikPenilaian.length > 0) {
        const mappedRubrik: RppRubrikRow[] = res.rubrikPenilaian
          .filter((item) => item && (item.indikator || item.cakap))
          .map((item, idx) => ({
            id: `rub-${Date.now()}-${idx}`,
            indikator: (item.indikator || `Indikator ${idx + 1}`).trim(),
            baruMemulai: (item.baruMemulai || '-').trim(),
            berkembang: (item.berkembang || '-').trim(),
            cakap: (item.cakap || '-').trim(),
            mahir: (item.mahir || '-').trim(),
          }));
        if (mappedRubrik.length > 0) {
          setNewRubrikPenilaian(mappedRubrik);
        }
      }

      setAiRppSuccess(
        `Seluruh komponen format RPP Pembelajaran Mendalam (Identitas, Identifikasi, Desain Pembelajaran, Pengalaman Belajar + Durasi, Asesmen Pembelajaran, dan Rubrik Penilaian) otomatis terisi menyesuaikan ${resolvedTitle ? `"${resolvedTitle}"` : 'judul/topik'}, ${tp?.code || 'TP'}, ${meetings} pertemuan, dan ${totalJp} JP.`,
      );
    } catch (err) {
      setAiRppError(err instanceof Error ? err.message : 'Gagal menghasilkan draf RPP AI.');
    } finally {
      setAiRppLoading(false);
    }
  };

  const handleSaveRpp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const tp = activeFormTp;
    const cp = activeFormCp;
    const cleanRubrik = newRubrikPenilaian
      .filter((row) => row.indikator.trim().length > 0)
      .map((row) => ({
        ...row,
        indikator: row.indikator.trim(),
        baruMemulai: row.baruMemulai.trim() || 'Menunjukkan pemahaman dasar dengan bimbingan.',
        berkembang: row.berkembang.trim() || 'Mulai menerapkan konsep dengan arahan.',
        cakap: row.cakap.trim() || 'Mampu menerapkan konsep secara mandiri dan tepat.',
        mahir: row.mahir.trim() || 'Menguasai konsep secara mendalam dan menginspirasi rekan.',
      }));

    const saved: RppPembelajaranMendalam = {
      id: editingRppId || `rpp-${Date.now()}`,
      tpId: tp?.id || '',
      title: newTitle.trim(),
      meetingCount: Math.max(1, Number(newMeetings) || 1),
      jpTotal: Math.max(1, Number(newJp) || 2),
      dateCreated:
        (editingRppId && db.rpps.find((r) => r.id === editingRppId)?.dateCreated) ||
        new Date().toISOString().slice(0, 10),
      identifikasi: {
        pesertaDidik:
          newPesertaDidik.trim() ||
          `1. Pengetahuan Awal: Penguasaan konsep dasar terkait materi.\n2. Minat dan Motivasi: Ketertarikan terhadap penerapan nyata dalam kehidupan sehari-hari.\n3. Latar Belakang Belajar: Pengalaman belajar sebelumnya di kelas ${db.profile.className}.\n4. Kebutuhan Belajar: Dukungan gaya belajar visual, auditori, dan kinestetik secara berdiferensiasi.`,
        materiPelajaran:
          newMateriPelajaran.trim() ||
          `Cakupan Pengetahuan: Mencakup pengetahuan faktual, konseptual, prosedural, dan metakognitif terkait ${tp?.materialTopic || newTitle.trim()}.\nKeterkaitan dengan Kehidupan Nyata: Relevan dengan konteks pengalaman peserta didik sehari-hari.\nNilai dan Kesadaran yang Dibangun: Menumbuhkan sikap bernalar kritis, gotong royong, dan tanggung jawab.`,
        dimensiProfil:
          newDimensiProfil.length > 0
            ? newDimensiProfil
            : tp?.profilLulusan || ['Penalaran Kritis', 'Kolaborasi'],
      },
      desain: {
        capaianPembelajaran:
          newCapaianPembelajaran.trim() || (cp ? `${cp.element}: ${cp.description}` : '-'),
        lintasDisiplin: newLintas.trim() || 'Bahasa Indonesia & Informatika',
        tujuanPembelajaran:
          newTujuanPembelajaran.trim() || (tp ? `${tp.code} — ${tp.description}` : newTitle.trim()),
        topikPembelajaran: newTopikPembelajaran.trim() || newTitle.trim(),
        praktikPedagogis:
          newPedagogik.trim() || 'Model Pembelajaran Berbasis Masalah (Problem-Based Learning)',
        kemitraan:
          newKemitraan.trim() ||
          'Kolaborasi guru lintas mata pelajaran, orang tua/wali, dan komunitas lingkungan sekolah',
        lingkunganPembelajaran:
          newLingkungan.trim() ||
          'Ruang Fisik: kelas diskusi kelompok.\nRuang Virtual: LMS & sumber digital.\nBudaya Belajar: aman, nyaman, dan saling memuliakan.',
        pemanfaatanDigital:
          newDigital.trim() ||
          'Perencanaan: bahan ajar digital. Pelaksanaan: presentasi & simulasi interaktif. Asesmen: kuis daring dan portofolio digital.',
      },
      pengalamanBelajar: {
        awalPrinsip:
          newAwalPrinsip.length > 0
            ? newAwalPrinsip
            : ['Berkesadaran', 'Bermakna', 'Menggembirakan'],
        awalDurasi: newAwalDurasi.trim() || '15 menit',
        awal:
          newAwal.trim() ||
          'Orientasi yang bermakna, apersepsi yang kontekstual, dan motivasi yang menggembirakan sebelum memasuki kegiatan inti.',
        memahami: {
          prinsip: newMemahamiPrinsip.length > 0 ? newMemahamiPrinsip : ['Berkesadaran', 'Bermakna'],
          aktivitas:
            newMemahami.trim() ||
            '• Aktivitas 1: Eksplorasi Konseptual\n• Aktivitas 2: Analisis Kasus Kontekstual',
        },
        memahamiDurasi: newMemahamiDurasi.trim() || '45 menit',
        mengaplikasi: {
          prinsip:
            newMengaplikasiPrinsip.length > 0
              ? newMengaplikasiPrinsip
              : ['Bermakna', 'Menggembirakan'],
          aktivitas:
            newMengaplikasi.trim() ||
            '• Aktivitas 3: Investigasi / Praktik Kolaboratif\n• Aktivitas 4: Analisis dan Penyusunan Solusi',
        },
        mengaplikasiDurasi: newMengaplikasiDurasi.trim() || '60 menit',
        merefleksi: {
          prinsip:
            newMerefleksiPrinsip.length > 0 ? newMerefleksiPrinsip : ['Berkesadaran', 'Bermakna'],
          aktivitas:
            newMerefleksi.trim() ||
            '• Aktivitas 5: Diskusi Reflektif Kelas\n• Aktivitas 6: Presentasi Temuan dan Umpan Balik',
        },
        merefleksiDurasi: newMerefleksiDurasi.trim() || '30 menit',
        penutupPrinsip:
          newPenutupPrinsip.length > 0 ? newPenutupPrinsip : ['Berkesadaran', 'Bermakna'],
        penutupDurasi: newPenutupDurasi.trim() || '15 menit',
        penutup:
          newPenutup.trim() ||
          'Guru dan peserta didik menyimpulkan pembelajaran, memberikan asesmen sumatif, serta merencanakan tindak lanjut berikutnya.',
      },
      asesmen: {
        awal:
          newAsesmenAwal.trim() ||
          'Assessment for & as Learning awal: pertanyaan pemantik & kuis diagnostik untuk memetakan kesiapan belajar.',
        proses:
          newAsesmenProses.trim() ||
          'Assessment as & for Learning: observasi kinerja diskusi kelompok, LKPD, penilaian diri (self assessment), dan umpan balik sejawat (peer assessment).',
        akhir:
          newAsesmenAkhir.trim() ||
          'Assessment of Learning: penilaian kinerja/proyek/produk, portofolio, atau tes tertulis sesuai indikator TP beserta rencana tindak lanjut.',
      },
      rubrikPenilaian:
        cleanRubrik.length > 0
          ? cleanRubrik
          : buildDefaultRppRubrikRows(newTopikPembelajaran.trim() || newTitle.trim()),
    };

    onUpdate((prev) => {
      if (editingRppId) {
        return {
          ...prev,
          rpps: prev.rpps.map((r) => (r.id === editingRppId ? saved : r)),
        };
      }
      return { ...prev, rpps: [saved, ...prev.rpps] };
    });
    setSelectedId(saved.id);
    setIsCreating(false);
    resetFormFields();
  };

  const relatedTp = selectedRpp ? db.tps.find((t) => t.id === selectedRpp.tpId) : undefined;
  const relatedCp = relatedTp ? db.cps.find((c) => c.id === relatedTp.cpId) : undefined;
  const relatedPromes = relatedTp ? db.promes.find((p) => p.tpId === relatedTp.id) : undefined;

  const handleSyncAllRppsFromAtp = () => {
    if (db.tps.length === 0) return;
    onUpdate((prev) => {
      const hasAnyWeeks = prev.promes.some((p) => p.activeWeeks.length > 0);
      const nextPromes = hasAnyWeeks
        ? prev.promes
        : buildAutoPromesSchedule(prev.tps, prev.profile.gradeLevel);
      const nextRpps = buildAutoRppsFromAtpAndPromes({
        tps: prev.tps,
        cps: prev.cps,
        promes: nextPromes,
        profile: prev.profile,
      });
      if (nextRpps[0]) setSelectedId(nextRpps[0].id);
      return {
        ...prev,
        promes: nextPromes,
        rpps: nextRpps,
      };
    });
    setDownloadNotice(
      `Berhasil menyelaraskan ${db.tps.length} RPP Mendalam sesuai Alur Tujuan Pembelajaran (ATP) & jadwal Prota/Promes.`,
    );
  };

  const handleDownloadActiveWord = () => {
    if (!selectedRpp) return;
    try {
      exportActiveDocumentToWord(`RPP Pembelajaran Mendalam - ${selectedRpp.title}`, db.profile);
      setDownloadNotice(`File Word (.doc) untuk "${selectedRpp.title}" berhasil diunduh.`);
    } catch (err) {
      setDownloadNotice(err instanceof Error ? err.message : 'Gagal mengunduh file Word.');
    }
  };

  const handleDownloadActivePdf = () => {
    if (!selectedRpp) return;
    try {
      exportActiveDocumentToPdf(`RPP Pembelajaran Mendalam - ${selectedRpp.title}`, db.profile);
      setDownloadNotice(`File PDF (.pdf) untuk "${selectedRpp.title}" berhasil diunduh.`);
    } catch (err) {
      setDownloadNotice(err instanceof Error ? err.message : 'Gagal mengunduh file PDF.');
    }
  };

  const handleDownloadBundleWord = () => {
    try {
      const suffix = `${gradeFilter}-${semesterFilter}`.replace(/\s+/g, '-');
      exportRppBundleToWord(filteredRpps, db, suffix);
      setDownloadNotice(
        `Paket ${filteredRpps.length} RPP Pembelajaran Mendalam (.doc) berhasil diunduh.`,
      );
    } catch (err) {
      setDownloadNotice(err instanceof Error ? err.message : 'Gagal mengunduh paket Word.');
    }
  };

  const handleDownloadBundlePdf = () => {
    try {
      const suffix = `${gradeFilter}-${semesterFilter}`.replace(/\s+/g, '-');
      exportRppBundleToPdf(filteredRpps, db, suffix);
      setDownloadNotice(
        `Paket ${filteredRpps.length} RPP Pembelajaran Mendalam (.pdf) berhasil diunduh.`,
      );
    } catch (err) {
      setDownloadNotice(err instanceof Error ? err.message : 'Gagal mengunduh paket PDF.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between no-print">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Panduan Pembelajaran Mendalam Kemendikdasmen (Berkesadaran · Bermakna · Menggembirakan)
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Rencana Pelaksanaan Pembelajaran (RPP) Mendalam
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isCreating) {
                setIsCreating(false);
                setEditingRppId(null);
              } else {
                resetFormFields();
                setIsCreating(true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {isCreating ? 'Tutup Form' : 'Buat RPP Baru'}
          </button>
          {selectedRpp && (
            <>
              <button
                type="button"
                onClick={handleDownloadActiveWord}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
              >
                <FileText className="h-4 w-4" />
                Download Word (.doc)
              </button>
              <button
                type="button"
                onClick={handleDownloadActivePdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() =>
              triggerPrint(
                selectedRpp
                  ? `RPP Pembelajaran Mendalam - ${selectedRpp.title}`
                  : 'RPP Pembelajaran Mendalam',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Banner Panduan Resmi Kemendikdasmen + Sinkronisasi & Unduh Paket RPP */}
      <div className="no-print rounded-lg border border-slate-200 bg-white px-4 py-3 space-y-3">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <BookMarked className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Struktur Resmi Mengacu Naskah Panduan Pembelajaran Mendalam Kemendikdasmen
              </p>
              <p className="text-[11px] text-slate-500">
                4 Komponen Inti: (1) Identifikasi · (2) Desain Pembelajaran · (3) Pengalaman
                Belajar (Awal · Inti: Memahami, Mengaplikasi, Merefleksi · Penutup) · (4) Asesmen
                Pembelajaran (Assessment as/for/of Learning).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/assets/aistudio/RPP_PM_467cf21d.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Format RPP PM (PDF)
            </a>
            <a
              href="/assets/aistudio/Pembelajaran_Mendalam_5c76281c.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka Panduan Resmi PDF
            </a>
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-900">
              Ketersediaan RPP Mendalam: {db.rpps.length} Dokumen Siap Unduh (Selaras ATP &amp;
              Prota/Promes)
            </p>
            <p className="text-[11px] text-slate-500">
              Pilih RPP di bawah untuk mengunduh satu per satu, atau unduh seluruh paket RPP
              sekaligus dalam satu file Word / PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {db.tps.length > 0 && (
              <button
                type="button"
                onClick={handleSyncAllRppsFromAtp}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw className="h-3.5 w-3.5 text-teal-700" />
                Sinkronkan dari ATP &amp; Promes
              </button>
            )}
            {filteredRpps.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadBundleWord}
                  className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Unduh Paket Word ({filteredRpps.length} RPP)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBundlePdf}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Paket PDF ({filteredRpps.length} RPP)
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {downloadNotice && (
        <p className="no-print rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
          {downloadNotice}
        </p>
      )}

      {isCreating && (
        <form
          onSubmit={handleSaveRpp}
          className="rounded-lg border border-slate-200 bg-white p-6 space-y-6 no-print"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              {editingRppId
                ? 'Perbarui RPP Pembelajaran Mendalam'
                : 'Susun RPP Pembelajaran Mendalam Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Isi Judul/Topik RPP, TP Terkait, Jumlah Pertemuan, dan Total JP pada langkah awal,
              lalu klik Generate AI RPP Mendalam untuk mengisi otomatis seluruh 4 bagian komponen
              resmi Panduan Pembelajaran Mendalam Kemendikdasmen.
            </p>
          </div>

          {aiRppError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {aiRppError}
            </p>
          )}
          {aiRppSuccess && (
            <p className="rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
              {aiRppSuccess}
            </p>
          )}

          {/* Parameter Utama RPP */}
          <div className="rounded-lg border border-teal-200 bg-teal-50/30 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-teal-900">
                Parameter Utama RPP (Dasar Pengisian Otomatis)
              </h3>
              {activeFormTp && (
                <span className="text-xs text-slate-600">
                  {activeFormTp.gradeLevel || db.profile.gradeLevel} · Semester{' '}
                  {activeFormTp.semester} · Elemen {activeFormCp?.element || '-'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Judul / Topik RPP
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Mis. Pemodelan Aljabar untuk Anggaran Kegiatan Kelas"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">TP Terkait</label>
                <select
                  value={newTpId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setNewTpId(nextId);
                    if (!editingRppId) {
                      const pickedTp = db.tps.find((t) => t.id === nextId);
                      const pickedCp = pickedTp
                        ? db.cps.find((c) => c.id === pickedTp.cpId)
                        : undefined;
                      const pickedPromes = db.promes.find((p) => p.tpId === nextId);
                      if (pickedTp) {
                        setNewJp(pickedTp.jpAllocation);
                        setNewMeetings(
                          Math.max(
                            1,
                            pickedPromes?.activeWeeks.length ||
                              Math.ceil(pickedTp.jpAllocation / 2),
                          ),
                        );
                        setNewTujuanPembelajaran(`${pickedTp.code} — ${pickedTp.description}`);
                        setNewCapaianPembelajaran(
                          pickedCp ? `${pickedCp.element}: ${pickedCp.description}` : '',
                        );
                        if (pickedTp.profilLulusan?.length) {
                          setNewDimensiProfil(pickedTp.profilLulusan);
                        }
                      }
                    }
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {db.tps.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.code} — {tp.materialTopic}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah Pertemuan
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newMeetings}
                    onChange={(e) => setNewMeetings(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total JP</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={newJp}
                    onChange={(e) => setNewJp(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-teal-200/70 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-600">
                {activeFormTp ? (
                  <>
                    <strong className="text-slate-700">Rumusan {activeFormTp.code}:</strong>{' '}
                    {activeFormTp.description}
                  </>
                ) : (
                  'Pilih TP terkait pada ATP terlebih dahulu untuk menyelaraskan pengisian otomatis.'
                )}
              </p>
              <div className="shrink-0">
                <AiGenerateButton
                  label="Generate AI RPP Mendalam"
                  loading={aiRppLoading}
                  onClick={handleGenerateAiRpp}
                  size="sm"
                />
              </div>
            </div>
          </div>

          {/* Bagian 1. Identifikasi */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">1. Identifikasi</h3>
              <p className="text-[11px] text-slate-500">
                Analisis kesiapan peserta didik, karakteristik materi pelajaran, dan pilihan 8
                Dimensi Profil Lulusan.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Peserta Didik <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={3}
                  value={newPesertaDidik}
                  onChange={(e) => setNewPesertaDidik(e.target.value)}
                  placeholder="Kesiapan sebelum belajar: pengetahuan awal, minat, latar belakang, kebutuhan belajar, dan aspek diferensiasi..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Materi Pelajaran <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={3}
                  value={newMateriPelajaran}
                  onChange={(e) => setNewMateriPelajaran(e.target.value)}
                  placeholder="Jenis pengetahuan (faktual, konseptual, prosedural, metakognitif), relevansi kehidupan nyata, tingkat kesulitan, struktur materi, integrasi nilai & karakter..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">
                Dimensi Profil Lulusan (8 Dimensi Resmi Pembelajaran Mendalam)
              </p>
              <div className="flex flex-wrap gap-2">
                {DIMENSI_PROFIL_LULUSAN.map((dim) => {
                  const active = newDimensiProfil.includes(dim);
                  const displayLabel =
                    dim === 'Keimanan & Ketakwaan'
                      ? 'Keimanan dan Ketakwaan terhadap Tuhan YME'
                      : dim;
                  return (
                    <button
                      key={dim}
                      type="button"
                      onClick={() => toggleDimensi(dim)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-teal-700 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {displayLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bagian 2. Desain Pembelajaran (Urutan Resmi Panduan Kemendikdasmen) */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">2. Desain Pembelajaran</h3>
              <p className="text-[11px] text-slate-500">
                Susunan komponen desain pembelajaran mencakup kerangka pedagogis, kemitraan, ruang
                fisik/virtual, budaya belajar, dan pemanfaatan digital.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Capaian Pembelajaran <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={newCapaianPembelajaran}
                  onChange={(e) => setNewCapaianPembelajaran(e.target.value)}
                  placeholder="Rumusan Capaian Pembelajaran sesuai fase..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tujuan Pembelajaran
                </label>
                <textarea
                  rows={2}
                  value={newTujuanPembelajaran}
                  onChange={(e) => setNewTujuanPembelajaran(e.target.value)}
                  placeholder="Rumusan kompetensi dan konten ruang lingkup materi dengan kata kerja operasional..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Lintas Disiplin Ilmu <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <input
                  type="text"
                  value={newLintas}
                  onChange={(e) => setNewLintas(e.target.value)}
                  placeholder="Disiplin ilmu/mata pelajaran yang relevan"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Topik Pembelajaran <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <input
                  type="text"
                  value={newTopikPembelajaran}
                  onChange={(e) => setNewTopikPembelajaran(e.target.value)}
                  placeholder="Topik pembelajaran relevan dengan CP & TP"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Praktik Pedagogis
                </label>
                <input
                  type="text"
                  value={newPedagogik}
                  onChange={(e) => setNewPedagogik(e.target.value)}
                  placeholder="Model/Strategi/Metode (PBL, PjBL, Inkuiri, Diskusi, Presentasi)"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kemitraan Pembelajaran <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={newKemitraan}
                  onChange={(e) => setNewKemitraan(e.target.value)}
                  placeholder="Guru lintas mapel, murid lintas kelas, orang tua, komunitas, tokoh masyarakat, DUDIKA, atau mitra profesional..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Lingkungan Pembelajaran (Ruang Fisik · Ruang Virtual · Budaya Belajar)
                </label>
                <textarea
                  rows={2}
                  value={newLingkungan}
                  onChange={(e) => setNewLingkungan(e.target.value)}
                  placeholder="Ruang Fisik, Ruang Virtual, serta Budaya Belajar yang aman, nyaman, dan saling memuliakan..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Pemanfaatan Digital <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={newDigital}
                  onChange={(e) => setNewDigital(e.target.value)}
                  placeholder="Perencanaan (LMS/bahan ajar), Pelaksanaan (simulasi/video/perpustakaan digital), Asesmen (kuis/portofolio daring)..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Bagian 3. Pengalaman Belajar — Langkah-Langkah Pembelajaran */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                3. Pengalaman Belajar — Langkah-Langkah Pembelajaran
              </h3>
              <p className="text-[11px] text-slate-500">
                Pilih Prinsip Pembelajaran (Berkesadaran, Bermakna, Menggembirakan) pada setiap
                tahap: Awal, Inti (Memahami · Mengaplikasi · Merefleksi), dan Penutup.
              </p>
            </div>

            {/* AWAL */}
            <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800">
                  AWAL <span className="font-normal text-slate-500">(opsional — pembuka)</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newAwalDurasi}
                    onChange={(e) => setNewAwalDurasi(e.target.value)}
                    placeholder="Durasi (mis. 15 menit)"
                    aria-label="Durasi Awal"
                    className="w-28 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 focus:border-teal-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1">
                    {PRINSIP_MENDALAM.map((prinsip) => {
                      const active = newAwalPrinsip.includes(prinsip);
                      return (
                        <button
                          key={prinsip}
                          type="button"
                          onClick={() => togglePrinsip('awal', prinsip)}
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {prinsip}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <textarea
                rows={3}
                value={newAwal}
                onChange={(e) => setNewAwal(e.target.value)}
                placeholder="Orientasi bermakna, apersepsi kontekstual, dan motivasi menggembirakan..."
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            {/* INTI */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                INTI (Memahami · Mengaplikasi · Merefleksi)
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-md border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-800">1. Memahami</label>
                    <input
                      type="text"
                      value={newMemahamiDurasi}
                      onChange={(e) => setNewMemahamiDurasi(e.target.value)}
                      placeholder="45 menit"
                      aria-label="Durasi Memahami"
                      className="w-24 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {PRINSIP_MENDALAM.map((prinsip) => {
                      const active = newMemahamiPrinsip.includes(prinsip);
                      return (
                        <button
                          key={prinsip}
                          type="button"
                          onClick={() => togglePrinsip('memahami', prinsip)}
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {prinsip}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={4}
                    value={newMemahami}
                    onChange={(e) => setNewMemahami(e.target.value)}
                    placeholder="Aktivitas 1 & 2: Eksplorasi Konseptual dan Analisis Kasus..."
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="rounded-md border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-800">2. Mengaplikasi</label>
                    <input
                      type="text"
                      value={newMengaplikasiDurasi}
                      onChange={(e) => setNewMengaplikasiDurasi(e.target.value)}
                      placeholder="60 menit"
                      aria-label="Durasi Mengaplikasi"
                      className="w-24 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {PRINSIP_MENDALAM.map((prinsip) => {
                      const active = newMengaplikasiPrinsip.includes(prinsip);
                      return (
                        <button
                          key={prinsip}
                          type="button"
                          onClick={() => togglePrinsip('mengaplikasi', prinsip)}
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {prinsip}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={4}
                    value={newMengaplikasi}
                    onChange={(e) => setNewMengaplikasi(e.target.value)}
                    placeholder="Aktivitas 3 & 4: Eksperimen/Investigasi dan Analisis Kesimpulan..."
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="rounded-md border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-800">3. Merefleksi</label>
                    <input
                      type="text"
                      value={newMerefleksiDurasi}
                      onChange={(e) => setNewMerefleksiDurasi(e.target.value)}
                      placeholder="30 menit"
                      aria-label="Durasi Merefleksi"
                      className="w-24 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {PRINSIP_MENDALAM.map((prinsip) => {
                      const active = newMerefleksiPrinsip.includes(prinsip);
                      return (
                        <button
                          key={prinsip}
                          type="button"
                          onClick={() => togglePrinsip('merefleksi', prinsip)}
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {prinsip}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={4}
                    value={newMerefleksi}
                    onChange={(e) => setNewMerefleksi(e.target.value)}
                    placeholder="Aktivitas 5 & 6: Diskusi Reflektif dan Presentasi Temuan..."
                    className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* PENUTUP */}
            <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800">
                  PENUTUP <span className="font-normal text-slate-500">(opsional — akhir)</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newPenutupDurasi}
                    onChange={(e) => setNewPenutupDurasi(e.target.value)}
                    placeholder="Durasi (mis. 15 menit)"
                    aria-label="Durasi Penutup"
                    className="w-28 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 focus:border-teal-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1">
                    {PRINSIP_MENDALAM.map((prinsip) => {
                      const active = newPenutupPrinsip.includes(prinsip);
                      return (
                        <button
                          key={prinsip}
                          type="button"
                          onClick={() => togglePrinsip('penutup', prinsip)}
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-800'
                              : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        >
                          {prinsip}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <textarea
                rows={2}
                value={newPenutup}
                onChange={(e) => setNewPenutup(e.target.value)}
                placeholder="Menyimpulkan pembelajaran, asesmen sumatif, dan penugasan lanjutan..."
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Bagian 4. Asesmen Pembelajaran */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">4. Asesmen Pembelajaran</h3>
              <p className="text-[11px] text-slate-500">
                Menyelaraskan Assessment as Learning (refleksi/penilaian diri/sejawat), Assessment
                for Learning (diagnostik/formatif/umpan balik), dan Assessment of Learning
                (kinerja/proyek/produk/portofolio/tes &amp; tindak lanjut).
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Asesmen pada Awal Pembelajaran
                </label>
                <textarea
                  rows={3}
                  value={newAsesmenAwal}
                  onChange={(e) => setNewAsesmenAwal(e.target.value)}
                  placeholder="Diagnostik kesiapan belajar & pengetahuan awal (pertanyaan pemantik, kuis, survei)..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Asesmen pada Proses Pembelajaran
                </label>
                <textarea
                  rows={3}
                  value={newAsesmenProses}
                  onChange={(e) => setNewAsesmenProses(e.target.value)}
                  placeholder="Assessment as & for Learning: observasi kinerja, presentasi lisan, tanya-jawab reflektif..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Asesmen pada Akhir Pembelajaran
                </label>
                <textarea
                  rows={3}
                  value={newAsesmenAkhir}
                  onChange={(e) => setNewAsesmenAkhir(e.target.value)}
                  placeholder="Assessment of Learning: jenis/bentuk instrumen & contoh soal asesmen sumatif..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Bagian 5. Rubrik Penilaian (Lampiran Format RPP PM) */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  5. Rubrik Penilaian (Baru Memulai · Berkembang · Cakap · Mahir)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Lampiran rubrik penilaian 4 tingkat capaian sesuai format resmi RPP Pembelajaran Mendalam.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRubrikRow}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Indikator
              </button>
            </div>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full min-w-[780px] text-xs">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-2.5 py-2 text-left font-semibold border-b border-slate-200">
                      Indikator
                    </th>
                    <th className="px-2.5 py-2 text-left font-semibold border-b border-slate-200">
                      Baru Memulai
                    </th>
                    <th className="px-2.5 py-2 text-left font-semibold border-b border-slate-200">
                      Berkembang
                    </th>
                    <th className="px-2.5 py-2 text-left font-semibold border-b border-slate-200">
                      Cakap
                    </th>
                    <th className="px-2.5 py-2 text-left font-semibold border-b border-slate-200">
                      Mahir
                    </th>
                    <th className="px-2 py-2 border-b border-slate-200 w-9" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {newRubrikPenilaian.map((row) => (
                    <tr key={row.id}>
                      <td className="p-2 align-top">
                        <input
                          type="text"
                          value={row.indikator}
                          onChange={(e) => handleUpdateRubrikRow(row.id, 'indikator', e.target.value)}
                          placeholder="Indikator"
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 align-top">
                        <textarea
                          rows={2}
                          value={row.baruMemulai}
                          onChange={(e) => handleUpdateRubrikRow(row.id, 'baruMemulai', e.target.value)}
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 align-top">
                        <textarea
                          rows={2}
                          value={row.berkembang}
                          onChange={(e) => handleUpdateRubrikRow(row.id, 'berkembang', e.target.value)}
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 align-top">
                        <textarea
                          rows={2}
                          value={row.cakap}
                          onChange={(e) => handleUpdateRubrikRow(row.id, 'cakap', e.target.value)}
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 align-top">
                        <textarea
                          rows={2}
                          value={row.mahir}
                          onChange={(e) => handleUpdateRubrikRow(row.id, 'mahir', e.target.value)}
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 align-top text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRubrikRow(row.id)}
                          aria-label="Hapus indikator"
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setEditingRppId(null);
              }}
              className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              {editingRppId ? 'Simpan Perubahan RPP' : 'Simpan RPP'}
            </button>
          </div>
        </form>
      )}

      {/* Selector bar + Filter */}
      {db.rpps.length > 0 && (
        <div className="space-y-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {availableGradeLevels.length > 1 && (
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  aria-label="Filter kelas RPP"
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="Semua">Semua Jenjang/Kelas</option>
                  {availableGradeLevels.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
                {(['Semua', 'Ganjil', 'Genap'] as const).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setSemesterFilter(sem)}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      semesterFilter === sem
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sem === 'Semua' ? 'Semua Semester' : `Sem. ${sem}`}
                  </button>
                ))}
              </div>
            </div>
            {selectedRpp && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditForm(selectedRpp)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit RPP
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => {
                      const remaining = prev.rpps.filter((x) => x.id !== selectedRpp.id);
                      setSelectedId(remaining[0]?.id || '');
                      return { ...prev, rpps: remaining };
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-60 overflow-y-auto pr-1">
            {filteredRpps.map((r) => {
              const tp = db.tps.find((t) => t.id === r.tpId);
              const promes = tp ? db.promes.find((p) => p.tpId === tp.id) : undefined;
              const isSelected = selectedRpp?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`rounded-lg border px-3.5 py-2.5 text-left transition-colors space-y-1 ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50 text-teal-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold line-clamp-1">{r.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {tp?.gradeLevel || db.profile.gradeLevel} · Sem.{' '}
                    {tp?.semester || db.profile.semester} · {r.meetingCount} Pertemuan ({r.jpTotal}{' '}
                    JP)
                  </p>
                  {promes && promes.activeWeeks.length > 0 && (
                    <p className="text-[11px] text-teal-700 truncate">
                      Promes: {formatPromesWeeksSummary(promes.activeWeeks)}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Formal Printable RPP Document — Format Resmi RPP_PM */}
      {selectedRpp &&
        (() => {
          const topikLabel = selectedRpp.desain.topikPembelajaran || selectedRpp.title;
          const tpLabel =
            selectedRpp.desain.tujuanPembelajaran ||
            (relatedTp ? `${relatedTp.code} — ${relatedTp.description}` : '-');
          const cpLabel =
            selectedRpp.desain.capaianPembelajaran ||
            (relatedCp ? `${relatedCp.element}: ${relatedCp.description}` : '-');
          const dplLabel = selectedRpp.identifikasi.dimensiProfil
            .map((d) =>
              d === 'Keimanan & Ketakwaan'
                ? 'Keimanan dan Ketakwaan terhadap Tuhan YME'
                : d,
            )
            .join(', ');
          const hasAwal = Boolean(selectedRpp.pengalamanBelajar.awal);
          const hasPenutup = Boolean(selectedRpp.pengalamanBelajar.penutup);
          const expRowSpan = 7 + (hasAwal ? 2 : 0) + (hasPenutup ? 2 : 0);
          const rubrikRows =
            selectedRpp.rubrikPenilaian && selectedRpp.rubrikPenilaian.length > 0
              ? selectedRpp.rubrikPenilaian
              : buildDefaultRppRubrikRows(topikLabel);
          const promesSummary =
            relatedPromes && relatedPromes.activeWeeks.length > 0
              ? ` · Promes: ${formatPromesWeeksSummary(relatedPromes.activeWeeks)}`
              : '';

          return (
            <article className="print-container rounded-lg border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
              {/* Judul Dokumen */}
              <h2 className="text-base sm:text-lg font-bold tracking-wide text-blue-700 uppercase">
                PERENCANAAN PEMBELAJARAN MENDALAM
              </h2>

              {/* Kotak Identitas Sekolah & Topik */}
              <div className="border border-slate-900 bg-slate-50/70 px-4 py-3">
                <dl className="grid grid-cols-[150px_1fr] sm:grid-cols-[170px_1fr] gap-y-1 text-xs sm:text-sm text-slate-900">
                  <dt className="font-semibold">SEKOLAH</dt>
                  <dd>: {db.profile.schoolName}</dd>

                  <dt className="font-semibold">NAMA GURU</dt>
                  <dd>: {db.profile.teacherName}</dd>

                  <dt className="font-semibold">MATA PELAJARAN</dt>
                  <dd>: {db.profile.subject}</dd>

                  <dt className="font-semibold">KELAS / SEMESTER</dt>
                  <dd>
                    : {relatedTp?.gradeLevel || db.profile.gradeLevel} ({db.profile.className}) /{' '}
                    {relatedTp?.semester || db.profile.semester}
                  </dd>

                  <dt className="font-semibold">ALOKASI WAKTU</dt>
                  <dd>
                    : {selectedRpp.meetingCount} Pertemuan ({selectedRpp.jpTotal} JP)
                    {promesSummary}
                  </dd>

                  <dt className="font-semibold">TOPIK</dt>
                  <dd>: {topikLabel}</dd>
                </dl>
              </div>

              {/* Tabel Utama 3 Kolom (IDENTIFIKASI, DESAIN PEMBELAJARAN, PENGALAMAN BELAJAR, ASESMEN PEMBELAJARAN) */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-900 text-xs sm:text-sm text-slate-900">
                  <tbody>
                    {/* 1. IDENTIFIKASI */}
                    <tr>
                      <td
                        rowSpan={3}
                        data-rpp-section="true"
                        className="w-[16%] min-w-[115px] border border-slate-900 bg-blue-100/80 p-3 text-center font-bold align-middle"
                      >
                        IDENTIFIKASI
                      </td>
                      <td
                        data-bold-col="true"
                        className="w-[22%] min-w-[140px] border border-slate-900 p-3 font-semibold align-top"
                      >
                        Peserta Didik
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.identifikasi.pesertaDidik}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Materi Pelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.identifikasi.materiPelajaran}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={2} className="border border-slate-900 p-3 align-top">
                        <span className="font-semibold">Dimensi Profil Lulusan (DPL) : </span>
                        <span>{dplLabel}</span>
                      </td>
                    </tr>

                    {/* 2. DESAIN PEMBELAJARAN */}
                    <tr>
                      <td
                        rowSpan={8}
                        data-rpp-section="true"
                        className="border border-slate-900 bg-blue-100/80 p-3 text-center font-bold align-middle"
                      >
                        DESAIN PEMBELAJARAN
                      </td>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Capaian Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {cpLabel}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Lintas Disiplin Ilmu
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.desain.lintasDisiplin}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Tujuan Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {tpLabel}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Topik Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {topikLabel}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Praktik Pedagogis
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.desain.praktikPedagogis}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Kemitraan Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.desain.kemitraan}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Lingkungan Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.desain.lingkunganPembelajaran}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Pemanfaatan Digital
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.desain.pemanfaatanDigital}
                      </td>
                    </tr>

                    {/* 3. PENGALAMAN BELAJAR */}
                    {hasAwal ? (
                      <>
                        <tr>
                          <td
                            rowSpan={expRowSpan}
                            data-rpp-section="true"
                            className="border border-slate-900 bg-blue-100/80 p-3 text-center font-bold align-middle"
                          >
                            PENGALAMAN BELAJAR
                          </td>
                          <td
                            colSpan={2}
                            data-rpp-subhead="true"
                            className="border border-slate-900 bg-slate-50 px-3 py-2 font-semibold"
                          >
                            AWAL{' '}
                            {selectedRpp.pengalamanBelajar.awalPrinsip?.length ? (
                              <span className="italic font-normal">
                                (
                                {selectedRpp.pengalamanBelajar.awalPrinsip
                                  .join(', ')
                                  .toLowerCase()}
                                )
                              </span>
                            ) : null}
                            {selectedRpp.pengalamanBelajar.awalDurasi ? (
                              <span className="font-normal">
                                {' '}
                                {selectedRpp.pengalamanBelajar.awalDurasi}
                              </span>
                            ) : null}
                          </td>
                        </tr>
                        <tr>
                          <td
                            colSpan={2}
                            className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed"
                          >
                            {selectedRpp.pengalamanBelajar.awal}
                          </td>
                        </tr>
                        <tr>
                          <td
                            colSpan={2}
                            data-rpp-subhead="true"
                            className="border border-slate-900 bg-slate-50 px-3 py-2 font-bold"
                          >
                            INTI
                          </td>
                        </tr>
                      </>
                    ) : (
                      <tr>
                        <td
                          rowSpan={expRowSpan}
                          data-rpp-section="true"
                          className="border border-slate-900 bg-blue-100/80 p-3 text-center font-bold align-middle"
                        >
                          PENGALAMAN BELAJAR
                        </td>
                        <td
                          colSpan={2}
                          data-rpp-subhead="true"
                          className="border border-slate-900 bg-slate-50 px-3 py-2 font-bold"
                        >
                          INTI
                        </td>
                      </tr>
                    )}

                    <tr>
                      <td
                        colSpan={2}
                        data-rpp-subhead="true"
                        className="border border-slate-900 bg-slate-50 px-3 py-2 font-semibold"
                      >
                        Memahami{' '}
                        <span className="italic font-normal">
                          ({selectedRpp.pengalamanBelajar.memahami.prinsip.join(', ').toLowerCase()})
                        </span>
                        {selectedRpp.pengalamanBelajar.memahamiDurasi ? (
                          <span className="font-normal">
                            {' '}
                            {selectedRpp.pengalamanBelajar.memahamiDurasi}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                    <tr>
                      <td
                        colSpan={2}
                        className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed"
                      >
                        {selectedRpp.pengalamanBelajar.memahami.aktivitas}
                      </td>
                    </tr>

                    <tr>
                      <td
                        colSpan={2}
                        data-rpp-subhead="true"
                        className="border border-slate-900 bg-slate-50 px-3 py-2 font-semibold"
                      >
                        Mengaplikasi{' '}
                        <span className="italic font-normal">
                          (
                          {selectedRpp.pengalamanBelajar.mengaplikasi.prinsip
                            .join(', ')
                            .toLowerCase()}
                          )
                        </span>
                        {selectedRpp.pengalamanBelajar.mengaplikasiDurasi ? (
                          <span className="font-normal">
                            {' '}
                            {selectedRpp.pengalamanBelajar.mengaplikasiDurasi}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                    <tr>
                      <td
                        colSpan={2}
                        className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed"
                      >
                        {selectedRpp.pengalamanBelajar.mengaplikasi.aktivitas}
                      </td>
                    </tr>

                    <tr>
                      <td
                        colSpan={2}
                        data-rpp-subhead="true"
                        className="border border-slate-900 bg-slate-50 px-3 py-2 font-semibold"
                      >
                        Merefleksi{' '}
                        <span className="italic font-normal">
                          (
                          {selectedRpp.pengalamanBelajar.merefleksi.prinsip
                            .join(', ')
                            .toLowerCase()}
                          )
                        </span>
                        {selectedRpp.pengalamanBelajar.merefleksiDurasi ? (
                          <span className="font-normal">
                            {' '}
                            {selectedRpp.pengalamanBelajar.merefleksiDurasi}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                    <tr>
                      <td
                        colSpan={2}
                        className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed"
                      >
                        {selectedRpp.pengalamanBelajar.merefleksi.aktivitas}
                      </td>
                    </tr>

                    {hasPenutup && (
                      <>
                        <tr>
                          <td
                            colSpan={2}
                            data-rpp-subhead="true"
                            className="border border-slate-900 bg-slate-50 px-3 py-2 font-semibold"
                          >
                            PENUTUP{' '}
                            {selectedRpp.pengalamanBelajar.penutupPrinsip?.length ? (
                              <span className="italic font-normal">
                                (
                                {selectedRpp.pengalamanBelajar.penutupPrinsip
                                  .join(', ')
                                  .toLowerCase()}
                                )
                              </span>
                            ) : null}
                            {selectedRpp.pengalamanBelajar.penutupDurasi ? (
                              <span className="font-normal">
                                {' '}
                                {selectedRpp.pengalamanBelajar.penutupDurasi}
                              </span>
                            ) : null}
                          </td>
                        </tr>
                        <tr>
                          <td
                            colSpan={2}
                            className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed"
                          >
                            {selectedRpp.pengalamanBelajar.penutup}
                          </td>
                        </tr>
                      </>
                    )}

                    {/* 4. ASESMEN PEMBELAJARAN */}
                    <tr>
                      <td
                        rowSpan={3}
                        data-rpp-section="true"
                        className="border border-slate-900 bg-blue-100/80 p-3 text-center font-bold align-middle"
                      >
                        ASESMEN PEMBELAJARAN
                      </td>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Asesmen pada Awal Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.asesmen.awal}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Asesmen pada Proses Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.asesmen.proses}
                      </td>
                    </tr>
                    <tr>
                      <td
                        data-bold-col="true"
                        className="border border-slate-900 p-3 font-semibold align-top"
                      >
                        Asesmen pada Akhir Pembelajaran
                      </td>
                      <td className="border border-slate-900 p-3 align-top whitespace-pre-line leading-relaxed">
                        {selectedRpp.asesmen.akhir}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Lampiran Rubrik Penilaian (Baru Memulai · Berkembang · Cakap · Mahir) */}
              <div className="space-y-2.5 pt-2 print-break-inside-avoid">
                <h3 className="text-sm font-bold text-slate-900">
                  Rubrik Penilaian: {topikLabel}
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <span className="font-semibold">Tujuan Pembelajaran:</span> {tpLabel}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-900 text-xs text-slate-900">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-900 p-2 text-center font-bold w-[18%]">
                          Indikator
                        </th>
                        <th className="border border-slate-900 p-2 text-center font-bold w-[20.5%]">
                          Baru Memulai
                        </th>
                        <th className="border border-slate-900 p-2 text-center font-bold w-[20.5%]">
                          Berkembang
                        </th>
                        <th className="border border-slate-900 p-2 text-center font-bold w-[20.5%]">
                          Cakap
                        </th>
                        <th className="border border-slate-900 p-2 text-center font-bold w-[20.5%]">
                          Mahir
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rubrikRows.map((row) => (
                        <tr key={row.id}>
                          <td
                            data-bold-col="true"
                            className="border border-slate-900 p-2.5 text-center font-semibold align-middle"
                          >
                            {row.indikator}
                          </td>
                          <td className="border border-slate-900 p-2.5 align-top leading-relaxed">
                            {row.baruMemulai}
                          </td>
                          <td className="border border-slate-900 p-2.5 align-top leading-relaxed">
                            {row.berkembang}
                          </td>
                          <td className="border border-slate-900 p-2.5 align-top leading-relaxed">
                            {row.cakap}
                          </td>
                          <td className="border border-slate-900 p-2.5 align-top leading-relaxed">
                            {row.mahir}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="text-xs text-slate-700 space-y-1 pt-1">
                  <p className="font-semibold text-slate-900">Keterangan:</p>
                  <ul className="list-disc pl-5 space-y-0.5">
                    <li>
                      Baru Memulai: Peserta didik menunjukkan pemahaman dan keterampilan yang sangat
                      dasar.
                    </li>
                    <li>
                      Berkembang: Peserta didik menunjukkan pemahaman dan keterampilan yang sedang
                      berkembang, tetapi masih perlu perbaikan.
                    </li>
                    <li>
                      Cakap: Peserta didik menunjukkan pemahaman dan keterampilan yang baik, sesuai
                      dengan harapan.
                    </li>
                    <li>
                      Mahir: Peserta didik menunjukkan pemahaman dan keterampilan yang sangat baik,
                      melebihi harapan.
                    </li>
                  </ul>
                </div>
              </div>

              {/* Signature Block */}
              <div className="grid grid-cols-2 gap-8 pt-6 text-sm print-break-inside-avoid">
                <div className="space-y-12">
                  <p className="text-slate-700">
                    Mengetahui,
                    <br />
                    Kepala {db.profile.schoolName}
                  </p>
                  <div>
                    <p className="font-semibold underline text-slate-900">
                      {db.profile.principalName}
                    </p>
                    <p className="font-mono text-xs text-slate-600">
                      NIP. {db.profile.principalNip}
                    </p>
                  </div>
                </div>
                <div className="space-y-12 text-right">
                  <p className="text-slate-700">
                    Guru Mata Pelajaran {db.profile.subject}
                  </p>
                  <div>
                    <p className="font-semibold underline text-slate-900">
                      {db.profile.teacherName}
                    </p>
                    <p className="font-mono text-xs text-slate-600">NIP. {db.profile.teacherNip}</p>
                  </div>
                </div>
              </div>
            </article>
          );
        })()}
    </div>
  );
}

/* ============================================================================
 * 1D. MODUL KOKURIKULER VIEW (PANDUAN RESMI BSKAP KEMENDIKDASMEN 2025)
 * ============================================================================ */
const BENTUK_KOKURIKULER_OPTIONS: {
  value: BentukKokurikuler;
  label: string;
  desc: string;
}[] = [
  {
    value: 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
    label: 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
    desc: 'Mengintegrasikan 2 atau lebih mata pelajaran dalam 1 tema kontekstual kehidupan nyata.',
  },
  {
    value: 'Gerakan 7KAIH',
    label: 'Gerakan 7 Kebiasaan Anak Indonesia Hebat (7KAIH)',
    desc: 'Pembiasaan positif harian (Bangun Pagi, Beribadah, Berolahraga, Makan Sehat, Gemar Belajar, Bermasyarakat, Tidur Cepat) dengan dukungan Catur Pusat Pendidikan.',
  },
  {
    value: 'Cara Lainnya',
    label: 'Cara Lainnya (Ciri Khas Satuan Pendidikan)',
    desc: 'Kegiatan khas sekolah/kearifan lokal/nilai lembaga atau 1 disiplin ilmu kolaboratif.',
  },
];

const TUJUH_KAIH_OPTIONS: Kebiasaan7Kaih[] = [
  'Bangun Pagi',
  'Beribadah',
  'Berolahraga',
  'Makan Sehat dan Bergizi',
  'Gemar Belajar',
  'Bermasyarakat',
  'Tidur Cepat',
];

const TEMA_KOKURIKULER_INSPIRASI = [
  'Generasi Sehat dan Bugar',
  'Peduli dan Berbagi',
  'Aku Cinta Indonesia',
  'Hidup Hemat dan Produktif',
  'Berkarya untuk Sesama dan Bangsa',
  'Gaya Hidup Berkelanjutan',
];

const ALOKASI_JP_RESMI_LIST = [
  'PAUD: ditetapkan satuan pendidikan',
  'SD I–II: 216 JP/th',
  'SD III–V: 252 JP/th',
  'SD VI: 224 JP/th',
  'SMP VII–VIII: 360 JP/th',
  'SMP IX: 320 JP/th',
  'SMA X: 396 JP/th',
  'SMA XI: 144 JP/th',
  'SMA XII: 128 JP/th',
  'SMK X: 180 JP/th',
  'SMK XI: 144 JP/th',
  'SMK XII: 32–144 JP/th',
];

function formatDimensiLabel(d: DimensiProfilLulusan | string): string {
  return d === 'Keimanan & Ketakwaan'
    ? 'Keimanan dan Ketakwaan terhadap Tuhan YME'
    : d;
}

function buildDefaultRubrikRows(dims: DimensiProfilLulusan[]): KokurikulerRubricRow[] {
  const activeDims: DimensiProfilLulusan[] =
    dims.length > 0 ? dims : ['Penalaran Kritis', 'Kolaborasi'];
  return activeDims.map((dim, idx) => ({
    id: `rub-${Date.now()}-${idx}`,
    dimensi: dim,
    aspekDinilai: `Pengamalan dan unjuk kinerja dimensi ${formatDimensiLabel(dim)} dalam kegiatan`,
    sangatBaik: `Menunjukkan penguasaan ${formatDimensiLabel(dim)} secara konsisten, mandiri, mendalam, dan menjadi teladan bagi rekan.`,
    baik: `Menunjukkan penguasaan ${formatDimensiLabel(dim)} secara tepat dan bertanggung jawab sesuai tujuan kegiatan.`,
    cukup: `Mulai menunjukkan penguasaan ${formatDimensiLabel(dim)}, namun masih memerlukan arahan berkala dari pendidik.`,
    kurang: `Memerlukan pendampingan intensif untuk memahami dan mempraktikkan aspek ${formatDimensiLabel(dim)}.`,
  }));
}

function KokurikulerView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(db.kokurikuler[0]?.id ?? '');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showJpTable, setShowJpTable] = useState(false);

  const [bentukKegiatan, setBentukKegiatan] = useState<BentukKokurikuler>(
    'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
  );
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('Gaya Hidup Berkelanjutan');
  const [customThemeMode, setCustomThemeMode] = useState(false);
  const [gradeLevel, setGradeLevel] = useState(db.profile.gradeLevel);
  const [semester, setSemester] = useState<Semester>(db.profile.semester);
  const [jp, setJp] = useState(36);
  const [lokasiKegiatan, setLokasiKegiatan] = useState('');
  const [kebiasaan7Kaih, setKebiasaan7Kaih] = useState<Kebiasaan7Kaih[]>([
    'Bangun Pagi',
    'Berolahraga',
    'Makan Sehat dan Bergizi',
  ]);
  const [subjects, setSubjects] = useState('');
  const [targetDimensi, setTargetDimensi] = useState<DimensiProfilLulusan[]>([]);
  const [tujuanPembelajaran, setTujuanPembelajaran] = useState('');
  const [praktikPedagogis, setPraktikPedagogis] = useState('');
  const [lingkunganBelajar, setLingkunganBelajar] = useState('');
  const [kemitraanPembelajaran, setKemitraanPembelajaran] = useState('');
  const [pemanfaatanDigital, setPemanfaatanDigital] = useState('');
  const [kegiatan, setKegiatan] = useState('');
  const [asesmenFormatif, setAsesmenFormatif] = useState('');
  const [asesmenSumatif, setAsesmenSumatif] = useState('');
  const [rubrikItems, setRubrikItems] = useState<KokurikulerRubricRow[]>([]);
  const [pelaporanRapor, setPelaporanRapor] = useState('');
  const [evaluasiTindakLanjut, setEvaluasiTindakLanjut] = useState('');

  const [aiKokuLoading, setAiKokuLoading] = useState(false);
  const [aiKokuError, setAiKokuError] = useState('');
  const [aiKokuSuccess, setAiKokuSuccess] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');
  const [lastAiParamsSig, setLastAiParamsSig] = useState('');

  const selectedMod =
    db.kokurikuler.find((m) => m.id === selectedId) ?? db.kokurikuler[0] ?? null;

  const gradeLevelSuggestions = Array.from(
    new Set([
      db.profile.gradeLevel,
      ...getFilledTeachingGradeLevels(db.profile),
      ...getGradeLevelsForPhase(db.profile.phase),
    ].filter(Boolean)),
  );

  const resetFormForCreate = () => {
    setEditingId(null);
    setBentukKegiatan('Pembelajaran Kolaboratif Lintas Disiplin Ilmu');
    setTitle('');
    setTheme('Gaya Hidup Berkelanjutan');
    setCustomThemeMode(false);
    setGradeLevel(db.profile.gradeLevel);
    setSemester(db.profile.semester);
    setJp(36);
    setLokasiKegiatan('');
    setKebiasaan7Kaih(['Bangun Pagi', 'Berolahraga', 'Makan Sehat dan Bergizi']);
    setSubjects('');
    setTargetDimensi([]);
    setTujuanPembelajaran('');
    setPraktikPedagogis('');
    setLingkunganBelajar('');
    setKemitraanPembelajaran('');
    setPemanfaatanDigital('');
    setKegiatan('');
    setAsesmenFormatif('');
    setAsesmenSumatif('');
    setRubrikItems([]);
    setPelaporanRapor('');
    setEvaluasiTindakLanjut('');
    setAiKokuError('');
    setAiKokuSuccess('');
    setLastAiParamsSig('');
  };

  const openCreateForm = () => {
    if (showForm && !editingId) {
      setShowForm(false);
      return;
    }
    resetFormForCreate();
    setShowForm(true);
  };

  const openEditForm = (mod: KokurikulerModule) => {
    setEditingId(mod.id);
    setBentukKegiatan(mod.bentukKegiatan ?? 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu');
    setTitle(mod.title);
    setTheme(mod.theme);
    setCustomThemeMode(!TEMA_KOKURIKULER_INSPIRASI.includes(mod.theme));
    setGradeLevel(mod.gradeLevel || db.profile.gradeLevel);
    setSemester(mod.semester);
    setJp(mod.jpAllocation);
    setLokasiKegiatan(mod.lokasiKegiatan || 'Lingkungan Sekolah dan Ruang Kelas');
    setKebiasaan7Kaih(
      mod.kebiasaan7Kaih?.length
        ? mod.kebiasaan7Kaih
        : ['Bangun Pagi', 'Berolahraga', 'Makan Sehat dan Bergizi'],
    );
    setSubjects(mod.crossSubjects.join(', '));
    setTargetDimensi(
      mod.targetDimensi.length > 0 ? mod.targetDimensi : ['Penalaran Kritis', 'Kolaborasi'],
    );
    setTujuanPembelajaran(mod.tujuanPembelajaran || '');
    setPraktikPedagogis(mod.praktikPedagogis || '');
    setLingkunganBelajar(mod.lingkunganBelajar || '');
    setKemitraanPembelajaran(mod.kemitraanPembelajaran || '');
    setPemanfaatanDigital(mod.pemanfaatanDigital || '');
    setKegiatan(
      mod.kegiatan ||
        (mod.stages
          ? `1. [Memahami - Orientasi] ${mod.stages.orientasi}\n2. [Memahami & Mengaplikasi - Kontekstualisasi] ${mod.stages.kontekstualisasi}\n3. [Mengaplikasi - Aksi Nyata] ${mod.stages.aksiNyata}\n4. [Merefleksi] ${mod.stages.refleksi}`
          : ''),
    );
    setAsesmenFormatif(
      mod.asesmenFormatif ||
        'Teknik observasi selama kegiatan berlangsung dengan instrumen catatan anekdotal atau daftar centang (checklist).',
    );
    setAsesmenSumatif(
      mod.asesmenSumatif ||
        mod.assessmentRubric ||
        'Penilaian kinerja menggunakan rubrik 4 predikat resmi (Sangat Baik, Baik, Cukup, Kurang).',
    );
    setRubrikItems(
      mod.rubrikItems?.length
        ? mod.rubrikItems
        : buildDefaultRubrikRows(mod.targetDimensi),
    );
    setPelaporanRapor(mod.pelaporanRapor || '');
    setEvaluasiTindakLanjut(mod.evaluasiTindakLanjut || '');
    setAiKokuError('');
    setAiKokuSuccess('');
    setShowForm(true);
  };

  const toggleDimensi = (dim: DimensiProfilLulusan) => {
    setTargetDimensi((prev) =>
      prev.includes(dim) ? prev.filter((item) => item !== dim) : [...prev, dim],
    );
  };

  const toggleKaih = (item: Kebiasaan7Kaih) => {
    setKebiasaan7Kaih((prev) =>
      prev.includes(item) ? prev.filter((k) => k !== item) : [...prev, item],
    );
  };

  const updateRubricRow = (
    idx: number,
    field: keyof KokurikulerRubricRow,
    value: string,
  ) => {
    setRubrikItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    );
  };

  const handleAddRubricRow = () => {
    const dim = targetDimensi[rubrikItems.length % Math.max(1, targetDimensi.length)] || 'Kolaborasi';
    setRubrikItems((prev) => [
      ...prev,
      ...buildDefaultRubrikRows([dim]),
    ]);
  };

  const handleRemoveRubricRow = (idx: number) => {
    setRubrikItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGenerateAiKoku = async () => {
    setAiKokuLoading(true);
    setAiKokuError('');
    setAiKokuSuccess('');
    const currentParamsSig = JSON.stringify({
      bentukKegiatan,
      theme: theme.trim(),
      gradeLevel: gradeLevel.trim(),
      semester,
      jp,
      kebiasaan7Kaih: bentukKegiatan === 'Gerakan 7KAIH' ? kebiasaan7Kaih : [],
    });
    const isRegeneratingChangedParams =
      Boolean(lastAiParamsSig) && lastAiParamsSig !== currentParamsSig;

    try {
      const res = await requestAiGeneration<{
        title: string;
        lokasiKegiatan?: string;
        crossSubjects: string;
        targetDimensi?: string[];
        tujuanPembelajaran: string;
        praktikPedagogis: string;
        lingkunganBelajar: string;
        kemitraanPembelajaran: string;
        pemanfaatanDigital: string;
        kegiatan: string;
        asesmenFormatif: string;
        asesmenSumatif: string;
        rubrikItems?: Array<{
          dimensi: string;
          aspekDinilai: string;
          sangatBaik: string;
          baik: string;
          cukup: string;
          kurang: string;
        }>;
        pelaporanRapor?: string;
        evaluasiTindakLanjut?: string;
      }>('kokurikuler', {
        subject: db.profile.subject,
        gradeLevel,
        phase: db.profile.phase,
        semester,
        jpAllocation: jp,
        bentukKegiatan,
        theme,
        kebiasaan7Kaih: bentukKegiatan === 'Gerakan 7KAIH' ? kebiasaan7Kaih : undefined,
        titleHint: isRegeneratingChangedParams ? undefined : title.trim() || undefined,
        lokasiHint: isRegeneratingChangedParams ? undefined : lokasiKegiatan.trim() || undefined,
        crossSubjectsHint: isRegeneratingChangedParams ? undefined : subjects.trim() || undefined,
        targetDimensiHint:
          isRegeneratingChangedParams || targetDimensi.length === 0
            ? undefined
            : targetDimensi,
      });

      if (res.title) setTitle(res.title);
      if (res.lokasiKegiatan) setLokasiKegiatan(res.lokasiKegiatan);
      if (res.crossSubjects) setSubjects(res.crossSubjects);

      let matchedDims: DimensiProfilLulusan[] = [];
      if (Array.isArray(res.targetDimensi) && res.targetDimensi.length > 0) {
        matchedDims = res.targetDimensi
          .map((item): DimensiProfilLulusan | undefined => {
            const lower = item.toLowerCase();
            if (lower.includes('iman') || lower.includes('takwa')) {
              return 'Keimanan & Ketakwaan';
            }
            if (lower.includes('warga') || lower.includes('kebinekaan')) {
              return 'Kewargaan';
            }
            if (lower.includes('nalar') || lower.includes('kritis')) {
              return 'Penalaran Kritis';
            }
            if (lower.includes('kreatif') || lower.includes('kreativitas')) {
              return 'Kreativitas';
            }
            if (lower.includes('kolab') || lower.includes('gotong')) {
              return 'Kolaborasi';
            }
            if (lower.includes('mandiri')) {
              return 'Kemandirian';
            }
            if (lower.includes('sehat')) {
              return 'Kesehatan';
            }
            if (lower.includes('komunikasi')) {
              return 'Komunikasi';
            }
            return DIMENSI_PROFIL_LULUSAN.find(
              (d) => d.toLowerCase() === lower || lower.includes(d.toLowerCase()),
            );
          })
          .filter((d): d is DimensiProfilLulusan => Boolean(d));
      }

      if (matchedDims.length > 0) {
        matchedDims = Array.from(new Set(matchedDims));
        setTargetDimensi(matchedDims);
      } else if (targetDimensi.length === 0) {
        matchedDims = ['Penalaran Kritis', 'Kolaborasi', 'Kreativitas'];
        setTargetDimensi(matchedDims);
      }

      if (res.tujuanPembelajaran) setTujuanPembelajaran(res.tujuanPembelajaran);
      if (res.praktikPedagogis) setPraktikPedagogis(res.praktikPedagogis);
      if (res.lingkunganBelajar) setLingkunganBelajar(res.lingkunganBelajar);
      if (res.kemitraanPembelajaran) setKemitraanPembelajaran(res.kemitraanPembelajaran);
      if (res.pemanfaatanDigital) setPemanfaatanDigital(res.pemanfaatanDigital);
      if (res.kegiatan) setKegiatan(res.kegiatan);
      if (res.asesmenFormatif) setAsesmenFormatif(res.asesmenFormatif);
      if (res.asesmenSumatif) setAsesmenSumatif(res.asesmenSumatif);

      if (Array.isArray(res.rubrikItems) && res.rubrikItems.length > 0) {
        setRubrikItems(
          res.rubrikItems.map((row, idx) => ({
            id: `rub-ai-${Date.now()}-${idx}`,
            dimensi: row.dimensi,
            aspekDinilai: row.aspekDinilai,
            sangatBaik: row.sangatBaik,
            baik: row.baik,
            cukup: row.cukup,
            kurang: row.kurang,
          })),
        );
      } else if (matchedDims.length > 0) {
        setRubrikItems(buildDefaultRubrikRows(matchedDims));
      }

      if (res.pelaporanRapor) setPelaporanRapor(res.pelaporanRapor);
      if (res.evaluasiTindakLanjut) setEvaluasiTindakLanjut(res.evaluasiTindakLanjut);

      setLastAiParamsSig(currentParamsSig);
      setAiKokuSuccess(
        'Judul Kegiatan, Lokasi, Mata Pelajaran Terkait, Dimensi Profil Lulusan, serta seluruh komponen A–H dan rubrik berhasil diisi otomatis oleh AI.',
      );
    } catch (err) {
      setAiKokuError(
        err instanceof Error ? err.message : 'Gagal menghasilkan modul kokurikuler AI.',
      );
    } finally {
      setAiKokuLoading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const dims: DimensiProfilLulusan[] =
      targetDimensi.length > 0 ? targetDimensi : ['Penalaran Kritis', 'Kolaborasi'];
    const parsedSubjects = subjects
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const mod: KokurikulerModule = {
      id: editingId || `koku-${Date.now()}`,
      title: title.trim(),
      bentukKegiatan,
      theme: theme.trim() || 'Gaya Hidup Berkelanjutan',
      gradeLevel: gradeLevel.trim() || db.profile.gradeLevel,
      semester,
      jpAllocation: Math.max(1, Number(jp) || 16),
      lokasiKegiatan: lokasiKegiatan.trim() || 'Lingkungan Sekolah dan Ruang Kelas',
      kebiasaan7Kaih: bentukKegiatan === 'Gerakan 7KAIH' ? kebiasaan7Kaih : undefined,
      targetDimensi: dims,
      crossSubjects: parsedSubjects.length > 0 ? parsedSubjects : [db.profile.subject],
      tujuanPembelajaran:
        tujuanPembelajaran.trim() ||
        `Murid mampu menguatkan dimensi ${dims.map(formatDimensiLabel).join(', ')} melalui kegiatan kontekstual bertema ${theme.trim()}.`,
      praktikPedagogis:
        praktikPedagogis.trim() ||
        'Pembelajaran Berbasis Proyek (PjBL), Inkuiri Kontekstual, Observasi Lapangan, dan Unjuk Karya.',
      lingkunganBelajar:
        lingkunganBelajar.trim() ||
        'Lingkungan kelas dan area sekolah/komunitas yang aman, terbuka, inklusif, serta mendukung kolaborasi.',
      kemitraanPembelajaran:
        kemitraanPembelajaran.trim() ||
        'Catur Pusat Pendidikan: (1) Satuan Pendidikan: kolaborasi antar-guru; (2) Keluarga: dukungan orang tua/wali; (3) Masyarakat: mitra/komunitas sekitar; (4) Media: dokumentasi & publikasi sekolah.',
      pemanfaatanDigital:
        pemanfaatanDigital.trim() ||
        'Perangkat presentasi/infografis digital, dokumentasi foto/video kegiatan, serta instrumen refleksi daring.',
      kegiatan:
        kegiatan.trim() ||
        '1. [Memahami] Pengenalan tema dan eksplorasi isu nyata.\n2. [Mengaplikasi] Pelaksanaan aksi kolaboratif lintas disiplin / pembiasaan terstruktur.\n3. [Merefleksi] Unjuk karya, evaluasi diri, dan komitmen tindak lanjut.',
      asesmenFormatif:
        asesmenFormatif.trim() ||
        'Teknik observasi proses dengan catatan anekdotal dan daftar centang (checklist) keaktifan murid.',
      asesmenSumatif:
        asesmenSumatif.trim() ||
        'Penilaian kinerja menggunakan rubrik 4 predikat resmi (Sangat Baik, Baik, Cukup, Kurang).',
      rubrikItems:
        rubrikItems.length > 0 ? rubrikItems : buildDefaultRubrikRows(dims),
      pelaporanRapor:
        pelaporanRapor.trim() ||
        `Ananda menunjukkan capaian Baik hingga Sangat Baik pada dimensi ${dims.slice(0, 2).map(formatDimensiLabel).join(' dan ')} dalam kegiatan ${title.trim()}.`,
      evaluasiTindakLanjut:
        evaluasiTindakLanjut.trim() ||
        'Evaluasi Input–Proses–Keluaran–Hasil (IPOO) untuk meninjau kesiapan sarana, keterlibatan mitra Catur Pusat Pendidikan, kualitas aksi, dan dampak pembiasaan murid.',
      assessmentRubric:
        asesmenSumatif.trim() ||
        'Asesmen formatif (observasi catatan anekdotal/checklist) dan sumatif rubrik 4 predikat (Sangat Baik, Baik, Cukup, Kurang).',
    };

    onUpdate((prev) => {
      if (editingId) {
        return {
          ...prev,
          kokurikuler: prev.kokurikuler.map((m) => (m.id === editingId ? mod : m)),
        };
      }
      return { ...prev, kokurikuler: [mod, ...prev.kokurikuler] };
    });
    setSelectedId(mod.id);
    setShowForm(false);
    setEditingId(null);
  };

  const handleDownloadWord = () => {
    if (!selectedMod) return;
    exportActiveDocumentToWord(
      `Perencanaan Kokurikuler - ${selectedMod.title}`,
      db.profile,
    );
    setDownloadNotice(
      `Dokumen Word (.doc) "${selectedMod.title}" berhasil diunduh.`,
    );
  };

  const handleDownloadPdf = () => {
    if (!selectedMod) return;
    exportActiveDocumentToPdf(
      `Perencanaan Kokurikuler - ${selectedMod.title}`,
      db.profile,
    );
    setDownloadNotice(
      `Dokumen PDF "${selectedMod.title}" berhasil diunduh.`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Penguatan 8 Dimensi Profil Lulusan · BSKAP Kemendikdasmen 2025
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Modul Perencanaan Kokurikuler
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            {showForm && !editingId ? 'Tutup Form' : 'Tambah Modul Kokurikuler'}
          </button>
          {selectedMod && (
            <>
              <button
                type="button"
                onClick={handleDownloadWord}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
              >
                <FileText className="h-4 w-4" />
                Download Word (.doc)
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() =>
              triggerPrint(
                selectedMod
                  ? `Perencanaan Kokurikuler - ${selectedMod.title}`
                  : 'Perencanaan Kokurikuler',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* Banner Panduan Resmi Kokurikuler Kemendikdasmen 2025 */}
      <div className="no-print rounded-lg border border-slate-200 bg-white px-4 py-3 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <BookMarked className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Struktur Resmi Mengacu Panduan Kokurikuler BSKAP Kemendikdasmen (2025)
              </p>
              <p className="text-[11px] text-slate-500">
                3 Bentuk Kegiatan (Kolaboratif Lintas Disiplin · Gerakan 7KAIH · Cara Lainnya) · 8
                Komponen A–H · Kemitraan Catur Pusat Pendidikan · Asesmen Formatif &amp; Rubrik
                Sumatif (SB/B/C/K).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowJpTable((v) => !v)}
              className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              {showJpTable ? 'Tutup Acuan JP' : 'Acuan JP Resmi/Tahun'}
            </button>
            <a
              href="/assets/aistudio/Kokurikuler_340d1fc4.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka Panduan Kokurikuler PDF
            </a>
          </div>
        </div>

        {showJpTable && (
          <div className="border-t border-slate-100 pt-2.5">
            <p className="text-[11px] font-semibold text-slate-700 mb-1.5">
              Alokasi Waktu Kokurikuler Resmi per Tahun (Panduan BSKAP 2025, hal. 35–37):
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 text-[11px] text-slate-600">
              {ALOKASI_JP_RESMI_LIST.map((item) => (
                <div
                  key={item}
                  className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {downloadNotice && (
        <p className="no-print rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
          {downloadNotice}
        </p>
      )}

      {/* Form Penyusunan / Sunting Modul Kokurikuler */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-lg border border-slate-200 bg-white p-6 space-y-6 no-print"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId
                ? 'Perbarui Modul Perencanaan Kokurikuler'
                : 'Susun Modul Perencanaan Kokurikuler Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Pilih Bentuk Kegiatan, Tema, Kelas, dan Alokasi JP terlebih dahulu, lalu klik Generate
              AI untuk menyusun otomatis komponen A–H, rubrik SB/B/C/K, dan evaluasi.
            </p>
          </div>

          {aiKokuError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {aiKokuError}
            </p>
          )}
          {aiKokuSuccess && (
            <p className="rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs text-teal-900">
              {aiKokuSuccess}
            </p>
          )}

          {/* Langkah 1: Parameter Pilihan Utama + Tombol Generate AI */}
          <div className="rounded-lg border border-teal-200 bg-teal-50/30 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-teal-900">
                  Langkah 1 · Pilih Bentuk Kegiatan, Tema, Kelas, Semester &amp; JP
                </h3>
                <p className="text-[11px] text-slate-600">
                  Setelah menentukan parameter di bawah, klik Generate AI untuk mengisi otomatis
                  Judul, Lokasi, Mata Pelajaran Terkait, Dimensi Profil Lulusan, dan seluruh
                  komponen A–H.
                </p>
              </div>
              <AiGenerateButton
                label="Generate AI Modul Kokurikuler"
                loading={aiKokuLoading}
                onClick={handleGenerateAiKoku}
                size="sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Bentuk Kegiatan Kokurikuler (3 Pilihan Resmi)
              </label>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                {BENTUK_KOKURIKULER_OPTIONS.map((opt) => {
                  const active = bentukKegiatan === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBentukKegiatan(opt.value)}
                      className={`rounded-md border p-3 text-left transition-colors ${
                        active
                          ? 'border-teal-700 bg-white ring-1 ring-teal-700'
                          : 'border-slate-200 bg-white/80 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900">{opt.label}</p>
                      <p className="mt-1 text-[11px] text-slate-500 leading-snug">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {bentukKegiatan === 'Gerakan 7KAIH' && (
              <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2">
                <label className="block text-xs font-semibold text-slate-800">
                  Pilih Fokus 7 Kebiasaan Anak Indonesia Hebat (7KAIH)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {TUJUH_KAIH_OPTIONS.map((item) => {
                    const active = kebiasaan7Kaih.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleKaih(item)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                          active
                            ? 'border-teal-700 bg-teal-50 text-teal-800'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="md:col-span-2 space-y-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tema Kegiatan
                  </label>
                  <select
                    value={customThemeMode ? '__custom__' : theme}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setCustomThemeMode(true);
                        if (TEMA_KOKURIKULER_INSPIRASI.includes(theme)) {
                          setTheme('');
                        }
                      } else {
                        setCustomThemeMode(false);
                        setTheme(e.target.value);
                      }
                    }}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    {TEMA_KOKURIKULER_INSPIRASI.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    <option value="__custom__">+ Tema Kontekstual Lainnya (Tulis Sendiri)</option>
                  </select>
                </div>
                {customThemeMode && (
                  <input
                    type="text"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    placeholder="Ketik tema kegiatan kokurikuler..."
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
                <input
                  type="text"
                  list="koku-grade-list"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  placeholder="Pilih / ketik kelas"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
                <datalist id="koku-grade-list">
                  {gradeLevelSuggestions.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value as Semester)}
                    className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">JP</label>
                  <input
                    type="number"
                    min={2}
                    value={jp}
                    onChange={(e) => setJp(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Langkah 2: Isian yang Diisi Otomatis AI (atau Disunting Manual) */}
          <div className="space-y-4 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Langkah 2 · Identitas &amp; Komponen A–H (Otomatis Terisi AI Setelah Generate)
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  1. Judul / Nama Kegiatan Kokurikuler
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Akan diisi otomatis oleh AI (atau ketik judul sendiri)..."
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  2. Lokasi Kegiatan
                </label>
                <input
                  type="text"
                  value={lokasiKegiatan}
                  onChange={(e) => setLokasiKegiatan(e.target.value)}
                  placeholder="Akan diisi otomatis oleh AI (atau ketik lokasi)..."
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  3. Mata Pelajaran Terkait (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={subjects}
                  onChange={(e) => setSubjects(e.target.value)}
                  placeholder="Akan diisi otomatis oleh AI sesuai bentuk & tema..."
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* A. Dimensi Profil Lulusan */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <label className="block text-xs font-semibold text-slate-900">
              4. A. Dimensi Profil Lulusan (8 Dimensi — Otomatis Dipilih AI atau Klik Manual)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DIMENSI_PROFIL_LULUSAN.map((dim) => {
                const active = targetDimensi.includes(dim);
                return (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => toggleDimensi(dim)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-teal-700 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {formatDimensiLabel(dim)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* B–F Komponen Perencanaan */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-100 pt-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                B. Tujuan Pembelajaran (Kompetensi Dimensi Profil Lulusan + Konten Tema)
              </label>
              <textarea
                rows={2}
                value={tujuanPembelajaran}
                onChange={(e) => setTujuanPembelajaran(e.target.value)}
                placeholder="Rumusan tujuan pembelajaran terintegrasi dimensi profil lulusan dan isu/tema kegiatan..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                C. Praktik Pedagogis
              </label>
              <textarea
                rows={2}
                value={praktikPedagogis}
                onChange={(e) => setPraktikPedagogis(e.target.value)}
                placeholder="Model/metode aktif: PjBL, Inkuiri, Observasi Lapangan, Pembelajaran Kontekstual, Unjuk Karya..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                D. Lingkungan Belajar
              </label>
              <textarea
                rows={2}
                value={lingkunganBelajar}
                onChange={(e) => setLingkunganBelajar(e.target.value)}
                placeholder="Pengaturan lingkungan fisik, sosial, psikologis, dan budaya belajar yang aman, inklusif, serta terbuka..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                E. Kemitraan Pembelajaran (Catur Pusat Pendidikan)
              </label>
              <textarea
                rows={3}
                value={kemitraanPembelajaran}
                onChange={(e) => setKemitraanPembelajaran(e.target.value)}
                placeholder="Satuan Pendidikan (lintas guru), Keluarga (orang tua/wali), Masyarakat (komunitas/tokoh/DUDIKA/puskesmas), dan Media..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                F. Pemanfaatan Digital
              </label>
              <textarea
                rows={3}
                value={pemanfaatanDigital}
                onChange={(e) => setPemanfaatanDigital(e.target.value)}
                placeholder="Laptop, proyektor, video edukasi, Canva/PowerPoint, dokumentasi, publikasi, dan asesmen digital..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* G. Kegiatan */}
          <div className="border-t border-slate-100 pt-4 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-900">
              G. Kegiatan (Langkah Beralur: Memahami · Mengaplikasi · Merefleksi)
            </label>
            <textarea
              rows={5}
              value={kegiatan}
              onChange={(e) => setKegiatan(e.target.value)}
              placeholder={'1. [Memahami] ...\n2. [Mengaplikasi] ...\n3. [Merefleksi] ...'}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          {/* H. Asesmen & Tabel Rubrik 4 Predikat (SB/B/C/K) */}
          <div className="border-t border-slate-100 pt-4 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
              H. Asesmen (Formatif &amp; Sumatif Rubrik 4 Predikat: SB · B · C · K)
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Asesmen Formatif (Teknik Observasi: Catatan Anekdotal / Checklist / Jurnal)
                </label>
                <textarea
                  rows={2}
                  value={asesmenFormatif}
                  onChange={(e) => setAsesmenFormatif(e.target.value)}
                  placeholder="Observasi perkembangan murid selama kegiatan menggunakan catatan anekdotal atau checklist..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Asesmen Sumatif (Penilaian Kinerja / Produk)
                </label>
                <textarea
                  rows={2}
                  value={asesmenSumatif}
                  onChange={(e) => setAsesmenSumatif(e.target.value)}
                  placeholder="Penilaian kinerja/produk akhir mengacu rubrik 4 predikat (Sangat Baik, Baik, Cukup, Kurang)..."
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-800">
                  Tabel Rubrik Penilaian Kinerja (Sangat Baik · Baik · Cukup · Kurang)
                </p>
                <button
                  type="button"
                  onClick={handleAddRubricRow}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris Rubrik
                </button>
              </div>
              <div className="space-y-2">
                {rubrikItems.map((row, idx) => (
                  <div
                    key={row.id}
                    className="rounded-md border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={row.dimensi}
                          onChange={(e) => updateRubricRow(idx, 'dimensi', e.target.value)}
                          placeholder="Dimensi Profil Lulusan"
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                        />
                        <input
                          type="text"
                          value={row.aspekDinilai}
                          onChange={(e) => updateRubricRow(idx, 'aspekDinilai', e.target.value)}
                          placeholder="Aspek yang Dinilai"
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      {rubrikItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRubricRow(idx)}
                          className="text-slate-400 hover:text-red-600"
                          title="Hapus baris rubrik"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                      <div>
                        <label className="block text-[11px] font-medium text-teal-800 mb-0.5">
                          Sangat Baik (SB)
                        </label>
                        <textarea
                          rows={2}
                          value={row.sangatBaik}
                          onChange={(e) => updateRubricRow(idx, 'sangatBaik', e.target.value)}
                          className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                          Baik (B)
                        </label>
                        <textarea
                          rows={2}
                          value={row.baik}
                          onChange={(e) => updateRubricRow(idx, 'baik', e.target.value)}
                          className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-amber-800 mb-0.5">
                          Cukup (C)
                        </label>
                        <textarea
                          rows={2}
                          value={row.cukup}
                          onChange={(e) => updateRubricRow(idx, 'cukup', e.target.value)}
                          className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-red-700 mb-0.5">
                          Kurang (K)
                        </label>
                        <textarea
                          rows={2}
                          value={row.kurang}
                          onChange={(e) => updateRubricRow(idx, 'kurang', e.target.value)}
                          className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Pelaporan Rapor & Evaluasi IPOO */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 border-t border-slate-100 pt-4">
            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                Contoh Narasi Pelaporan Rapor Kokurikuler
              </label>
              <textarea
                rows={2}
                value={pelaporanRapor}
                onChange={(e) => setPelaporanRapor(e.target.value)}
                placeholder="Deskripsi ringkas, positif, dan edukatif pencapaian dimensi profil lulusan..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-1">
                Evaluasi Program (Input · Proses · Keluaran · Hasil) &amp; Tindak Lanjut
              </label>
              <textarea
                rows={2}
                value={evaluasiTindakLanjut}
                onChange={(e) => setEvaluasiTindakLanjut(e.target.value)}
                placeholder="Rencana evaluasi keterlaksanaan Input, Process, Output, Outcome dan perbaikan berkala..."
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Modul Kokurikuler'}
            </button>
          </div>
        </form>
      )}

      {/* Pemilih Daftar Modul Kokurikuler */}
      {db.kokurikuler.length > 0 && (
        <div className="no-print space-y-2">
          <p className="text-xs font-medium text-slate-500">
            Pilih Modul Kokurikuler untuk Pratinjau, Sunting, atau Unduh ({db.kokurikuler.length}{' '}
            modul):
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {db.kokurikuler.map((mod) => {
              const active = selectedMod?.id === mod.id;
              return (
                <div
                  key={mod.id}
                  className={`flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(mod.id)}
                    className="min-w-0 flex-1 text-left space-y-0.5"
                  >
                    <p className="text-[11px] font-medium text-teal-700 truncate">
                      {mod.bentukKegiatan || 'Kolaboratif Lintas Disiplin'} · {mod.jpAllocation} JP
                    </p>
                    <p className="text-xs font-semibold text-slate-900 line-clamp-1">
                      {mod.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Tema: {mod.theme} · Sem. {mod.semester}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(mod)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
                      title="Sunting modul"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdate((prev) => ({
                          ...prev,
                          kokurikuler: prev.kokurikuler.filter((m) => m.id !== mod.id),
                        }));
                        if (selectedId === mod.id) {
                          setSelectedId('');
                        }
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Hapus modul"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dokumen Resmi PERENCANAAN KOKURIKULER (.print-container) */}
      {selectedMod ? (
        <article className="print-container rounded-lg border border-slate-200 bg-white p-8 space-y-6">
          {/* Kop & Identitas Dokumen */}
          <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              {db.profile.schoolName} · {db.profile.address}
            </p>
            <h2 className="text-xl font-bold text-slate-900">PERENCANAAN KOKURIKULER</h2>
            <p className="text-sm font-semibold text-teal-900">{selectedMod.title}</p>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
              Identitas Kegiatan
            </h3>
            <dl className="grid grid-cols-1 gap-2.5 text-sm md:grid-cols-4">
              <dt className="font-medium text-slate-600">Nama Satuan Pendidikan</dt>
              <dd className="md:col-span-3 text-slate-800">{db.profile.schoolName}</dd>

              <dt className="font-medium text-slate-600">Kelas / Fase / Semester</dt>
              <dd className="md:col-span-3 text-slate-800">
                {selectedMod.gradeLevel || db.profile.gradeLevel} ({db.profile.phase}) · Semester{' '}
                {selectedMod.semester} {db.profile.academicYear}
              </dd>

              <dt className="font-medium text-slate-600">Bentuk Kokurikuler</dt>
              <dd className="md:col-span-3 font-medium text-slate-900">
                {selectedMod.bentukKegiatan || 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu'}
              </dd>

              <dt className="font-medium text-slate-600">Tema Kegiatan</dt>
              <dd className="md:col-span-3 text-slate-800">{selectedMod.theme}</dd>

              <dt className="font-medium text-slate-600">Alokasi Waktu</dt>
              <dd className="md:col-span-3 font-mono text-slate-800">
                {selectedMod.jpAllocation} JP
              </dd>

              <dt className="font-medium text-slate-600">Lokasi Kegiatan</dt>
              <dd className="md:col-span-3 text-slate-800">
                {selectedMod.lokasiKegiatan || 'Lingkungan Satuan Pendidikan dan Ruang Kelas'}
              </dd>

              <dt className="font-medium text-slate-600">Mata Pelajaran Terkait</dt>
              <dd className="md:col-span-3 text-slate-800">
                {selectedMod.crossSubjects.join(', ') || db.profile.subject}
              </dd>

              {selectedMod.bentukKegiatan === 'Gerakan 7KAIH' &&
                selectedMod.kebiasaan7Kaih &&
                selectedMod.kebiasaan7Kaih.length > 0 && (
                  <>
                    <dt className="font-medium text-slate-600">Fokus Kebiasaan 7KAIH</dt>
                    <dd className="md:col-span-3 text-teal-800 font-medium">
                      {selectedMod.kebiasaan7Kaih.join(' · ')}
                    </dd>
                  </>
                )}
            </dl>
          </section>

          {/* Komponen A–F */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
              Komponen Perencanaan (A – F)
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-sm md:grid-cols-4">
              <dt className="font-medium text-slate-600">A. Dimensi Profil Lulusan</dt>
              <dd className="md:col-span-3 font-medium text-teal-800">
                {selectedMod.targetDimensi.map(formatDimensiLabel).join(' · ')}
              </dd>

              <dt className="font-medium text-slate-600">B. Tujuan Pembelajaran</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.tujuanPembelajaran ||
                  `Murid menguatkan dimensi ${selectedMod.targetDimensi.map(formatDimensiLabel).join(', ')} melalui tema ${selectedMod.theme}.`}
              </dd>

              <dt className="font-medium text-slate-600">C. Praktik Pedagogis</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.praktikPedagogis ||
                  'Pembelajaran Berbasis Proyek (PjBL), Inkuiri Kontekstual, dan Unjuk Karya.'}
              </dd>

              <dt className="font-medium text-slate-600">D. Lingkungan Belajar</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.lingkunganBelajar ||
                  'Lingkungan fisik dan sosial budaya belajar yang aman, terbuka, dan inklusif.'}
              </dd>

              <dt className="font-medium text-slate-600">E. Kemitraan Pembelajaran</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.kemitraanPembelajaran ||
                  'Kolaborasi Catur Pusat Pendidikan (Satuan Pendidikan, Keluarga, Masyarakat, dan Media).'}
              </dd>

              <dt className="font-medium text-slate-600">F. Pemanfaatan Digital</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.pemanfaatanDigital ||
                  'Media presentasi, dokumentasi foto/video, dan instrumen refleksi digital.'}
              </dd>
            </dl>
          </section>

          {/* G. Kegiatan */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
              G. Kegiatan (Alur Memahami · Mengaplikasi · Merefleksi)
            </h3>
            {selectedMod.kegiatan ? (
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {selectedMod.kegiatan}
              </p>
            ) : selectedMod.stages ? (
              <div className="space-y-1.5 text-sm text-slate-800">
                <p>1. [Orientasi / Memahami] {selectedMod.stages.orientasi}</p>
                <p>2. [Kontekstualisasi] {selectedMod.stages.kontekstualisasi}</p>
                <p>3. [Aksi Nyata / Mengaplikasi] {selectedMod.stages.aksiNyata}</p>
                <p>4. [Refleksi / Merefleksi] {selectedMod.stages.refleksi}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-600">-</p>
            )}
          </section>

          {/* H. Asesmen */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
              H. Asesmen Kokurikuler
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-sm md:grid-cols-4">
              <dt className="font-medium text-slate-600">Asesmen Formatif</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.asesmenFormatif ||
                  'Observasi berkala dengan catatan anekdotal dan daftar centang (checklist) keaktifan murid.'}
              </dd>

              <dt className="font-medium text-slate-600">Asesmen Sumatif</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.asesmenSumatif ||
                  selectedMod.assessmentRubric ||
                  'Penilaian kinerja menggunakan rubrik 4 predikat resmi (Sangat Baik, Baik, Cukup, Kurang).'}
              </dd>
            </dl>

            {/* Tabel Rubrik Resmi 4 Predikat (SB/B/C/K) */}
            {(selectedMod.rubrikItems?.length ?? 0) > 0 && (
              <div className="overflow-x-auto pt-1">
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900">
                      <th className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                        Dimensi Profil Lulusan
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                        Aspek yang Dinilai
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                        Sangat Baik (SB)
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                        Baik (B)
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                        Cukup (C)
                      </th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                        Kurang (K)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedMod.rubrikItems!.map((row) => (
                      <tr key={row.id} className="align-top">
                        <td className="border border-slate-300 px-2.5 py-2 font-semibold text-slate-900">
                          {formatDimensiLabel(row.dimensi)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-slate-800">
                          {row.aspekDinilai}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-slate-700">
                          {row.sangatBaik}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-slate-700">
                          {row.baik}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-slate-700">
                          {row.cukup}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-slate-700">
                          {row.kurang}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Pelaporan Rapor & Evaluasi IPOO */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
              Pelaporan Hasil &amp; Evaluasi Program (Input · Proses · Keluaran · Hasil)
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-sm md:grid-cols-4">
              <dt className="font-medium text-slate-600">Contoh Deskripsi Rapor</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.pelaporanRapor ||
                  `Ananda menunjukkan capaian Baik pada dimensi ${selectedMod.targetDimensi.slice(0, 2).map(formatDimensiLabel).join(' dan ')} dalam kegiatan ${selectedMod.title}.`}
              </dd>

              <dt className="font-medium text-slate-600">Evaluasi &amp; Tindak Lanjut</dt>
              <dd className="md:col-span-3 text-slate-800 whitespace-pre-line">
                {selectedMod.evaluasiTindakLanjut ||
                  'Evaluasi model Masukan (Input), Proses (Process), Keluaran (Output), dan Hasil (Outcome) dilaksanakan bersama tim fasilitator untuk perbaikan program semester berikutnya.'}
              </dd>
            </dl>
          </section>

          {/* Blok Tanda Tangan */}
          <div className="grid grid-cols-2 gap-8 pt-8 text-sm print-break-inside-avoid">
            <div className="space-y-12">
              <p className="text-slate-700">
                Mengetahui,
                <br />
                Kepala {db.profile.schoolName}
              </p>
              <div>
                <p className="font-semibold underline text-slate-900">
                  {db.profile.principalName}
                </p>
                <p className="font-mono text-xs text-slate-600">NIP. {db.profile.principalNip}</p>
              </div>
            </div>
            <div className="space-y-12 text-right">
              <p className="text-slate-700">Koordinator / Pembimbing Kokurikuler</p>
              <div>
                <p className="font-semibold underline text-slate-900">{db.profile.teacherName}</p>
                <p className="font-mono text-xs text-slate-600">NIP. {db.profile.teacherNip}</p>
              </div>
            </div>
          </div>
        </article>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Belum ada Modul Perencanaan Kokurikuler. Klik &ldquo;Tambah Modul Kokurikuler&rdquo; untuk
          menyusun atau menghasilkan modul dengan AI.
        </div>
      )}
    </div>
  );
}
