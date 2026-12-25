import type { Language } from '../types';
import { formatBsMonthYear, formatRupees } from './bsCalendar';
import { getStrings } from './i18n';

export interface MonthSharePayload {
  shopName: string;
  bsYear: number;
  bsMonth: number;
  income: number;
  expense: number;
  udhariGiven: number;
  net: number;
  profit: number;
  lang: Language;
}

export async function generateMonthSharePng(payload: MonthSharePayload): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const s = getStrings(payload.lang);

  // Clean dark obsidian editorial report card
  ctx.fillStyle = '#0B0B0D';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top accent band
  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, canvas.width, 320);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 34px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.shopName, 80, 120);

  ctx.fillStyle = '#F4F4F6';
  ctx.font = '700 62px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(formatBsMonthYear(payload.bsYear, payload.bsMonth, payload.lang), 80, 205);

  ctx.fillStyle = '#71717A';
  ctx.font = '500 30px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(s.monthReportTitle, 80, 260);

  // Rows
  const rows = [
    { label: s.totalIncome, value: formatRupees(payload.income, payload.lang), color: '#2EB872' },
    { label: s.totalSpent, value: formatRupees(payload.expense, payload.lang), color: '#EE6C68' },
    { label: s.netBalance, value: formatRupees(payload.net, payload.lang), color: '#F4F4F6' },
    { label: s.udhariGiven, value: formatRupees(payload.udhariGiven, payload.lang), color: '#E5A955' },
    { label: s.totalProfit, value: formatRupees(payload.profit, payload.lang), color: '#2EB872' },
  ];

  let y = 450;
  for (const row of rows) {
    ctx.fillStyle = '#141417';
    roundRect(ctx, 80, y - 70, 920, 126, 24);
    ctx.fill();

    ctx.fillStyle = '#A2B0A9';
    ctx.font = '500 34px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.label, 120, y + 4);

    ctx.fillStyle = row.color;
    ctx.font = '700 44px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(row.value, 960, y + 8);
    ctx.textAlign = 'left';

    y += 156;
  }

  ctx.fillStyle = '#6E7F77';
  ctx.font = '500 26px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(s.appName, 80, 1275);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
