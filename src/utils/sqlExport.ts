import { PANDUAN_MAPEL_DATABASE } from '../data/panduanMapelDb.ts';
import type { SchoolDatabase } from '../types.ts';

function escSql(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

export function generateMysqlDump(db: SchoolDatabase): string {
  const lines: string[] = [
    '-- ============================================================================',
    '-- SiGuru Terpadu — Skema Database & Ekspor Data MySQL untuk XAMPP (phpMyAdmin)',
    `-- Sekolah: ${db.profile.schoolName} (${db.profile.className})`,
    `-- Dihasilkan pada: ${new Date().toISOString()}`,
    '-- ============================================================================',
    '',
    'CREATE DATABASE IF NOT EXISTS `siguru_terpadu` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;',
    'USE `siguru_terpadu`;',
    '',
    'CREATE TABLE IF NOT EXISTS `profil_sekolah` (',
    '  `id` INT PRIMARY KEY AUTO_INCREMENT,',
    '  `nama_sekolah` VARCHAR(150) NOT NULL,',
    '  `npsn` VARCHAR(30),',
    '  `tahun_ajaran` VARCHAR(20),',
    '  `semester` ENUM(\'Ganjil\', \'Genap\') DEFAULT \'Ganjil\',',
    '  `mata_pelajaran` VARCHAR(100),',
    '  `mata_pelajaran_diampu` JSON,',
    '  `fase` VARCHAR(20),',
    '  `jenjang_kelas_diampu` JSON,',
    '  `kelas` VARCHAR(20),',
    '  `wali_kelas` VARCHAR(30),',
    '  `kelas_diampu` JSON,',
    '  `nama_guru` VARCHAR(150),',
    '  `nip_guru` VARCHAR(40),',
    '  `nama_kepsek` VARCHAR(150),',
    '  `kktp_ambang` INT DEFAULT 75',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `capaian_pembelajaran` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `fase` VARCHAR(20) NOT NULL,',
    '  `elemen` VARCHAR(100) NOT NULL,',
    '  `deskripsi` TEXT NOT NULL',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `tujuan_pembelajaran` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `cp_id` VARCHAR(64) NOT NULL,',
    '  `kode_tp` VARCHAR(30) NOT NULL,',
    '  `deskripsi` TEXT NOT NULL,',
    '  `materi_pokok` VARCHAR(150),',
    '  `lingkup_materi` TEXT,',
    '  `rencana_asesmen` TEXT,',
    '  `jenjang_kelas` VARCHAR(40),',
    '  `semester` ENUM(\'Ganjil\', \'Genap\') NOT NULL,',
    '  `urutan_atp` INT NOT NULL,',
    '  `alokasi_jp` INT NOT NULL,',
    '  `profil_lulusan` JSON,',
    '  FOREIGN KEY (`cp_id`) REFERENCES `capaian_pembelajaran`(`id`) ON DELETE CASCADE',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `rpp_pembelajaran_mendalam` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `tp_id` VARCHAR(64) NOT NULL,',
    '  `judul` VARCHAR(200) NOT NULL,',
    '  `jumlah_pertemuan` INT DEFAULT 1,',
    '  `total_jp` INT DEFAULT 2,',
    '  `identifikasi_json` JSON,',
    '  `desain_json` JSON,',
    '  `pengalaman_belajar_json` JSON,',
    '  `asesmen_json` JSON',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `peserta_didik` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `nis` VARCHAR(30) NOT NULL,',
    '  `nisn` VARCHAR(30),',
    '  `nama_lengkap` VARCHAR(150) NOT NULL,',
    '  `kelas` VARCHAR(30),',
    '  `jenis_kelamin` ENUM(\'L\', \'P\') NOT NULL,',
    '  `ttl` VARCHAR(100),',
    '  `agama` VARCHAR(30),',
    '  `alamat` TEXT,',
    '  `nama_ortu` VARCHAR(150),',
    '  `no_hp_ortu` VARCHAR(30),',
    '  `status` ENUM(\'Aktif\', \'Mutasi\') DEFAULT \'Aktif\'',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `jurnal_mengajar` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `tanggal` DATE NOT NULL,',
    '  `jam_ke` VARCHAR(30),',
    '  `kelas` VARCHAR(20),',
    '  `tp_id` VARCHAR(64),',
    '  `ringkasan_materi` TEXT,',
    '  `aktivitas_mendalam` TEXT,',
    '  `jumlah_hadir` INT DEFAULT 0,',
    '  `jumlah_tidak_hadir` INT DEFAULT 0,',
    '  `refleksi` TEXT,',
    '  `tindak_lanjut` TEXT',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `presensi_siswa` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `tanggal` DATE NOT NULL,',
    '  `kelas` VARCHAR(20) NOT NULL,',
    '  `data_kehadiran_json` JSON NOT NULL',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `bank_soal_kisikisi` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `kategori` VARCHAR(60) NOT NULL,',
    '  `tp_id` VARCHAR(64),',
    '  `nomor_soal` INT NOT NULL,',
    '  `indikator` TEXT,',
    '  `level_kognitif` VARCHAR(50),',
    '  `bentuk_soal` VARCHAR(40),',
    '  `pertanyaan` TEXT NOT NULL,',
    '  `kunci_jawaban` TEXT,',
    '  `bobot_skor` DECIMAL(6,2) DEFAULT 10.00',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `nilai_siswa` (',
    '  `student_id` VARCHAR(64) PRIMARY KEY,',
    '  `formatif` DECIMAL(5,2) DEFAULT 0,',
    '  `tugas` DECIMAL(5,2) DEFAULT 0,',
    '  `praktik` DECIMAL(5,2) DEFAULT 0,',
    '  `sumatif_uh` DECIMAL(5,2) DEFAULT 0,',
    '  `sts` DECIMAL(5,2) DEFAULT 0,',
    '  `sas` DECIMAL(5,2) DEFAULT 0',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `remedial_pengayaan` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `student_id` VARCHAR(64) NOT NULL,',
    '  `tp_id` VARCHAR(64) NOT NULL,',
    '  `jenis` ENUM(\'Remedial\', \'Pengayaan\') NOT NULL,',
    '  `tanggal` DATE,',
    '  `metode` VARCHAR(200),',
    '  `nilai_awal` DECIMAL(5,2),',
    '  `nilai_akhir` DECIMAL(5,2),',
    '  `catatan` TEXT,',
    '  `selesai` TINYINT(1) DEFAULT 0',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `inventaris_kelas` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `kode_barang` VARCHAR(40) NOT NULL,',
    '  `nama_barang` VARCHAR(150) NOT NULL,',
    '  `jumlah` INT DEFAULT 1,',
    '  `kondisi` ENUM(\'Baik\', \'Rusak Ringan\', \'Rusak Berat\') DEFAULT \'Baik\',',
    '  `tanggal_pengadaan` DATE,',
    '  `sumber_dana` VARCHAR(100),',
    '  `keterangan` TEXT',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `koordinasi_orang_tua` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `tanggal` DATE NOT NULL,',
    '  `student_id` VARCHAR(64) NOT NULL,',
    '  `nama_ortu` VARCHAR(150),',
    '  `kategori` VARCHAR(40),',
    '  `media` VARCHAR(40),',
    '  `ringkasan` TEXT,',
    '  `tindak_lanjut` TEXT,',
    '  `status` VARCHAR(40)',
    ') ENGINE=InnoDB;',
    '',
    'CREATE TABLE IF NOT EXISTS `panduan_mapel_referensi` (',
    '  `id` VARCHAR(64) PRIMARY KEY,',
    '  `mata_pelajaran` VARCHAR(150) NOT NULL,',
    '  `jenjang` VARCHAR(100),',
    '  `fase_cakupan` JSON,',
    '  `alokasi_jp_panduan` VARCHAR(150),',
    '  `sumber_url` VARCHAR(255),',
    '  `dokumen_pdf_url` VARCHAR(255),',
    '  `regulasi` VARCHAR(255),',
    '  `elemen_cp_json` JSON,',
    '  `catatan_atp` TEXT',
    ') ENGINE=InnoDB;',
    '',
    '-- Data Profil Sekolah',
    `REPLACE INTO \`profil_sekolah\` (\`id\`, \`nama_sekolah\`, \`npsn\`, \`tahun_ajaran\`, \`semester\`, \`mata_pelajaran\`, \`mata_pelajaran_diampu\`, \`fase\`, \`jenjang_kelas_diampu\`, \`kelas\`, \`wali_kelas\`, \`kelas_diampu\`, \`nama_guru\`, \`nip_guru\`, \`nama_kepsek\`, \`kktp_ambang\`) VALUES (1, ${escSql(db.profile.schoolName)}, ${escSql(db.profile.npsn)}, ${escSql(db.profile.academicYear)}, ${escSql(db.profile.semester)}, ${escSql(db.profile.subject)}, ${escSql(JSON.stringify((db.profile.teachingSubjects || [db.profile.subject]).filter((s) => s.trim().length > 0)))}, ${escSql(db.profile.phase)}, ${escSql(JSON.stringify((db.profile.teachingGradeLevels || [db.profile.gradeLevel]).filter((g) => g.trim().length > 0)))}, ${escSql(db.profile.className)}, ${escSql(db.profile.homeroomClass ?? db.profile.className)}, ${escSql(JSON.stringify((db.profile.teachingClasses || []).filter((c) => c.trim().length > 0)))}, ${escSql(db.profile.teacherName)}, ${escSql(db.profile.teacherNip)}, ${escSql(db.profile.principalName)}, ${db.profile.kktpThreshold});`,
    '',
  ];

  for (const cp of db.cps) {
    lines.push(
      `REPLACE INTO \`capaian_pembelajaran\` VALUES (${escSql(cp.id)}, ${escSql(cp.phase)}, ${escSql(cp.element)}, ${escSql(cp.description)});`,
    );
  }
  lines.push('');

  for (const tp of db.tps) {
    lines.push(
      `REPLACE INTO \`tujuan_pembelajaran\` VALUES (${escSql(tp.id)}, ${escSql(tp.cpId)}, ${escSql(tp.code)}, ${escSql(tp.description)}, ${escSql(tp.materialTopic)}, ${escSql(tp.learningScope || '')}, ${escSql(tp.assessmentIdea || '')}, ${escSql(tp.gradeLevel || db.profile.gradeLevel)}, ${escSql(tp.semester)}, ${tp.orderIndex}, ${tp.jpAllocation}, ${escSql(JSON.stringify(tp.profilLulusan))});`,
    );
  }
  lines.push('');

  for (const rpp of db.rpps) {
    lines.push(
      `REPLACE INTO \`rpp_pembelajaran_mendalam\` VALUES (${escSql(rpp.id)}, ${escSql(rpp.tpId)}, ${escSql(rpp.title)}, ${rpp.meetingCount}, ${rpp.jpTotal}, ${escSql(JSON.stringify(rpp.identifikasi))}, ${escSql(JSON.stringify(rpp.desain))}, ${escSql(JSON.stringify(rpp.pengalamanBelajar))}, ${escSql(JSON.stringify(rpp.asesmen))});`,
    );
  }
  lines.push('');

  for (const s of db.students) {
    lines.push(
      `REPLACE INTO \`peserta_didik\` VALUES (${escSql(s.id)}, ${escSql(s.nis)}, ${escSql(s.nisn)}, ${escSql(s.name)}, ${escSql(s.className || db.profile.className)}, ${escSql(s.gender)}, ${escSql(s.birthPlaceDate)}, ${escSql(s.religion)}, ${escSql(s.address)}, ${escSql(s.parentName)}, ${escSql(s.parentPhone)}, ${escSql(s.status)});`,
    );
  }
  lines.push('');

  for (const sc of db.scores) {
    lines.push(
      `REPLACE INTO \`nilai_siswa\` VALUES (${escSql(sc.studentId)}, ${sc.formatif}, ${sc.tugas}, ${sc.praktik}, ${sc.sumatifUh}, ${sc.sts}, ${sc.sas});`,
    );
  }
  lines.push('');

  for (const inv of db.inventory) {
    lines.push(
      `REPLACE INTO \`inventaris_kelas\` VALUES (${escSql(inv.id)}, ${escSql(inv.code)}, ${escSql(inv.name)}, ${inv.quantity}, ${escSql(inv.condition)}, ${escSql(inv.procurementDate)}, ${escSql(inv.fundingSource)}, ${escSql(inv.notes)});`,
    );
  }
  lines.push('');

  for (const ref of PANDUAN_MAPEL_DATABASE) {
    lines.push(
      `REPLACE INTO \`panduan_mapel_referensi\` VALUES (${escSql(ref.id)}, ${escSql(ref.subject)}, ${escSql(ref.jenjangLabel)}, ${escSql(JSON.stringify(ref.phases))}, ${escSql(ref.jpPerYearHint)}, ${escSql(ref.sourceUrl)}, ${escSql(ref.documentUrl || '')}, ${escSql(ref.regulation)}, ${escSql(JSON.stringify(ref.elements))}, ${escSql(ref.atpProgressionNotes)});`,
    );
  }

  for (const cref of db.customPanduanRefs || []) {
    lines.push(
      `REPLACE INTO \`panduan_mapel_referensi\` VALUES (${escSql(cref.id)}, ${escSql(cref.subject)}, 'Kustom Sekolah', ${escSql(JSON.stringify([cref.phase]))}, ${escSql(cref.jpPerYearHint)}, ${escSql(cref.sourceUrl || 'https://kurikulum.kemendikdasmen.go.id/panduan-mapel')}, '', 'Referensi Lokal Sekolah', ${escSql(JSON.stringify([{ element: cref.elementsSummary, scopeSummary: cref.notes }]))}, ${escSql(cref.notes)});`,
    );
  }

  return lines.join('\n');
}
