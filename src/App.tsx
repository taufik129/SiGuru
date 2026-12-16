import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Database,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  NotebookPen,
  Package,
  PhoneCall,
  Printer,
  RefreshCw,
  Scale,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { OverviewDashboard, type NavSectionId } from './components/OverviewDashboard.tsx';
import { PrintPreviewModal } from './components/PrintPreviewModal.tsx';
import { AssessmentPrepModule } from './components/modules/AssessmentPrepModule.tsx';
import { ClassExecutionModule } from './components/modules/ClassExecutionModule.tsx';
import { EvaluationReportModule } from './components/modules/EvaluationReportModule.tsx';
import { HomeroomModule } from './components/modules/HomeroomModule.tsx';
import { IdentityModule } from './components/modules/IdentityModule.tsx';
import { LearningAdminModule } from './components/modules/LearningAdminModule.tsx';
import { SettingsXamppModule } from './components/modules/SettingsXamppModule.tsx';
import { INITIAL_SCHOOL_DB } from './data/seedData.ts';
import type { SchoolDatabase } from './types.ts';
import { triggerPrint, type PrintEventDetail } from './utils/printHelper.ts';
import { getFilledTeachingClasses, normalizeSchoolDatabase } from './utils/profileHelpers.ts';

interface NavGroup {
  title: string;
  items: { id: NavSectionId; label: string; icon: typeof LayoutDashboard }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Utama',
    items: [
      { id: 'overview', label: 'Ikhtisar Terpadu', icon: LayoutDashboard },
      { id: 'identity', label: 'Identitas Sekolah & Guru', icon: Building2 },
    ],
  },
  {
    title: '1. Administrasi Pembelajaran',
    items: [
      { id: 'cp-tp-atp', label: 'CP, TP & Alur (ATP)', icon: BookOpen },
      { id: 'prota-promes', label: 'Prota & Promes', icon: CalendarDays },
      { id: 'rpp', label: 'RPP Mendalam', icon: FileText },
      { id: 'kokurikuler', label: 'Modul Kokurikuler', icon: Sparkles },
    ],
  },
  {
    title: '2. Pelaksanaan Kelas',
    items: [
      { id: 'journal', label: 'Jurnal Mengajar', icon: NotebookPen },
      { id: 'attendance', label: 'Presensi Siswa', icon: CheckSquare },
    ],
  },
  {
    title: '3. Penilaian & Evaluasi',
    items: [
      { id: 'kktp', label: 'KKTP / KBM', icon: Scale },
      { id: 'question-bank', label: 'Kisi-Kisi & Bank Soal', icon: ClipboardList },
      { id: 'gradebook', label: 'Daftar Nilai Siswa', icon: FileSpreadsheet },
      { id: 'analysis', label: 'Analisis Hasil Penilaian', icon: BarChart3 },
      { id: 'remedial', label: 'Remedial & Pengayaan', icon: RefreshCw },
      { id: 'report-card', label: 'Buku Rapor & Prestasi', icon: GraduationCap },
    ],
  },
  {
    title: '4. Wali Kelas & Server',
    items: [
      { id: 'students', label: 'Data Peserta Didik', icon: Users },
      { id: 'inventory', label: 'Inventaris Kelas', icon: Package },
      { id: 'monthly-attendance', label: 'Rekap Absensi Bulanan', icon: CalendarDays },
      { id: 'parent-logs', label: 'Koordinasi Orang Tua', icon: PhoneCall },
      { id: 'settings-xampp', label: 'Pengaturan & XAMPP', icon: Database },
    ],
  },
];

function findSectionMeta(id: NavSectionId): { group: string; label: string } {
  for (const g of NAV_GROUPS) {
    const found = g.items.find((i) => i.id === id);
    if (found) return { group: g.title, label: found.label };
  }
  return { group: 'Ringkasan', label: 'Ikhtisar Terpadu' };
}

const LOCAL_DB_KEY = 'siguru_terpadu_db_v1';
const LOCAL_SECTION_KEY = 'siguru_terpadu_active_section';
const VALID_SECTION_IDS = new Set<NavSectionId>(
  NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
);

function loadLocalDatabase(): SchoolDatabase | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SchoolDatabase;
    if (parsed && typeof parsed === 'object' && parsed.profile && Array.isArray(parsed.students)) {
      return normalizeSchoolDatabase(parsed);
    }
  } catch {
    // Ignore malformed local cache
  }
  return null;
}

function saveLocalDatabase(data: SchoolDatabase): void {
  try {
    window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function loadInitialSection(): NavSectionId {
  try {
    const saved = window.localStorage.getItem(LOCAL_SECTION_KEY) as NavSectionId | null;
    if (saved && VALID_SECTION_IDS.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'overview';
}

export default function App() {
  const initialLocalDbRef = useRef<SchoolDatabase | null | undefined>(undefined);
  if (initialLocalDbRef.current === undefined) {
    initialLocalDbRef.current = loadLocalDatabase();
  }

  const initialDb = initialLocalDbRef.current ?? INITIAL_SCHOOL_DB;
  const [db, setDb] = useState<SchoolDatabase>(initialDb);
  const [isLoading, setIsLoading] = useState<boolean>(!initialLocalDbRef.current);
  const [saveState, setSaveState] = useState<'Tersimpan' | 'Menyimpan...' | 'Tersimpan Lokal'>(
    'Tersimpan',
  );
  const [activeSection, setActiveSection] = useState<NavSectionId>(loadInitialSection);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [printModal, setPrintModal] = useState<{ open: boolean; title: string }>({
    open: false,
    title: 'Dokumen Administrasi Guru',
  });

  useEffect(() => {
    const onPrint = (ev: Event) => {
      const customEv = ev as CustomEvent<PrintEventDetail>;
      setPrintModal({
        open: true,
        title: customEv.detail?.title || 'Dokumen Administrasi Guru',
      });
    };
    window.addEventListener('siguru:print', onPrint);
    return () => window.removeEventListener('siguru:print', onPrint);
  }, []);

  const dbRef = useRef<SchoolDatabase>(initialDb);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSyncRef = useRef<boolean>(false);

  const flushToServer = (snapshot: SchoolDatabase, keepalive = false) => {
    pendingSyncRef.current = false;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
      keepalive,
    })
      .then((res) => {
        setSaveState(res.ok ? 'Tersimpan' : 'Tersimpan Lokal');
      })
      .catch(() => {
        setSaveState('Tersimpan Lokal');
      });
  };

  useEffect(() => {
    let active = true;
    fetch('/api/state', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Load failed'))))
      .then((serverRaw: SchoolDatabase) => {
        if (!active) return;
        if (serverRaw && serverRaw.profile && Array.isArray(serverRaw.students)) {
          const serverDb = normalizeSchoolDatabase(serverRaw);
          const localDb = loadLocalDatabase();
          const serverTs = typeof serverDb.lastModified === 'number' ? serverDb.lastModified : 0;
          const localTs = localDb && typeof localDb.lastModified === 'number' ? localDb.lastModified : 0;

          if (localDb && localTs > serverTs) {
            dbRef.current = localDb;
            setDb(localDb);
            flushToServer(localDb, false);
          } else if (!localDb || serverTs > localTs) {
            dbRef.current = serverDb;
            setDb(serverDb);
            saveLocalDatabase(serverDb);
          }
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSaveState('Tersimpan Lokal');
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const flushPending = () => {
      if (pendingSyncRef.current) {
        flushToServer(dbRef.current, true);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };
    window.addEventListener('pagehide', flushPending);
    window.addEventListener('beforeunload', flushPending);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushPending);
      window.removeEventListener('beforeunload', flushPending);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const persistDb = (nextDb: SchoolDatabase) => {
    saveLocalDatabase(nextDb);
    pendingSyncRef.current = true;
    setSaveState('Menyimpan...');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      flushToServer(dbRef.current, false);
    }, 120);
  };

  const handleUpdate = (updater: (prev: SchoolDatabase) => SchoolDatabase) => {
    const computed = updater(dbRef.current);
    const next: SchoolDatabase = {
      ...computed,
      lastModified: Date.now(),
    };
    dbRef.current = next;
    setDb(next);
    persistDb(next);
  };

  const handleResetAll = async () => {
    try {
      window.localStorage.removeItem('siguru_cp_inputs_v1');
    } catch {
      // Ignore
    }
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        const fresh = normalizeSchoolDatabase((await res.json()) as SchoolDatabase);
        dbRef.current = fresh;
        setDb(fresh);
        saveLocalDatabase(fresh);
        pendingSyncRef.current = false;
        setSaveState('Tersimpan');
        return;
      }
    } catch {
      // Fallback
    }
    const localFresh: SchoolDatabase = { ...INITIAL_SCHOOL_DB, lastModified: Date.now() };
    dbRef.current = localFresh;
    setDb(localFresh);
    saveLocalDatabase(localFresh);
    setSaveState('Tersimpan Lokal');
  };

  const handleRestoreAll = (nextDb: SchoolDatabase) => {
    const normalized = normalizeSchoolDatabase({
      ...nextDb,
      lastModified: Date.now(),
    });
    dbRef.current = normalized;
    setDb(normalized);
    saveLocalDatabase(normalized);
    flushToServer(normalized, false);
  };

  const meta = findSectionMeta(activeSection);

  const navigateTo = (id: NavSectionId) => {
    setActiveSection(id);
    try {
      window.localStorage.setItem(LOCAL_SECTION_KEY, id);
    } catch {
      // Ignore
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[268px] lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            SiGuru Terpadu
          </span>
          <p className="mt-0.5 text-xs text-slate-500 truncate">
            {db.profile.schoolName} ·{' '}
            {db.profile.homeroomClass
              ? `Wali ${db.profile.homeroomClass}`
              : `${getFilledTeachingClasses(db.profile).length} Kelas`}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold text-slate-400">{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          {db.profile.subject} · TA {db.profile.academicYear} · {saveState}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white border-r border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <span className="font-display text-base font-bold text-slate-900">
                SiGuru Terpadu
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1">
                  <p className="px-2.5 text-[11px] font-semibold text-slate-400">{group.title}</p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium ${
                          active
                            ? 'bg-teal-50 text-teal-800'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-5 py-3.5 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="hidden sm:inline">{meta.group}</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">{meta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => triggerPrint(meta.label)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / Unduh PDF
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 py-6 lg:px-8 lg:py-8 max-w-[1280px] w-full mx-auto">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewDashboard db={db} onNavigate={navigateTo} />
              )}
              {activeSection === 'identity' && (
                <IdentityModule db={db} onUpdate={handleUpdate} />
              )}
              {(activeSection === 'cp-tp-atp' ||
                activeSection === 'prota-promes' ||
                activeSection === 'rpp' ||
                activeSection === 'kokurikuler') && (
                <LearningAdminModule section={activeSection} db={db} onUpdate={handleUpdate} />
              )}
              {(activeSection === 'journal' || activeSection === 'attendance') && (
                <ClassExecutionModule section={activeSection} db={db} onUpdate={handleUpdate} />
              )}
              {(activeSection === 'kktp' ||
                activeSection === 'question-bank' ||
                activeSection === 'gradebook') && (
                <AssessmentPrepModule section={activeSection} db={db} onUpdate={handleUpdate} />
              )}
              {(activeSection === 'analysis' ||
                activeSection === 'remedial' ||
                activeSection === 'report-card') && (
                <EvaluationReportModule section={activeSection} db={db} onUpdate={handleUpdate} />
              )}
              {(activeSection === 'students' ||
                activeSection === 'inventory' ||
                activeSection === 'monthly-attendance' ||
                activeSection === 'parent-logs') && (
                <HomeroomModule section={activeSection} db={db} onUpdate={handleUpdate} />
              )}
              {activeSection === 'settings-xampp' && (
                <SettingsXamppModule
                  db={db}
                  onUpdate={handleUpdate}
                  onResetAll={handleResetAll}
                  onRestoreAll={handleRestoreAll}
                />
              )}
            </>
          )}
        </main>
      </div>
      <PrintPreviewModal
        open={printModal.open}
        title={printModal.title}
        profile={db.profile}
        onClose={() => setPrintModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
