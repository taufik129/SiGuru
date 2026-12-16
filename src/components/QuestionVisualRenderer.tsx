import { ArrowRight, BarChart3, Image as ImageIcon, Layers, PieChart, Table2 } from 'lucide-react';
import type { QuestionVisual, QuestionVisualKind } from '../types.ts';

export const VISUAL_KIND_LABELS: Record<QuestionVisualKind, string> = {
  grafik_batang: 'Grafik Batang',
  grafik_garis: 'Grafik Garis',
  diagram_lingkaran: 'Diagram Lingkaran',
  poster_edukasi: 'Poster / Infografis',
  tabel_data: 'Tabel Data',
  diagram_alur: 'Diagram Alur / Siklus',
  ilustrasi_gambar: 'Gambar / Ilustrasi',
};

const CHART_COLORS = ['#0f766e', '#1d4ed8', '#d97706', '#0369a1', '#dc2626', '#475569'];

function clampNum(val: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeColor(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^[a-zA-Z]{3,20}$/.test(trimmed)) return trimmed;
  return fallback;
}

function sanitizePoints(raw: string | undefined): string {
  if (!raw) return '';
  const pairs = raw
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [xs, ys] = pair.split(',');
      const x = Number(xs);
      const y = Number(ys);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      return `${clampNum(x, 0, 520, 0)},${clampNum(y, 0, 240, 0)}`;
    })
    .filter((p): p is string => Boolean(p));
  return pairs.join(' ');
}

function formatNum(val: number): string {
  if (!Number.isFinite(val)) return '0';
  const r = Math.round(val * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r);
}

export function QuestionVisualRenderer({
  visual,
  compact = false,
}: {
  visual: QuestionVisual;
  compact?: boolean;
}) {
  if (visual.imageDataUrl) {
    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-slate-50/40 p-3 space-y-2 max-w-2xl">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800">
          <span className="inline-flex items-center gap-1.5">
            <ImageIcon className="h-3.5 w-3.5 text-teal-700" />
            {visual.title || 'Gambar Soal'}
          </span>
        </div>
        <img
          src={visual.imageDataUrl}
          alt={visual.title || 'Gambar ilustrasi soal'}
          referrerPolicy="no-referrer"
          className={`${compact ? 'max-h-48' : 'max-h-72'} w-auto rounded border border-slate-200 bg-white object-contain`}
        />
        {visual.caption && <figcaption className="text-[11px] text-slate-600">{visual.caption}</figcaption>}
      </figure>
    );
  }

  const dataPoints = (visual.dataPoints || []).filter(
    (d) => d && typeof d.label === 'string' && Number.isFinite(Number(d.value)),
  );

  if (visual.kind === 'grafik_batang' && dataPoints.length > 0) {
    const svgW = 540;
    const svgH = 230;
    const padL = 52;
    const padR = 20;
    const padT = 26;
    const padB = 46;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const maxVal = Math.max(1, ...dataPoints.map((d) => Math.max(0, Number(d.value))));
    const niceMax = maxVal * 1.15;
    const stepW = plotW / dataPoints.length;
    const barW = Math.min(48, Math.max(18, stepW * 0.56));

    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-white p-4 space-y-2 max-w-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <BarChart3 className="h-3.5 w-3.5 text-teal-700 shrink-0" />
            <span>{visual.title}</span>
          </div>
          {visual.unit && (
            <span className="font-mono text-[11px] text-slate-500">Satuan: {visual.unit}</span>
          )}
        </div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto max-h-60 bg-slate-50/40 rounded border border-slate-100">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            const tickVal = formatNum(niceMax * t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                <text x={padL - 8} y={y + 3} textAnchor="end" fontSize={10} fill="#64748b">
                  {tickVal}
                </text>
              </g>
            );
          })}
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#94a3b8" strokeWidth={1.2} />
          <line
            x1={padL}
            y1={padT + plotH}
            x2={svgW - padR}
            y2={padT + plotH}
            stroke="#94a3b8"
            strokeWidth={1.2}
          />
          {dataPoints.map((pt, idx) => {
            const val = Math.max(0, Number(pt.value));
            const h = (val / niceMax) * plotH;
            const cx = padL + stepW * idx + stepW / 2;
            const x = cx - barW / 2;
            const y = padT + plotH - h;
            const color = CHART_COLORS[idx % CHART_COLORS.length];
            const label = pt.label.length > 14 ? `${pt.label.slice(0, 13)}…` : pt.label;
            return (
              <g key={`${pt.label}-${idx}`}>
                <rect x={x} y={y} width={barW} height={Math.max(2, h)} rx={3} fill={color} />
                <text
                  x={cx}
                  y={y - 5}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill="#0f172a"
                >
                  {formatNum(val)}
                </text>
                <text x={cx} y={padT + plotH + 16} textAnchor="middle" fontSize={10} fill="#334155">
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
        {(visual.caption || visual.footerNote) && (
          <figcaption className="text-[11px] text-slate-600">
            {visual.caption} {visual.footerNote ? `(${visual.footerNote})` : ''}
          </figcaption>
        )}
      </figure>
    );
  }

  if (visual.kind === 'grafik_garis' && dataPoints.length > 0) {
    const svgW = 540;
    const svgH = 230;
    const padL = 52;
    const padR = 24;
    const padT = 26;
    const padB = 46;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const maxVal = Math.max(1, ...dataPoints.map((d) => Math.max(0, Number(d.value))));
    const niceMax = maxVal * 1.15;

    const coords = dataPoints.map((pt, idx) => {
      const val = Math.max(0, Number(pt.value));
      const x =
        dataPoints.length === 1
          ? padL + plotW / 2
          : padL + (plotW * idx) / (dataPoints.length - 1);
      const y = padT + plotH - (val / niceMax) * plotH;
      return { x, y, val, label: pt.label };
    });

    const polyPoints = coords.map((c) => `${c.x},${c.y}`).join(' ');

    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-white p-4 space-y-2 max-w-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <BarChart3 className="h-3.5 w-3.5 text-blue-700 shrink-0" />
            <span>{visual.title}</span>
          </div>
          {visual.unit && (
            <span className="font-mono text-[11px] text-slate-500">Satuan: {visual.unit}</span>
          )}
        </div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto max-h-60 bg-slate-50/40 rounded border border-slate-100">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#e2e8f0" strokeWidth={1} />
                <text x={padL - 8} y={y + 3} textAnchor="end" fontSize={10} fill="#64748b">
                  {formatNum(niceMax * t)}
                </text>
              </g>
            );
          })}
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#94a3b8" strokeWidth={1.2} />
          <line
            x1={padL}
            y1={padT + plotH}
            x2={svgW - padR}
            y2={padT + plotH}
            stroke="#94a3b8"
            strokeWidth={1.2}
          />
          {coords.length > 1 && (
            <polyline fill="none" stroke="#0f766e" strokeWidth={2.5} points={polyPoints} />
          )}
          {coords.map((c, idx) => {
            const label = c.label.length > 12 ? `${c.label.slice(0, 11)}…` : c.label;
            return (
              <g key={`${c.label}-${idx}`}>
                <circle cx={c.x} cy={c.y} r={4.5} fill="#0f766e" stroke="#ffffff" strokeWidth={1.5} />
                <text
                  x={c.x}
                  y={c.y - 9}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill="#0f172a"
                >
                  {formatNum(c.val)}
                </text>
                <text x={c.x} y={padT + plotH + 16} textAnchor="middle" fontSize={10} fill="#334155">
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
        {(visual.caption || visual.footerNote) && (
          <figcaption className="text-[11px] text-slate-600">
            {visual.caption} {visual.footerNote ? `(${visual.footerNote})` : ''}
          </figcaption>
        )}
      </figure>
    );
  }

  if (visual.kind === 'diagram_lingkaran' && dataPoints.length > 0) {
    const total = dataPoints.reduce((acc, d) => acc + Math.max(0, Number(d.value)), 0) || 1;
    const cx = 100;
    const cy = 100;
    const r = 74;
    let cumulativeAngle = -Math.PI / 2;

    const slices = dataPoints.map((pt, idx) => {
      const val = Math.max(0, Number(pt.value));
      const pct = (val / total) * 100;
      const sliceAngle = (val / total) * Math.PI * 2;
      const startAngle = cumulativeAngle;
      const endAngle = cumulativeAngle + sliceAngle;
      cumulativeAngle = endAngle;

      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = sliceAngle > Math.PI ? 1 : 0;
      const d =
        dataPoints.length === 1 || sliceAngle >= Math.PI * 1.999
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

      return {
        label: pt.label,
        val,
        pct: Math.round(pct * 10) / 10,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        d,
      };
    });

    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-white p-4 space-y-3 max-w-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <PieChart className="h-3.5 w-3.5 text-teal-700 shrink-0" />
            <span>{visual.title}</span>
          </div>
          {visual.unit && (
            <span className="font-mono text-[11px] text-slate-500">Satuan: {visual.unit}</span>
          )}
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0 mx-auto sm:mx-0">
            {slices.map((sl, idx) => (
              <path key={idx} d={sl.d} fill={sl.color} stroke="#ffffff" strokeWidth={1.5} />
            ))}
            <circle cx={cx} cy={cy} r={28} fill="#ffffff" />
            <text x={cx} y={cy + 4} textAnchor="middle" fontSize={10} fontWeight={700} fill="#334155">
              100%
            </text>
          </svg>
          <div className="flex-1 space-y-1.5 text-xs">
            {slices.map((sl, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: sl.color }}
                  />
                  {sl.label}
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatNum(sl.val)} ({sl.pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
        {(visual.caption || visual.footerNote) && (
          <figcaption className="text-[11px] text-slate-600">
            {visual.caption} {visual.footerNote ? `(${visual.footerNote})` : ''}
          </figcaption>
        )}
      </figure>
    );
  }

  if (visual.kind === 'tabel_data' && (visual.tableHeaders?.length || visual.tableRows?.length)) {
    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-white p-4 space-y-2 max-w-2xl">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Table2 className="h-3.5 w-3.5 text-teal-700 shrink-0" />
          <span>{visual.title}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-xs">
            {visual.tableHeaders && visual.tableHeaders.length > 0 && (
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  {visual.tableHeaders.map((hdr, idx) => (
                    <th key={idx} className="border border-slate-300 px-3 py-1.5 text-left font-semibold">
                      {hdr}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {(visual.tableRows || []).map((row, rIdx) => (
                <tr key={rIdx} className="odd:bg-white even:bg-slate-50/40">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="border border-slate-300 px-3 py-1.5 text-slate-700">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(visual.caption || visual.footerNote) && (
          <figcaption className="text-[11px] text-slate-600">
            {visual.caption} {visual.footerNote ? `(${visual.footerNote})` : ''}
          </figcaption>
        )}
      </figure>
    );
  }

  if (visual.kind === 'diagram_alur') {
    const steps =
      visual.highlights && visual.highlights.length > 0
        ? visual.highlights
        : dataPoints.map((d) => `${d.label}: ${formatNum(d.value)}${d.unit ? ` ${d.unit}` : ''}`);
    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3 max-w-2xl">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Layers className="h-3.5 w-3.5 text-teal-700 shrink-0" />
          <span>{visual.title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {steps.map((step, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <div className="rounded-md border border-teal-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-2xs max-w-[200px]">
                <span className="font-mono text-[10px] font-bold text-teal-700 block">
                  Tahap {idx + 1}
                </span>
                <span className="leading-snug">{step}</span>
              </div>
              {idx < steps.length - 1 && (
                <ArrowRight className="h-4 w-4 text-teal-700 shrink-0" />
              )}
            </div>
          ))}
        </div>
        {(visual.caption || visual.footerNote) && (
          <figcaption className="text-[11px] text-slate-600">
            {visual.caption} {visual.footerNote ? `(${visual.footerNote})` : ''}
          </figcaption>
        )}
      </figure>
    );
  }

  if (visual.kind === 'ilustrasi_gambar' && visual.shapes && visual.shapes.length > 0) {
    return (
      <figure className="print-break-inside-avoid rounded-lg border border-slate-200 bg-white p-4 space-y-2 max-w-2xl">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <ImageIcon className="h-3.5 w-3.5 text-teal-700 shrink-0" />
          <span>{visual.title}</span>
        </div>
        <svg
          viewBox="0 0 520 240"
          className="w-full h-auto max-h-64 rounded border border-slate-200 bg-slate-50/40"
        >
          {visual.shapes.map((sh, idx) => {
            const fill = sanitizeColor(sh.fill, sh.shape === 'line' ? 'none' : '#e2e8f0');
            const stroke = sanitizeColor(sh.stroke, '#0f172a');
            if (sh.shape === 'rect') {
              return (
                <rect
                  key={idx}
                  x={clampNum(sh.x, 0, 500, 20)}
                  y={clampNum(sh.y, 0, 220, 20)}
                  width={clampNum(sh.width, 4, 500, 80)}
                  height={clampNum(sh.height, 4, 220, 60)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.5}
                  rx={3}
                />
              );
            }
            if (sh.shape === 'circle') {
              return (
                <circle
                  key={idx}
                  cx={clampNum(sh.x, 10, 510, 260)}
                  cy={clampNum(sh.y, 10, 230, 120)}
                  r={clampNum(sh.r, 4, 110, 40)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.5}
                />
              );
            }
            if (sh.shape === 'line') {
              return (
                <line
                  key={idx}
                  x1={clampNum(sh.x, 0, 520, 40)}
                  y1={clampNum(sh.y, 0, 240, 120)}
                  x2={clampNum(sh.x2, 0, 520, 240)}
                  y2={clampNum(sh.y2, 0, 240, 120)}
                  stroke={stroke}
                  strokeWidth={2}
                />
              );
            }
            if (sh.shape === 'polygon') {
              const pts = sanitizePoints(sh.points);
              if (!pts) return null;
              return (
                <polygon
                  key={idx}
                  points={pts}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.5}
                />
              );
            }
            if (sh.shape === 'text' && sh.text) {
              return (
                <text
                  key={idx}
                  x={clampNum(sh.x, 10, 510, 260)}
                  y={clampNum(sh.y, 14, 234, 120)}
                  fill={sanitizeColor(sh.fill, '#0f172a')}
                  fontSize={clampNum(sh.fontSize, 9, 24, 12)}
                  fontWeight={600}
                  textAnchor="middle"
                >
                  {sh.text}
                </text>
              );
            }
            return null;
          })}
        </svg>
        {(visual.caption || visual.footerNote) && (
          <figcaption className="text-[11px] text-slate-600">
            {visual.caption} {visual.footerNote ? `(${visual.footerNote})` : ''}
          </figcaption>
        )}
      </figure>
    );
  }

  // Default & poster_edukasi: Structured Educational Poster / Infographic Card
  const highlights = visual.highlights || [];
  return (
    <figure className="print-break-inside-avoid overflow-hidden rounded-lg border-2 border-teal-700 bg-white max-w-2xl">
      <div className="bg-teal-800 px-4 py-3 text-white">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-200">
          Poster / Infografis Informasi
        </p>
        <h4 className="text-sm font-bold leading-snug">{visual.title}</h4>
        {visual.caption && <p className="mt-0.5 text-xs text-teal-100">{visual.caption}</p>}
      </div>
      <div className="p-4 space-y-3">
        {dataPoints.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {dataPoints.map((pt, idx) => (
              <div
                key={idx}
                className="rounded-md border border-teal-200 bg-teal-50/50 px-3 py-2 text-center"
              >
                <p className="font-mono text-base font-bold text-teal-800 tabular-nums">
                  {formatNum(Number(pt.value))}
                  {pt.unit ? ` ${pt.unit}` : visual.unit ? ` ${visual.unit}` : ''}
                </p>
                <p className="text-[11px] font-medium text-slate-700">{pt.label}</p>
              </div>
            ))}
          </div>
        )}
        {highlights.length > 0 && (
          <ul className="space-y-1.5 text-xs text-slate-800">
            {highlights.map((h, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-teal-700 shrink-0" />
                <span className="leading-relaxed">{h}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {visual.footerNote && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-600">
          Sumber / Catatan: {visual.footerNote}
        </div>
      )}
    </figure>
  );
}
