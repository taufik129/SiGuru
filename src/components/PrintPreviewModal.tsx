import { Download, FileText, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { SchoolProfile } from '../types.ts';
import {
  exportActiveDocumentToHtml,
  exportActiveDocumentToPdf,
  exportActiveDocumentToWord,
} from '../utils/printHelper.ts';

interface PrintPreviewModalProps {
  open: boolean;
  title: string;
  profile: SchoolProfile;
  onClose: () => void;
}

export function PrintPreviewModal({ open, title, profile, onClose }: PrintPreviewModalProps) {
  const [statusMessage, setStatusMessage] = useState('');

  if (!open) return null;

  const handleDownloadPdf = () => {
    try {
      exportActiveDocumentToPdf(title, profile);
      setStatusMessage('File PDF siap cetak (A4) berhasil diunduh.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal membuat file PDF.');
    }
  };

  const handleDownloadWord = () => {
    try {
      exportActiveDocumentToWord(title, profile);
      setStatusMessage('Dokumen Word (.doc) berhasil diunduh.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal membuat file Word.');
    }
  };

  const handleDownloadHtml = () => {
    try {
      exportActiveDocumentToHtml(title, profile);
      setStatusMessage('Halaman cetak (.html) berhasil diunduh.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal membuat halaman HTML.');
    }
  };

  const handleBrowserPrint = () => {
    setStatusMessage(
      'Membuka dialog cetak browser. Jika diblokir oleh frame pratinjau, gunakan tombol Unduh PDF (.pdf) atau Word (.doc) di atas.',
    );
    try {
      window.print();
    } catch {
      // Handled by status message above
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-xs font-medium text-teal-700">
              {profile.schoolName} · {profile.className}
            </p>
            <h2 className="text-base font-semibold text-slate-900">
              Cetak &amp; Unduh Dokumen: {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusMessage('');
              onClose();
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">
            Dokumen otomatis dilengkapi Kop Sekolah resmi, data aktif terkini, serta blok tanda
            tangan Kepala Sekolah ({profile.principalName}) dan Guru ({profile.teacherName}).
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Unduh PDF (A4 Siap Cetak)
            </button>

            <button
              type="button"
              onClick={handleDownloadWord}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <FileText className="h-4 w-4" />
              Unduh Word (.doc)
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Unduh Halaman Cetak (.html)
            </button>

            <button
              type="button"
              onClick={handleBrowserPrint}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Dialog Cetak Browser
            </button>
          </div>

          {statusMessage && (
            <div className="rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-900">
              {statusMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
