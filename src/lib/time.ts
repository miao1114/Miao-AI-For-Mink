const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_RESET_OFFSET_MS = 2 * 60 * 60 * 1000; // +7h (VN) - 5h (05:00 reset)

const VN_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/**
 * Returns a Date shifted by +7 hours so that getUTC* methods reflect
 * Asia/Ho_Chi_Minh wall-clock time (Vietnam has no DST).
 */
export function getVNDate(now: Date = new Date()): Date {
  return new Date(now.getTime() + VN_OFFSET_MS);
}

/**
 * Returns the "Miao chat day" in YYYY-MM-DD format according to Asia/Ho_Chi_Minh.
 * Hours 00:00–04:59 belong to the previous calendar day; 05:00+ starts a new day.
 */
export function getMiaoChatDate(now: Date = new Date()): string {
  return new Date(now.getTime() + DAY_RESET_OFFSET_MS).toISOString().slice(0, 10);
}

export function getVNHour(now: Date = new Date()): number {
  return getVNDate(now).getUTCHours();
}

export function formatVNTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const vn = getVNDate(d);
  return `${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())}`;
}

export function formatVNPromptDateTime(now: Date = new Date()): string {
  const vn = getVNDate(now);
  const weekday = VN_WEEKDAYS[vn.getUTCDay()];
  const day = pad2(vn.getUTCDate());
  const month = pad2(vn.getUTCMonth() + 1);
  const year = vn.getUTCFullYear();
  const time = `${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())}`;
  return `${weekday}, ${day}/${month}/${year}, ${time}`;
}

export function getDayPeriod(hour: number): string {
  if (hour >= 0 && hour <= 4) return 'đêm khuya';
  if (hour >= 5 && hour <= 6) return 'sáng sớm';
  if (hour >= 7 && hour <= 10) return 'buổi sáng';
  if (hour >= 11 && hour <= 13) return 'buổi trưa';
  if (hour >= 14 && hour <= 17) return 'buổi chiều';
  if (hour >= 18 && hour <= 21) return 'buổi tối';
  return 'khuya';
}

export function isQuietHours(hour: number): boolean {
  return hour >= 0 && hour < 7;
}

export function formatChatDateLabel(chatDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(chatDate);
  if (!match) return chatDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const weekday = VN_WEEKDAYS[utc.getUTCDay()];
  return `${weekday}, ${pad2(day)}/${pad2(month)}/${year}`;
}

export function formatDividerLabel(iso: string, todayChatDate: string): string {
  const d = new Date(iso);
  const msgChatDate = getMiaoChatDate(d);
  const time = formatVNTime(d);
  if (msgChatDate === todayChatDate) {
    return time;
  }
  const vn = getVNDate(d);
  return `${pad2(vn.getUTCDate())}/${pad2(vn.getUTCMonth() + 1)} ${time}`;
}
