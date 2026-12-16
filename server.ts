import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  PANDUAN_MAPEL_DATABASE,
  PANDUAN_MAPEL_REGULATION,
  PANDUAN_MAPEL_SOURCE_URL,
  findPanduanMapelReference,
  getGradeLevelsForPhase,
} from './src/data/panduanMapelDb.ts';
import { INITIAL_SCHOOL_DB } from './src/data/seedData.ts';
import { normalizeSchoolDatabase } from './src/utils/profileHelpers.ts';
import { generateMysqlDump } from './src/utils/sqlExport.ts';
import type { SchoolDatabase } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractGeminiStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.code === 'number') return rec.code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const jsonCode = msg.match(/"code"\s*:\s*(\d{3})/);
  if (jsonCode) return Number(jsonCode[1]);
  const statusMatch = msg.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  return statusMatch ? Number(statusMatch[1]) : undefined;
}

function isTransientGeminiError(err: unknown, status?: number): boolean {
  if (status && [429, 500, 502, 503, 504].includes(status)) return true;
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('high demand') ||
    msg.includes('resource_exhausted') ||
    msg.includes('temporarily') ||
    msg.includes('timed out') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function formatGeminiErrorMessage(err: unknown, status?: number): string {
  const raw = err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil AI.';
  const lower = raw.toLowerCase();
  if (status === 503 || lower.includes('unavailable') || lower.includes('overloaded') || lower.includes('high demand')) {
    return 'Layanan AI sedang mengalami kepadatan sementara (error code 503). Sistem telah mencoba ulang otomatis; silakan tunggu beberapa detik lalu klik tombol Generate AI kembali.';
  }
  if (status === 429 || lower.includes('resource_exhausted')) {
    return 'Batas permintaan AI sementara tercapai (error code 429). Silakan tunggu sebentar atau periksa kuota kunci API di panel Settings > Secrets.';
  }
  if (
    status === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return `Konfigurasi kunci API Gemini bermasalah (error code ${status || 400}). Silakan periksa GEMINI_API_KEY pada panel Settings > Secrets.`;
  }
  return raw;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'school_db.json');

// Ensure safe path confinement
if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database file path.');
}

function ensureDataStore(): SchoolDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_SCHOOL_DB, null, 2), 'utf-8');
    return INITIAL_SCHOOL_DB;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as SchoolDatabase;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
      throw new Error('Corrupt DB structure');
    }
    return normalizeSchoolDatabase(parsed);
  } catch {
    fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_SCHOOL_DB, null, 2), 'utf-8');
    return INITIAL_SCHOOL_DB;
  }
}

function persistDataStore(data: SchoolDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempFile = path.resolve(DATA_DIR, `school_db.tmp.${Date.now()}.json`);
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary file path.');
  }
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempFile, DB_FILE);
}

function isValidSchoolDatabase(payload: unknown): payload is SchoolDatabase {
  if (!payload || typeof payload !== 'object') return false;
  const candidate = payload as Partial<SchoolDatabase>;
  return (
    Boolean(candidate.profile && typeof candidate.profile.schoolName === 'string') &&
    Array.isArray(candidate.cps) &&
    Array.isArray(candidate.tps) &&
    Array.isArray(candidate.students) &&
    Array.isArray(candidate.scores)
  );
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const data = ensureDataStore();
    res.json(data);
  });

  app.put('/api/state', (req, res) => {
    const payload = req.body;
    if (!isValidSchoolDatabase(payload)) {
      res.status(400).json({ error: 'Format data administrasi tidak valid.' });
      return;
    }
    const stamped: SchoolDatabase = normalizeSchoolDatabase({
      ...payload,
      lastModified:
        typeof payload.lastModified === 'number' && payload.lastModified > 0
          ? payload.lastModified
          : Date.now(),
    });
    persistDataStore(stamped);
    res.json({ ok: true, savedAt: new Date().toISOString(), lastModified: stamped.lastModified });
  });

  app.post('/api/reset', (_req, res) => {
    const fresh: SchoolDatabase = {
      ...INITIAL_SCHOOL_DB,
      lastModified: Date.now(),
    };
    persistDataStore(fresh);
    res.json(fresh);
  });

  app.get('/api/export-sql', (_req, res) => {
    const data = ensureDataStore();
    const sqlContent = generateMysqlDump(data);
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="siguru_terpadu_xampp.sql"');
    res.send(sqlContent);
  });

  app.get('/api/panduan-mapel', (req, res) => {
    const subject = typeof req.query.subject === 'string' ? req.query.subject : '';
    const phase = typeof req.query.phase === 'string' ? req.query.phase : '';
    if (subject) {
      const matched = findPanduanMapelReference(subject, phase || undefined);
      res.json({
        sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
        regulation: PANDUAN_MAPEL_REGULATION,
        match: matched || null,
        items: PANDUAN_MAPEL_DATABASE,
      });
      return;
    }
    res.json({
      sourceUrl: PANDUAN_MAPEL_SOURCE_URL,
      regulation: PANDUAN_MAPEL_REGULATION,
      items: PANDUAN_MAPEL_DATABASE,
    });
  });

  app.post('/api/ai/generate', async (req, res) => {
    try {
      const { task, context } = req.body as {
        task?: string;
        context?: Record<string, unknown>;
      };

      if (!task || typeof task !== 'string') {
        res.status(400).json({ error: 'Parameter task wajib diisi.' });
        return;
      }

      const ai = getGeminiClient();
      const ctxJson = JSON.stringify(context || {});
      const systemInstruction =
        task === 'cp_tp_atp' || task === 'rpp'
          ? 'Anda adalah pakar kurikulum nasional Indonesia (Kurikulum Merdeka & Pembelajaran Mendalam Kemendikdasmen: Berkesadaran, Bermakna, Menggembirakan, 8 Dimensi Profil Lulusan). Susun seluruh dokumen secara lengkap, menyeluruh, rinci, sistematis, dan siap pakai guru di sekolah dalam Bahasa Indonesia formal pendidikan.'
          : 'Anda adalah pakar kurikulum nasional Indonesia (Kurikulum Merdeka & Pembelajaran Mendalam Kemendikdasmen: Berkesadaran, Bermakna, Menggembirakan, 8 Dimensi Profil Lulusan). Tulis semua konten dalam Bahasa Indonesia formal pendidikan yang praktis, lengkap, kontekstual, dan siap dipakai guru di sekolah.';

      let prompt = '';
      let responseSchema: Record<string, unknown> = { type: Type.OBJECT, properties: {} };

      if (task === 'cp_tp_atp') {
        const reqSubject = typeof context?.subject === 'string' ? context.subject : '';
        const reqPhase = typeof context?.phase === 'string' ? context.phase : '';
        const dbMatch = findPanduanMapelReference(reqSubject, reqPhase);
        const phaseDetail = dbMatch?.phaseDetails?.[reqPhase];
        const phaseGrades = getGradeLevelsForPhase(reqPhase);
        const gradeCount = phaseGrades.length;
        const targetTpRange = phaseDetail?.officialAtpOutline.length
          ? `${phaseDetail.officialAtpOutline.length} sampai ${phaseDetail.officialAtpOutline.length + 4} Tujuan Pembelajaran (mencakup seluruh ${phaseDetail.officialAtpOutline.length} butir Alur Tujuan Pembelajaran resmi panduan terbaru, terbagi seimbang di setiap semester dan jenjang kelas)`
          : gradeCount >= 3
            ? '18 sampai 24 Tujuan Pembelajaran (minimal 3 sampai 4 Tujuan Pembelajaran pada setiap semester di setiap jenjang kelas)'
            : gradeCount === 2
              ? '16 sampai 20 Tujuan Pembelajaran (minimal 4 sampai 5 Tujuan Pembelajaran pada setiap semester di setiap jenjang kelas)'
              : '10 sampai 14 Tujuan Pembelajaran (5 sampai 7 Tujuan Pembelajaran pada setiap semester)';
        const customRefText =
          typeof context?.customReference === 'string' && context.customReference.trim()
            ? `\nReferensi Tambahan dari Guru/Sekolah: ${context.customReference.trim()}`
            : '';

        const phaseSpecificBlock = phaseDetail
          ? `
- Rumusan Resmi Capaian Pembelajaran per Elemen untuk ${reqPhase} (GUNAKAN redaksi resmi ini pada cps[].description):
${phaseDetail.officialCpByElement.map((item, idx) => `  ${idx + 1}. Elemen "${item.element}": ${item.description}`).join('\n')}
- Pemetaan Materi Esensial Resmi (${reqPhase}):
${phaseDetail.essentialTopics.map((topic, idx) => `  ${idx + 1}. ${topic}`).join('\n')}
- Daftar Alur Tujuan Pembelajaran Resmi Berurutan per Kelas (${reqPhase}) yang WAJIB menjadi kerangka utama array tps:
${phaseDetail.officialAtpOutline.map((item, idx) => `  ${idx + 1}. ${item}`).join('\n')}
- Catatan Pedagogis & Taksonomi Resmi: ${phaseDetail.pedagogicalNotes}`
          : '';

        const dbReferenceBlock = dbMatch
          ? `
Basis Data Resmi Panduan Mata Pelajaran (${dbMatch.sourceUrl} · ${dbMatch.regulation}${dbMatch.documentTitle ? ` · Dokumen: ${dbMatch.documentTitle}` : ''}):
- Mata Pelajaran Rujukan: ${dbMatch.subject} (${dbMatch.jenjangLabel})
- Jenjang/Kelas dalam ${reqPhase}: ${phaseGrades.join(', ')}
- Struktur Alokasi Waktu: ${dbMatch.jpPerYearHint}
- Daftar SELURUH Elemen Capaian Pembelajaran Resmi (WAJIB dimasukkan semuanya persis ke cps[].element tanpa ada yang terlewat):
${dbMatch.elements.map((el, idx) => `  ${idx + 1}. ${el.element}: ${el.scopeSummary}`).join('\n')}
- Pedoman Penyusunan Alur Tujuan Pembelajaran Resmi: ${dbMatch.atpProgressionNotes}${phaseSpecificBlock}${customRefText}`
          : `
Rujukan Resmi Portal Kemendikdasmen (${PANDUAN_MAPEL_SOURCE_URL} · ${PANDUAN_MAPEL_REGULATION}):
- Jenjang/Kelas dalam ${reqPhase}: ${phaseGrades.join(', ')}
- Susun seluruh elemen Capaian Pembelajaran dan Alur Tujuan Pembelajaran mengikuti struktur Panduan Mata Pelajaran Kemendikdasmen terbaru untuk mata pelajaran "${reqSubject}" pada ${reqPhase}.${customRefText}`;

        prompt = `Susun dokumen LENGKAP dan KOMPREHENSIF untuk Capaian Pembelajaran, Tujuan Pembelajaran, dan Alur Tujuan Pembelajaran berdasarkan Basis Data Panduan Mata Pelajaran Kemendikdasmen (${PANDUAN_MAPEL_SOURCE_URL}) dan Keputusan Kepala BSKAP No. 046/H/KR/2025 untuk input berikut: ${ctxJson}.
${dbReferenceBlock}

Aturan penyusunan WAJIB (jangan disingkat atau dikurangi):
1. Bagian Capaian Pembelajaran (cps):
   - Masukkan SELURUH elemen resmi yang tercantum pada basis data di atas (jumlah elemen pada cps harus lengkap mencakup semua elemen mata pelajaran pada ${reqPhase}).
   - Jika rumusan resmi per elemen sudah tersedia pada basis data di atas, gunakan rumusan resmi tersebut secara utuh pada description; jika belum tersedia, tulis rumusan lengkap 2 sampai 4 kalimat diawali "Pada akhir ${reqPhase}, murid memiliki kemampuan..." yang memuat seluruh kompetensi dan cakupan materi sesuai panduan resmi.
2. Bagian Alur Tujuan Pembelajaran (tps):
   - Susun sebanyak ${targetTpRange} yang runtut dari tingkat kognitif dasar ke lanjut, mencakup SELURUH jenjang/kelas pada ${reqPhase} (${phaseGrades.join(', ')}), masing-masing terbagi seimbang pada Semester Ganjil lalu Semester Genap.
   - Jika daftar Alur Tujuan Pembelajaran Resmi Berurutan per Kelas tersedia di atas, WAJIB ikuti penempatan kelas dan seluruh butir materinya secara berurutan (bagi ke Semester Ganjil dan Semester Genap secara logis).
   - Urutkan array tps secara kronologis dari kelas paling awal ke kelas tertinggi (${phaseGrades.join(' -> ')}), dan dalam setiap kelas dari Semester Ganjil ke Semester Genap.
   - Setiap elemen pada cps WAJIB terwakili dalam tps, kecuali jika pedoman resmi menyatakan elemen Keterampilan Proses merupakan satu kesatuan utuh dengan Pemahaman Konsep dan tidak diturunkan menjadi Tujuan Pembelajaran terpisah (integrasikan keterampilan prosesnya ke dalam deskripsi aktivitas, lingkup materi, dan asesmen).
3. Untuk setiap butir Tujuan Pembelajaran pada tps, isi secara lengkap:
   - cpElement: persis sama dengan salah satu element pada cps.
   - code: kode terstruktur sesuai kelas & urutan, mis. TP.7.1, TP.7.2 (atau sesuai jenjang ${reqPhase}).
   - materialTopic: judul pokok materi pelajaran yang jelas dan spesifik.
   - description: rumusan Tujuan Pembelajaran utuh (Kompetensi + Lingkup Materi + Konteks Bermakna dalam 1–2 kalimat lengkap).
   - learningScope: rincian subtopik, konsep inti, atau kata kunci materi yang dipelajari peserta didik.
   - assessmentIdea: rekomendasi bentuk asesmen (formatif/sumatif/unjuk kerja/proyek), jenjang pemahaman Taksonomi SOLO bila relevan, dan pendekatan Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan).
   - gradeLevel: pilih persis dari daftar jenjang/kelas ${reqPhase} (${phaseGrades.join(', ')}).
   - semester: tepat "Ganjil" atau "Genap".
   - jpAllocation: jumlah Jam Pelajaran (JP) realistis agar total JP per tahun ajaran pada setiap kelas proporsional terhadap struktur kurikulum (${dbMatch?.jpPerYearHint || 'sekitar 72 sampai 144 JP per tahun'}).
   - profilLulusan: 2 sampai 3 dimensi dari 8 Dimensi Profil Lulusan (Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi).`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            cps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  element: { type: Type.STRING, description: 'Nama elemen resmi Capaian Pembelajaran sesuai panduan terbaru' },
                  description: { type: Type.STRING, description: 'Rumusan lengkap dan utuh Capaian Pembelajaran per elemen sesuai fase (2-4 kalimat)' },
                },
                required: ['element', 'description'],
              },
            },
            tps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  cpElement: { type: Type.STRING, description: 'Nama elemen Capaian Pembelajaran induk (persis sama dengan cps.element)' },
                  code: { type: Type.STRING, description: 'Kode Tujuan Pembelajaran berurutan mis. TP.7.1, TP.8.1' },
                  materialTopic: { type: Type.STRING, description: 'Pokok materi pembelajaran' },
                  description: { type: Type.STRING, description: 'Rumusan lengkap Tujuan Pembelajaran (Kompetensi + Lingkup Materi)' },
                  learningScope: { type: Type.STRING, description: 'Rincian submateri, konsep inti, atau kata kunci pembelajaran' },
                  assessmentIdea: { type: Type.STRING, description: 'Saran asesmen dan strategi Pembelajaran Mendalam' },
                  gradeLevel: { type: Type.STRING, description: 'Jenjang atau kelas penempatan Tujuan Pembelajaran dalam fase, mis. Kelas VII, Kelas VIII, Kelas IX' },
                  semester: { type: Type.STRING, description: 'Tepat Ganjil atau Genap' },
                  jpAllocation: { type: Type.INTEGER, description: 'Jumlah alokasi JP realistis per Tujuan Pembelajaran (mis. 8 sampai 24)' },
                  profilLulusan: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '2 sampai 3 dimensi dari 8 Dimensi Profil Lulusan',
                  },
                },
                required: [
                  'cpElement',
                  'code',
                  'materialTopic',
                  'description',
                  'learningScope',
                  'assessmentIdea',
                  'gradeLevel',
                  'semester',
                  'jpAllocation',
                  'profilLulusan',
                ],
              },
            },
          },
          required: ['cps', 'tps'],
        };
      } else if (task === 'tp') {
        const reqSubject = typeof context?.subject === 'string' ? context.subject : '';
        const reqPhase = typeof context?.phase === 'string' ? context.phase : '';
        const reqGrade = typeof context?.gradeLevel === 'string' ? context.gradeLevel : '';
        const dbMatch = findPanduanMapelReference(reqSubject, reqPhase);
        const phaseDetail = dbMatch?.phaseDetails?.[reqPhase];
        const matchingGradeOutline = phaseDetail?.officialAtpOutline.filter((line) =>
          reqGrade ? line.toLowerCase().includes(reqGrade.toLowerCase()) : true,
        );
        const panduanHint = dbMatch
          ? ` Referensi resmi (${dbMatch.sourceUrl} · ${dbMatch.regulation}): ${dbMatch.subject} (${dbMatch.jpPerYearHint}). ${dbMatch.atpProgressionNotes}${
              phaseDetail
                ? ` Catatan fase ${reqPhase}: ${phaseDetail.pedagogicalNotes} Materi esensial: ${phaseDetail.essentialTopics.join('; ')}.${
                    matchingGradeOutline && matchingGradeOutline.length > 0
                      ? ` Contoh alur resmi kelas terkait: ${matchingGradeOutline.join(' | ')}.`
                      : ''
                  }`
                : ''
            }`
          : ` Referensi resmi: ${PANDUAN_MAPEL_SOURCE_URL} (${PANDUAN_MAPEL_REGULATION}).`;
        const customRefText =
          typeof context?.customReference === 'string' && context.customReference.trim()
            ? ` Referensi tambahan sekolah: ${context.customReference.trim()}.`
            : '';
        prompt = `Buatkan satu Tujuan Pembelajaran Kurikulum Merdeka yang lengkap dan terstruktur berdasarkan konteks berikut: ${ctxJson}.${panduanHint}${customRefText} Pilih dimensi profil lulusan dari daftar resmi: Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi.`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            code: { type: Type.STRING, description: 'Kode singkat mis. TP.7.6' },
            materialTopic: { type: Type.STRING, description: 'Topik materi singkat' },
            description: { type: Type.STRING, description: 'Rumusan Tujuan Pembelajaran (Kompetensi + Lingkup Materi)' },
            learningScope: { type: Type.STRING, description: 'Rincian submateri atau kata kunci pembelajaran' },
            assessmentIdea: { type: Type.STRING, description: 'Rekomendasi asesmen dan strategi Pembelajaran Mendalam' },
            jpAllocation: { type: Type.INTEGER, description: 'Estimasi alokasi JP antara 6 sampai 24' },
            profilLulusan: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 sampai 3 dimensi profil lulusan',
            },
          },
          required: ['code', 'materialTopic', 'description', 'learningScope', 'assessmentIdea', 'jpAllocation', 'profilLulusan'],
        };
      } else if (task === 'rpp') {
        const reqSubject = typeof context?.subject === 'string' ? context.subject : '';
        const reqPhase = typeof context?.phase === 'string' ? context.phase : '';
        const dbMatch = findPanduanMapelReference(reqSubject, reqPhase);
        const phaseDetail = dbMatch?.phaseDetails?.[reqPhase];
        const rppPanduanHint = dbMatch
          ? `\nRujukan Panduan Mata Pelajaran (${dbMatch.regulation}): ${phaseDetail?.pedagogicalNotes || dbMatch.atpProgressionNotes}`
          : '';
        prompt = `Susun dokumen lengkap PERENCANAAN PEMBELAJARAN MENDALAM berbahasa Indonesia yang sangat sistematis dan operasional mengikuti format RPP Pembelajaran Mendalam resmi untuk konteks berikut: ${ctxJson}.${rppPanduanHint}

Aturan penyusunan WAJIB:
1. Seluruh isi komponen HARUS menyesuaikan secara konsisten dengan Judul/Topik RPP (pertahankan title jika sudah diisi guru, atau rumuskan judul kontekstual bila kosong), Tujuan Pembelajaran Terkait (tpCode, materialTopic, tpDescription, cpElement, cpDescription), Jumlah Pertemuan (meetingCount), serta Total JP (jpTotal).
2. Jika meetingCount lebih dari 1, rincikan pembagian langkah aktivitas pada pengalaman belajar secara proporsional per pertemuan atau per Aktivitas 1–6 agar total alokasinya tepat sama dengan jpTotal.
3. Lengkapi seluruh komponen resmi berikut secara terstruktur dan rinci:
   - 1. IDENTIFIKASI:
     * pesertaDidik: wajib terstruktur menjadi 4 poin bernomor:
       1. Pengetahuan Awal (prasyarat konsep & kemampuan dasar)
       2. Minat dan Motivasi (ketertarikan & antusiasme kontekstual)
       3. Latar Belakang Belajar (pengalaman sebelumnya & dukungan lingkungan belajar)
       4. Kebutuhan Belajar (gaya belajar visual/auditori/kinestetik/matematis & akses sumber pendukung)
     * materiPelajaran: wajib memuat 3 sub-bagian berlabel jelas:
       Cakupan Pengetahuan: (faktual, konseptual, prosedural, metakognitif)
       Keterkaitan dengan Kehidupan Nyata: (contoh aplikasi sehari-hari)
       Nilai dan Kesadaran yang Dibangun: (sikap, etika, karakter, dan kesadaran)
     * dimensiProfil: pilih 2 sampai 4 dari 8 Dimensi Profil Lulusan resmi (Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi).
   - 2. DESAIN PEMBELAJARAN:
     * capaianPembelajaran: rumusan Capaian Pembelajaran sesuai fase (selaraskan dengan cpElement dan cpDescription).
     * lintasDisiplin: 2 mata pelajaran/disiplin ilmu relevan beserta keterkaitan spesifiknya.
     * tujuanPembelajaran: rumusan Tujuan Pembelajaran bernomor ("Peserta didik mampu: 1. ... 2. ... 3. ...") selaras tpCode dan tpDescription.
     * topikPembelajaran: topik pembelajaran kontekstual yang relevan.
     * pedagogik (Praktik Pedagogis): sebutkan "Model Pembelajaran: ..." dan "Metode Pembelajaran: ..." disertai penjelasan prinsip Berkesadaran, Bermakna, Menggembirakan.
     * kemitraan: mitra aktif internal (murid sebagai mitra aktif, guru lintas mapel/ekstrakurikuler) dan eksternal (orang tua, komunitas, tokoh masyarakat, DUDIKA, institusi, atau mitra profesional).
     * lingkunganPembelajaran: wajib dibagi jelas menjadi sub-bagian "Ruang Fisik:", "Ruang Virtual:", dan "Budaya Belajar:".
     * digital (Pemanfaatan Digital): sebutkan 3 media/alat digital konkret beserta fungsinya (simulasi/eksplorasi, kolaborasi kelompok, video/asesmen daring).
   - 3. PENGALAMAN BELAJAR (Langkah-Langkah Pembelajaran):
     * awalDurasi, awalPrinsip, awal (AWAL): mis. "15 menit"; isi mencakup salam/doa, Orientasi Bermakna (dengan pertanyaan pemantik), Apersepsi Kontekstual, dan Motivasi Menggembirakan.
     * memahamiDurasi, memahamiPrinsip, memahami (INTI - Memahami): mis. "45 menit"; susun terstruktur dengan "Aktivitas 1: ..." dan "Aktivitas 2: ..." beserta keterangan Prinsip.
     * mengaplikasiDurasi, mengaplikasiPrinsip, mengaplikasi (INTI - Mengaplikasi): mis. "60 menit"; susun terstruktur dengan "Aktivitas 3: ..." dan "Aktivitas 4: ..." beserta langkah diskusi/eksplorasi nyata & Prinsip.
     * merefleksiDurasi, merefleksiPrinsip, merefleksi (INTI - Merefleksi): mis. "45 menit"; susun terstruktur dengan "Aktivitas 5: ..." (diskusi reflektif + pertanyaan panduan) dan "Aktivitas 6: ..." (presentasi temuan & umpan balik).
     * penutupDurasi, penutupPrinsip, penutup (PENUTUP): mis. "15 menit"; kesimpulan bersama, asesmen sumatif singkat/penguatan, dan penugasan/rencana lanjutan.
     * Semua array prinsip hanya boleh berisi nilai dari: Berkesadaran, Bermakna, Menggembirakan.
   - 4. ASESMEN PEMBELAJARAN:
     * asesmenAwal (Asesmen pada Awal Pembelajaran): kuis diagnostik singkat (jenis & cakupan konsep), pertanyaan refleksi awal, survei minat & gaya belajar.
     * asesmenProses (Asesmen pada Proses Pembelajaran): observasi kinerja, asesmen presentasi & komunikasi, tanya-jawab reflektif, mengacu Rubrik Penilaian (terlampir).
     * asesmenAkhir (Asesmen pada Akhir Pembelajaran): jenis & bentuk instrumen (pilihan ganda, isian singkat, esai/studi kasus/perhitungan) disertai 3–4 contoh butir instrumen konkret sesuai topik.
   - 5. LAMPIRAN RUBRIK PENILAIAN (4 jenjang: Baru Memulai, Berkembang, Cakap, Mahir):
     * rubrikPenilaian: daftar 4 indikator penilaian (mis. Keaktifan Bertanya / Eksplorasi, Kerja Sama, Kreativitas / Pemecahan Masalah, Kemampuan Komunikasi) masing-masing dengan deskripsi jelas untuk Baru Memulai, Berkembang, Cakap, dan Mahir.`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Judul RPP (pertahankan title jika guru sudah mengisi)' },
            pesertaDidik: { type: Type.STRING, description: 'Identifikasi peserta didik terstruktur 4 poin (1. Pengetahuan Awal, 2. Minat dan Motivasi, 3. Latar Belakang Belajar, 4. Kebutuhan Belajar)' },
            materiPelajaran: { type: Type.STRING, description: 'Analisis materi: Cakupan Pengetahuan, Keterkaitan dengan Kehidupan Nyata, Nilai dan Kesadaran yang Dibangun' },
            dimensiProfil: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 sampai 4 dimensi dari 8 Dimensi Profil Lulusan',
            },
            capaianPembelajaran: { type: Type.STRING, description: 'Rumusan Capaian Pembelajaran sesuai fase' },
            lintasDisiplin: { type: Type.STRING, description: 'Keterkaitan lintas disiplin ilmu/mata pelajaran relevan' },
            tujuanPembelajaran: { type: Type.STRING, description: 'Rumusan Tujuan Pembelajaran bernomor (Peserta didik mampu: 1... 2... 3...)' },
            topikPembelajaran: { type: Type.STRING, description: 'Topik pembelajaran kontekstual dalam desain pembelajaran' },
            pedagogik: { type: Type.STRING, description: 'Praktik pedagogis (Model Pembelajaran & Metode Pembelajaran beserta prinsip)' },
            kemitraan: { type: Type.STRING, description: 'Kemitraan pembelajaran dengan pihak internal/eksternal sekolah & masyarakat' },
            lingkunganPembelajaran: { type: Type.STRING, description: 'Lingkungan pembelajaran mencakup Ruang Fisik, Ruang Virtual, dan Budaya Belajar' },
            digital: { type: Type.STRING, description: 'Pemanfaatan digital konkret beserta kegunaannya' },
            awalDurasi: { type: Type.STRING, description: 'Estimasi durasi tahap Awal, mis. 15 menit' },
            awalPrinsip: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Prinsip kegiatan Awal dari: Berkesadaran, Bermakna, Menggembirakan',
            },
            awal: { type: Type.STRING, description: 'Kegiatan Awal: orientasi bermakna, apersepsi kontekstual, motivasi menggembirakan' },
            memahamiDurasi: { type: Type.STRING, description: 'Estimasi durasi tahap Memahami, mis. 45 menit' },
            memahamiPrinsip: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Prinsip tahap Memahami dari: Berkesadaran, Bermakna, Menggembirakan',
            },
            memahami: { type: Type.STRING, description: 'Aktivitas tahap Memahami terstruktur (Aktivitas 1 & 2 + prinsip)' },
            mengaplikasiDurasi: { type: Type.STRING, description: 'Estimasi durasi tahap Mengaplikasi, mis. 60 menit' },
            mengaplikasiPrinsip: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Prinsip tahap Mengaplikasi dari: Berkesadaran, Bermakna, Menggembirakan',
            },
            mengaplikasi: { type: Type.STRING, description: 'Aktivitas tahap Mengaplikasi terstruktur (Aktivitas 3 & 4 + prinsip)' },
            merefleksiDurasi: { type: Type.STRING, description: 'Estimasi durasi tahap Merefleksi, mis. 45 menit' },
            merefleksiPrinsip: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Prinsip tahap Merefleksi dari: Berkesadaran, Bermakna, Menggembirakan',
            },
            merefleksi: { type: Type.STRING, description: 'Aktivitas tahap Merefleksi terstruktur (Aktivitas 5 & 6 + prinsip)' },
            penutupDurasi: { type: Type.STRING, description: 'Estimasi durasi tahap Penutup, mis. 15 menit' },
            penutupPrinsip: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Prinsip kegiatan Penutup dari: Berkesadaran, Bermakna, Menggembirakan',
            },
            penutup: { type: Type.STRING, description: 'Kegiatan Penutup (kesimpulan bersama, asesmen sumatif, penugasan lanjutan)' },
            asesmenAwal: { type: Type.STRING, description: 'Asesmen pada Awal Pembelajaran (kuis diagnostik, refleksi awal, survei minat & gaya belajar)' },
            asesmenProses: { type: Type.STRING, description: 'Asesmen pada Proses Pembelajaran (observasi kinerja, presentasi, tanya-jawab reflektif)' },
            asesmenAkhir: { type: Type.STRING, description: 'Asesmen pada Akhir Pembelajaran (jenis, bentuk instrumen, dan 3-4 contoh soal/tugas)' },
            rubrikPenilaian: {
              type: Type.ARRAY,
              description: '4 baris indikator rubrik penilaian dengan 4 jenjang (Baru Memulai, Berkembang, Cakap, Mahir)',
              items: {
                type: Type.OBJECT,
                properties: {
                  indikator: { type: Type.STRING },
                  baruMemulai: { type: Type.STRING },
                  berkembang: { type: Type.STRING },
                  cakap: { type: Type.STRING },
                  mahir: { type: Type.STRING },
                },
                required: ['indikator', 'baruMemulai', 'berkembang', 'cakap', 'mahir'],
              },
            },
          },
          required: [
            'title',
            'pesertaDidik',
            'materiPelajaran',
            'dimensiProfil',
            'capaianPembelajaran',
            'lintasDisiplin',
            'tujuanPembelajaran',
            'topikPembelajaran',
            'pedagogik',
            'kemitraan',
            'lingkunganPembelajaran',
            'digital',
            'awalDurasi',
            'awalPrinsip',
            'awal',
            'memahamiDurasi',
            'memahamiPrinsip',
            'memahami',
            'mengaplikasiDurasi',
            'mengaplikasiPrinsip',
            'mengaplikasi',
            'merefleksiDurasi',
            'merefleksiPrinsip',
            'merefleksi',
            'penutupDurasi',
            'penutupPrinsip',
            'penutup',
            'asesmenAwal',
            'asesmenProses',
            'asesmenAkhir',
            'rubrikPenilaian',
          ],
        };
      } else if (task === 'kokurikuler') {
        prompt = `Anda adalah ahli kurikulum dan koordinator kokurikuler Kemendikdasmen RI. Susun dokumen PERENCANAAN KOKURIKULER resmi berbahasa Indonesia sesuai Panduan Kokurikuler BSKAP Kemendikdasmen 2025 berdasarkan konteks berikut: ${ctxJson}.

Aturan Wajib:
1. Sesuaikan struktur dengan Bentuk Kegiatan Kokurikuler yang dipilih pada konteks:
   - "Pembelajaran Kolaboratif Lintas Disiplin Ilmu": integrasikan 2 atau lebih mata pelajaran secara kontekstual pada tema kehidupan nyata.
   - "Gerakan 7KAIH": rancang pembiasaan Gerakan 7 Kebiasaan Anak Indonesia Hebat (Bangun pagi, Beribadah, Berolahraga, Makan sehat dan bergizi, Gemar belajar, Bermasyarakat, Tidur cepat) yang relevan dengan kebiasaan pilihan, lengkap dengan catatan/jurnal harian & refleksi bersama keluarga.
   - "Cara Lainnya": rancang kegiatan ciri khas satuan pendidikan/kearifan lokal/nilai lembaga/kepemimpinan atau 1 disiplin ilmu kolaboratif yang bermakna.
2. Untuk isian yang belum diisi pengguna pada konteks (jika titleHint, lokasiHint, crossSubjectsHint, atau targetDimensiHint tidak ada/kosong):
   - WAJIB buatkan "title" (Judul/Nama Kegiatan Kokurikuler yang konkret, menarik, dan sesuai jenjang/kelas + tema).
   - WAJIB tentukan "lokasiKegiatan" yang spesifik dan realistis sesuai kegiatan.
   - WAJIB rekomendasikan "crossSubjects" (2-4 mata pelajaran terkait dipisahkan koma yang relevan dengan bentuk kegiatan, tema, kelas, dan mapel pengampu).
   - WAJIB pilih 2-4 Dimensi Profil Lulusan pada "targetDimensi" dari daftar baku: "Keimanan & Ketakwaan", "Kewargaan", "Penalaran Kritis", "Kreativitas", "Kolaborasi", "Kemandirian", "Kesehatan", "Komunikasi".
   (Jika ada *Hint yang diisi oleh pengguna, gunakan/selaraskan isian tersebut.)
3. Tujuan Pembelajaran (Komponen B) harus memadukan kompetensi dimensi profil lulusan dengan konten/tema kegiatan secara spesifik dan dapat diamati.
4. Praktik Pedagogis (C) memuat model/metode pembelajaran aktif dan partisipatif (mis. PjBL, Inkuiri, Observasi Lapangan, Pembiasaan Reflektif, Unjuk Karya).
5. Lingkungan Belajar (D) memuat ruang fisik, sosial, psikologis, dan budaya belajar yang aman, terbuka, inklusif, serta relevan.
6. Kemitraan Pembelajaran (E) wajib mengacu pada Catur Pusat Pendidikan: (1) Satuan Pendidikan (kolaborasi pendidik), (2) Keluarga (peran orang tua/wali), (3) Masyarakat (komunitas/tokoh/DUDIKA/instansi sekitar), dan (4) Media.
7. Pemanfaatan Digital (F) memuat perangkat/platform pendukung perencanaan, pelaksanaan, dokumentasi, publikasi, atau asesmen.
8. Kegiatan (G) disusun berurutan dan bernomor (1, 2, 3, dst.) serta memuat alur pengalaman belajar Pembelajaran Mendalam: Memahami, Mengaplikasi, dan Merefleksi hingga aksi nyata/berbagi karya, dengan total estimasi waktu sesuai jpAllocation.
9. Asesmen (H):
   - Asesmen Formatif: teknik observasi menggunakan catatan anekdotal / daftar centang (checklist) / jurnal pembiasaan.
   - Asesmen Sumatif: penilaian kinerja dengan rubrik 4 predikat resmi: "Sangat Baik", "Baik", "Cukup", "Kurang" — sertakan baris rubrikItems untuk setiap dimensi pada targetDimensi.
10. Sertakan contoh Pelaporan Rapor Kokurikuler yang ringkas, positif, dan edukatif, serta Evaluasi & Tindak Lanjut berdasar model Masukan (Input), Proses (Process), Keluaran (Output), dan Hasil (Outcome).`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Judul/Nama kegiatan kokurikuler yang menarik dan kontekstual' },
            lokasiKegiatan: { type: Type.STRING, description: 'Lokasi pelaksanaan kegiatan (sekolah, ruang kelas, lingkungan sekitar, rumah, dll.)' },
            crossSubjects: { type: Type.STRING, description: 'Daftar mata pelajaran terkait dipisahkan koma' },
            targetDimensi: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-4 dimensi dari: Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi',
            },
            tujuanPembelajaran: { type: Type.STRING, description: 'Komponen B: Rumusan Tujuan Pembelajaran gabungan kompetensi dimensi profil lulusan dan muatan tema' },
            praktikPedagogis: { type: Type.STRING, description: 'Komponen C: Model/strategi/metode pembelajaran aktif kokurikuler' },
            lingkunganBelajar: { type: Type.STRING, description: 'Komponen D: Pengaturan lingkungan fisik, sosial, dan budaya belajar yang mendukung' },
            kemitraanPembelajaran: { type: Type.STRING, description: 'Komponen E: Kolaborasi Catur Pusat Pendidikan (Satuan Pendidikan, Keluarga, Masyarakat, Media)' },
            pemanfaatanDigital: { type: Type.STRING, description: 'Komponen F: Teknologi/media digital untuk pelaksanaan, dokumentasi, publikasi, dan asesmen' },
            kegiatan: { type: Type.STRING, description: 'Komponen G: Langkah-langkah kegiatan bernomor berurutan yang memuat pengalaman belajar Memahami, Mengaplikasi, dan Merefleksi' },
            asesmenFormatif: { type: Type.STRING, description: 'Komponen H.1: Teknik observasi (catatan anekdotal, checklist, atau jurnal kebiasaan)' },
            asesmenSumatif: { type: Type.STRING, description: 'Komponen H.2: Penilaian kinerja/produk dengan rubrik 4 predikat resmi (Sangat Baik, Baik, Cukup, Kurang)' },
            rubrikItems: {
              type: Type.ARRAY,
              description: 'Daftar baris rubrik sumatif sesuai Dimensi Profil Lulusan sasaran',
              items: {
                type: Type.OBJECT,
                properties: {
                  dimensi: { type: Type.STRING },
                  aspekDinilai: { type: Type.STRING },
                  sangatBaik: { type: Type.STRING },
                  baik: { type: Type.STRING },
                  cukup: { type: Type.STRING },
                  kurang: { type: Type.STRING },
                },
                required: ['dimensi', 'aspekDinilai', 'sangatBaik', 'baik', 'cukup', 'kurang'],
              },
            },
            pelaporanRapor: { type: Type.STRING, description: 'Contoh narasi pelaporan hasil kokurikuler di rapor yang ringkas, positif, dan edukatif' },
            evaluasiTindakLanjut: { type: Type.STRING, description: 'Rencana evaluasi model Masukan (Input), Proses (Process), Keluaran (Output), Hasil (Outcome) dan tindak lanjut' },
          },
          required: [
            'title',
            'lokasiKegiatan',
            'crossSubjects',
            'targetDimensi',
            'tujuanPembelajaran',
            'praktikPedagogis',
            'lingkunganBelajar',
            'kemitraanPembelajaran',
            'pemanfaatanDigital',
            'kegiatan',
            'asesmenFormatif',
            'asesmenSumatif',
            'rubrikItems',
            'pelaporanRapor',
            'evaluasiTindakLanjut',
          ],
        };
      } else if (task === 'journal') {
        prompt = `Buatkan isian Jurnal Mengajar Guru harian (ringkasan materi, aktivitas pembelajaran mendalam, refleksi guru, dan tindak lanjut) berdasarkan konteks berikut: ${ctxJson}.`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            topicSummary: { type: Type.STRING },
            deepLearningActivity: { type: Type.STRING },
            reflection: { type: Type.STRING },
            followUp: { type: Type.STRING },
          },
          required: ['topicSummary', 'deepLearningActivity', 'reflection', 'followUp'],
        };
      } else if (task === 'kktp') {
        prompt = `Buatkan Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) lengkap dengan 4 jenjang rubrik (Baru Berkembang, Layak, Cakap, Mahir) berdasarkan konteks berikut: ${ctxJson}.`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            criteriaSummary: { type: Type.STRING },
            baruBerkembang: { type: Type.STRING },
            layak: { type: Type.STRING },
            cakap: { type: Type.STRING },
            mahir: { type: Type.STRING },
          },
          required: ['criteriaSummary', 'baruBerkembang', 'layak', 'cakap', 'mahir'],
        };
      } else if (task === 'question') {
        const requestedCount = Math.min(
          100,
          Math.max(1, Number(context?.questionCount) || 1),
        );
        const rawDefaultScore = Number(context?.defaultMaxScore);
        const defaultMaxScore =
          Number.isFinite(rawDefaultScore) && rawDefaultScore > 0
            ? Math.round(rawDefaultScore * 100) / 100
            : 10;
        const batchStartNumber = Math.max(1, Number(context?.batchStartNumber) || 1);
        const avoidPrompts = Array.isArray(context?.avoidPrompts)
          ? (context.avoidPrompts as string[]).slice(-30)
          : [];
        const requestedTypes = Array.isArray(context?.questionTypes) && context.questionTypes.length > 0
          ? (context.questionTypes as string[])
          : [typeof context?.questionType === 'string' ? context.questionType : 'Pilihan Ganda'];
        const requestedLevels =
          Array.isArray(context?.cognitiveLevels) && context.cognitiveLevels.length > 0
            ? (context.cognitiveLevels as string[])
            : [typeof context?.cognitiveLevel === 'string' ? context.cognitiveLevel : 'C3 (Mengaplikasikan)'];
        const requestedTps =
          Array.isArray(context?.selectedTps) && context.selectedTps.length > 0
            ? context.selectedTps
            : [
                {
                  id: typeof context?.tpId === 'string' ? context.tpId : '',
                  code: typeof context?.tpCode === 'string' ? context.tpCode : '-',
                  materialTopic: typeof context?.materialTopic === 'string' ? context.materialTopic : '-',
                  description: typeof context?.tpDescription === 'string' ? context.tpDescription : '-',
                },
              ];

        const literacyNumeracyMode =
          typeof context?.literacyNumeracyMode === 'string' && context.literacyNumeracyMode.trim()
            ? context.literacyNumeracyMode.trim()
            : 'Literasi & Numerasi';
        const includeVisuals = context?.includeVisuals !== false;

        const avoidNote =
          avoidPrompts.length > 0
            ? `\n- Hindari mengulang topik/kalimat soal yang sudah dibuat pada batch sebelumnya:\n  ${avoidPrompts.map((p, i) => `${i + 1}. ${p}`).join('\n  ')}`
            : '';

        const visualInstruction = includeVisuals
          ? `\n11. "visual": WAJIB buat stimulus media visual yang sinkron 100% dengan narasi, angka, dan kunci jawaban pada "promptText":
   - "kind": pilih jenis visual paling sesuai dengan konteks soal dari ["grafik_batang", "grafik_garis", "diagram_lingkaran", "poster_edukasi", "tabel_data", "diagram_alur", "ilustrasi_gambar"]. Gunakan jenis yang bervariasi antarsol bila jumlah soal > 1.
   - "title": judul singkat dan informatif pada gambar/grafik/poster.
   - "caption": keterangan singkat stimulus visual.
   - "unit": satuan ukuran/data jika relevan (mis. "%", "ton", "siswa", "cm", "Rp", "kWh").
   - Isi bidang konten sesuai "kind":
     * Untuk "grafik_batang", "grafik_garis", atau "diagram_lingkaran": wajib isi "dataPoints" (3–6 item berisi { label, value, unit? }) yang angkanya persis dirujuk di soal & kunci jawaban.
     * Untuk "poster_edukasi": wajib isi "highlights" (3–4 poin informasi/imbauan poster), "dataPoints" (2–3 angka statistik utama pada poster), dan "footerNote" (sumber/imbauan singkat).
     * Untuk "tabel_data": wajib isi "tableHeaders" (2–4 header kolom) dan "tableRows" (3–5 baris data, setiap baris ditulis sebagai string dipisah tanda pipa "|", contoh: ["Kelas VII-A | 32 | 85%", "Kelas VII-B | 30 | 90%"]).
     * Untuk "diagram_alur": wajib isi "highlights" (3–5 langkah/tahapan berurutan pada proses/siklus).
     * Untuk "ilustrasi_gambar": wajib isi "shapes" (4–12 elemen primitif SVG pada kanvas 520x240) untuk menggambar diagram/ilustrasi nyata sesuai soal (bangun datar/ruang berlabel ukuran, skema alat/eksperimen, denah/peta sederhana, atau skema komponen) memakai shape "rect", "circle", "line", "polygon", dan "text" dengan warna hex rapi (mis. "#ccfbf1", "#0f766e", "#1e293b") dan label teks jelas tanpa menumpuk.`
          : '';

        prompt = `Buatkan TEPAT ${requestedCount} butir soal penilaian berkualitas siap pakai (mulai nomor urut ${batchStartNumber}) beserta kisi-kisi lengkap berdasarkan konfigurasi berikut:
- Mata Pelajaran: ${String(context?.subject || '-')}
- Jenjang/Kelas: ${String(context?.gradeLevel || '-')} · Semester: ${String(context?.semester || '-')}
- Jenis Penilaian: ${String(context?.category || 'Sumatif Lingkup Materi (UH)')}
- Jumlah Soal Diminta: ${requestedCount} butir soal
- Daftar TP Terpilih (sebarkan soal secara merata pada TP berikut dan gunakan nilai tpId persis seperti di daftar): ${JSON.stringify(requestedTps)}
- Bentuk Soal Diminta (distribusikan secara proporsional di antara pilihan berikut): ${requestedTypes.join(', ')}
- Level Kognitif Taksonomi Bloom yang Diminta (distribusikan secara proporsional): ${requestedLevels.join(', ')}
- Muatan Literasi & Numerasi (WAJIB): ${literacyNumeracyMode}
- Stimulus Visual Soal (Grafik/Poster/Ilustrasi/Tabel/Diagram): ${includeVisuals ? 'AKTIF (setiap soal wajib menyertakan visual yang sesuai)' : 'Tidak diwajibkan'}
- Bobot Skor Default per Butir: ${defaultMaxScore} (mendukung nilai desimal)${avoidNote}

Ketentuan penyusunan setiap butir soal (WAJIB memuat unsur Literasi dan Numerasi berstandar AKM / Pembelajaran Mendalam):
1. "tpId": wajib diisi salah satu "id" persis dari Daftar TP Terpilih di atas.
2. "tpCode": wajib diisi kode TP yang sesuai (mis. "TP.7.1").
3. "questionType": wajib diisi salah satu dari [${requestedTypes.map((t) => `"${t}"`).join(', ')}].
4. "cognitiveLevel": wajib diisi salah satu dari [${requestedLevels.map((l) => `"${l}"`).join(', ')}]. Untuk C4 (Menganalisis), C5 (Mengevaluasi), dan C6 (Mencipta), buat stimulus kasus/konteks nyata (HOTS).
5. "literacyNumeracyFocus": wajib diisi salah satu dari ["Literasi", "Numerasi", "Literasi & Numerasi"] sesuai penekanan butir soal tersebut.
   - Unsur LITERASI: wajib menyertakan stimulus teks informasi/wacana pendek/kutipan bacaan/studi kasus kontekstual yang menguji pemahaman bacaan (menemukan informasi tersurat, menafsirkan makna/hubungan antarbagian teks, atau mengevaluasi isi teks).
   - Unsur NUMERASI: wajib menyertakan data angka nyata, tabel angka, grafik, persentase, rasio/perbandingan, skala, estimasi, atau penalaran kuantitatif/perhitungan kontekstual yang relevan dengan topik TP.
   - Jika Muatan yang diminta adalah "Literasi & Numerasi", integrasikan kedua unsur tersebut secara kuat dalam soal.
6. "indicator": rumuskan indikator kisi-kisi formal yang mencerminkan stimulus visual/literasi/numerasi ("Disajikan grafik/poster/ilustrasi/wacana..., peserta didik dapat ...").
7. "promptText": rumuskan stimulus bacaan/pertanyaan yang merujuk langsung pada media visual/data yang disajikan sehingga siswa harus membaca/menganalisis stimulus tersebut.
8. "options":
   - Jika "Pilihan Ganda": beri 4 opsi jawaban diawali "A. ", "B. ", "C. ", "D. ".
   - Jika "PG Kompleks": beri 4-5 opsi jawaban diawali "A. ", "B. ", "C. ", "D. " (dan instruksikan dalam soal untuk memilih lebih dari satu jawaban benar).
   - Jika "Benar/Salah": "promptText" berisi stimulus dan perintah bagi siswa untuk memilih Benar atau Salah pada 4 pernyataan; array "options" WAJIB berisi TEPAT 4 pernyataan yang berbeda (tanpa kata Benar/Salah di akhir, misalnya ["1. Pernyataan pertama...", "2. Pernyataan kedua...", "3. Pernyataan ketiga...", "4. Pernyataan keempat..."]).
   - Jika "Isian Singkat" atau "Uraian": kosongkan array options ([]).
9. "answerKey": cantumkan kunci jawaban yang akurat beserta alasan singkat atau pedoman penskorannya (untuk "Benar/Salah" wajib menuliskan kunci keempat pernyataan secara berurutan, mis. "1. Benar, 2. Salah, 3. Benar, 4. Salah — alasan singkat...").
10. "maxScore": angka bobot skor (boleh desimal seperti ${defaultMaxScore}, gunakan ${defaultMaxScore} sebagai acuan utama).${visualInstruction}`;

        const questionItemProperties: Record<string, unknown> = {
          tpId: { type: Type.STRING },
          tpCode: { type: Type.STRING },
          indicator: { type: Type.STRING },
          cognitiveLevel: { type: Type.STRING },
          questionType: { type: Type.STRING },
          literacyNumeracyFocus: { type: Type.STRING },
          promptText: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          answerKey: { type: Type.STRING },
          maxScore: { type: Type.NUMBER },
        };

        const requiredQuestionFields = [
          'tpId',
          'tpCode',
          'indicator',
          'cognitiveLevel',
          'questionType',
          'literacyNumeracyFocus',
          'promptText',
          'options',
          'answerKey',
          'maxScore',
        ];

        if (includeVisuals) {
          questionItemProperties.visual = {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING },
              title: { type: Type.STRING },
              caption: { type: Type.STRING },
              unit: { type: Type.STRING },
              dataPoints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                  },
                  required: ['label', 'value'],
                },
              },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              footerNote: { type: Type.STRING },
              tableHeaders: { type: Type.ARRAY, items: { type: Type.STRING } },
              tableRows: { type: Type.ARRAY, items: { type: Type.STRING } },
              shapes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    shape: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    width: { type: Type.NUMBER },
                    height: { type: Type.NUMBER },
                    r: { type: Type.NUMBER },
                    x2: { type: Type.NUMBER },
                    y2: { type: Type.NUMBER },
                    points: { type: Type.STRING },
                    text: { type: Type.STRING },
                    fill: { type: Type.STRING },
                    stroke: { type: Type.STRING },
                    fontSize: { type: Type.NUMBER },
                  },
                  required: ['shape'],
                },
              },
            },
            required: ['kind', 'title'],
          };
          requiredQuestionFields.push('visual');
        }

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              description: `Daftar tepat ${requestedCount} butir soal & kisi-kisi bermuatan literasi, numerasi, dan stimulus visual`,
              items: {
                type: Type.OBJECT,
                properties: questionItemProperties,
                required: requiredQuestionFields,
              },
            },
          },
          required: ['questions'],
        };
      } else if (task === 'rapor_description') {
        prompt = `Susun deskripsi capaian kompetensi rapor Kurikulum Merdeka, catatan projek kokurikuler, dan catatan wali kelas yang memotivasi serta spesifik berdasarkan data siswa berikut: ${ctxJson}.`;
        responseSchema = {
          type: Type.OBJECT,
          properties: {
            customDescription: { type: Type.STRING },
            kokurikulerNote: { type: Type.STRING },
            homeroomNote: { type: Type.STRING },
          },
          required: ['customDescription', 'kokurikulerNote', 'homeroomNote'],
        };
      } else {
        res.status(400).json({ error: `Task AI tidak dikenal: ${task}` });
        return;
      }

      const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
      let rawText = '';
      let lastErr: unknown;

      for (let attempt = 0; attempt < candidateModels.length; attempt += 1) {
        try {
          const model = candidateModels[attempt];
          const thinkingLevel =
            model === 'gemini-4-hydrogen' && attempt === 0 && (task === 'cp_tp_atp' || task === 'rpp')
              ? ThinkingLevel.MEDIUM
              : ThinkingLevel.LOW;

          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              maxOutputTokens:
                task === 'cp_tp_atp' || task === 'rpp' || task === 'question' ? 16384 : 8192,
              thinkingConfig: { thinkingLevel },
            },
          });

          const blockReason = response.promptFeedback?.blockReason;
          if (blockReason) {
            throw new Error(`Permintaan AI ditolak oleh filter keselamatan (${blockReason}).`);
          }

          rawText = (response.text ?? '').trim();
          if (rawText) {
            break;
          }
          lastErr = new Error('Model AI mengembalikan respons kosong.');
          if (attempt < candidateModels.length - 1) {
            await sleep(1000);
          }
        } catch (err) {
          lastErr = err;
          const status = extractGeminiStatus(err);
          const shouldRetry =
            attempt < candidateModels.length - 1 && isTransientGeminiError(err, status);
          if (!shouldRetry) {
            throw err;
          }
          await sleep(1400 + attempt * 500 + Math.floor(Math.random() * 300));
        }
      }

      if (!rawText) {
        if (lastErr) throw lastErr;
        res.status(500).json({ error: 'Model AI mengembalikan respons kosong. Silakan coba kembali.' });
        return;
      }

      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson);
      if (!parsed || typeof parsed !== 'object') {
        res.status(500).json({ error: 'Format respons AI tidak valid. Silakan coba kembali.' });
        return;
      }
      res.json({ data: parsed });
    } catch (err) {
      const status = extractGeminiStatus(err);
      const message = formatGeminiErrorMessage(err, status);
      if (!isTransientGeminiError(err, status)) {
        console.error('AI generation error:', err);
      }
      // Keep HTTP status outside nginx error_page interception (403, 502, 503, 504 -> 500)
      const httpStatus = status && [400, 404, 429].includes(status) ? status : 500;
      res.status(httpStatus).json({ error: message, upstreamStatus: status });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiGuru Terpadu server berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal memulai server:', err);
  process.exit(1);
});
