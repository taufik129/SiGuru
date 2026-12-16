export type AiGenerateTask =
  | 'cp_tp_atp'
  | 'tp'
  | 'rpp'
  | 'kokurikuler'
  | 'journal'
  | 'kktp'
  | 'question'
  | 'rapor_description';

export async function requestAiGeneration<T>(
  task: AiGenerateTask,
  context: Record<string, unknown>,
): Promise<T> {
  const maxAttempts = 2;
  let lastError = 'Gagal menghasilkan konten AI. Periksa koneksi atau konfigurasi API.';

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let shouldRetry = false;
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ task, context }),
      });

      const rawText = await res.text();
      let body: { data?: T; error?: string } | null = null;
      try {
        body = JSON.parse(rawText) as { data?: T; error?: string };
      } catch {
        body = null;
      }

      if (res.ok && body && body.data) {
        return body.data;
      }

      if (body?.error) {
        throw new Error(body.error);
      }

      const trimmed = rawText.trim();
      const isHtml = trimmed.startsWith('<');
      if (res.ok && isHtml) {
        lastError =
          'Server mengembalikan halaman HTML alih-alih respons AI (kemungkinan sesi preview perlu dimuat ulang atau server backend belum aktif). Silakan muat ulang halaman lalu coba kembali.';
      } else if (res.ok) {
        lastError =
          'Respons AI dari server tidak lengkap atau kosong. Silakan klik tombol Generate AI kembali.';
      } else if (res.status === 503) {
        lastError =
          'Layanan AI sedang sibuk sementara (error code 503). Silakan tunggu beberapa detik lalu klik tombol Generate AI kembali.';
      } else {
        lastError = `Permintaan AI gagal (error code ${res.status}). Silakan coba beberapa saat lagi.`;
      }

      const isGatewayTransient = res.status === 502 || res.status === 503 || res.status === 504;
      if (isGatewayTransient && attempt < maxAttempts - 1) {
        shouldRetry = true;
      } else {
        throw new Error(lastError);
      }
    } catch (err) {
      if (!shouldRetry && err instanceof Error) {
        const isNetworkErr = err.name === 'TypeError';
        if (!isNetworkErr || attempt >= maxAttempts - 1) {
          throw err;
        }
        shouldRetry = true;
      }
    }

    if (shouldRetry) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  throw new Error(lastError);
}
