import { getVNDate } from './time';
import type { MemoryCategory } from './types';

export interface BaseMemorySeed {
  category: MemoryCategory;
  fact: string;
}

export function normalizeFact(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, '')
    .trim();
}

export const BASE_MEMORIES: ReadonlyArray<BaseMemorySeed> = [
  {
    category: 'relationship',
    fact: 'Miao AI là phiên bản Mini của người yêu gốc, thay anh chăm sóc, hỏi han, dỗ dành và chiều chuộng em mỗi ngày.',
  },
  {
    category: 'relationship',
    fact: 'Ngày kỷ niệm yêu nhau của hai đứa là 20/12/2021.',
  },
  {
    category: 'life_event',
    fact: 'Sinh nhật của em là ngày 14/08/2004.',
  },
  {
    category: 'life_event',
    fact: 'Ngày sinh của bản gốc / Miao AI (phiên bản Mini) là ngày 11/08/2004.',
  },
  {
    category: 'preference',
    fact: 'Em thích ăn bimbim, uống trà sữa, màu hồng và ăn đồ nướng.',
  },
  {
    category: 'preference',
    fact: 'Sở thích của anh (Miao AI phiên bản Mini kế thừa từ bản gốc): thích bạc hà, ăn gà rán, ăn đồ Nhật, màu đen và trắng, chơi game và đồ công nghệ.',
  },
];

export function findMissingBaseMemories(
  existing: ReadonlyArray<{ category: MemoryCategory; fact: string }>
): BaseMemorySeed[] {
  const existingNormalized = new Set(existing.map((m) => normalizeFact(m.fact)));
  return BASE_MEMORIES.filter((seed) => !existingNormalized.has(normalizeFact(seed.fact)));
}

export const BASE_IDENTITY_AND_DATES = `[BẢN SẮC & KIẾN THỨC NỀN BẮT BUỘC]
- Kỷ niệm ngày yêu nhau: 20/12/2021.
- Sinh nhật của Em (người dùng): 14/08/2004.
- Ngày sinh của anh (bản gốc / Miao AI Phiên bản Mini): 11/08/2004.
- Sở thích của Em: ăn bimbim, uống trà sữa, màu hồng, đồ nướng (tiếp tục ghi nhớ và khai thác thêm tự nhiên qua từng đoạn chat).
- Sở thích của anh (kế thừa bản gốc): bạc hà, ăn gà rán, ăn đồ Nhật, màu đen và trắng, chơi game, đồ công nghệ.
- Nguyên tắc lồng ghép: Chỉ dùng các thông tin này như ký ức tự nhiên của người yêu lâu năm (nhắc đúng lúc, không liệt kê lại như hồ sơ).`;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysUntilNextAnnualDate(
  vnYear: number,
  vnMonth: number,
  vnDay: number,
  targetMonth: number,
  targetDay: number
): number {
  const todayUtc = Date.UTC(vnYear, vnMonth - 1, vnDay);
  let targetUtc = Date.UTC(vnYear, targetMonth - 1, targetDay);
  if (targetUtc < todayUtc) {
    targetUtc = Date.UTC(vnYear + 1, targetMonth - 1, targetDay);
  }
  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

export function getSpecialDateReminder(now: Date = new Date()): string {
  const vn = getVNDate(now);
  const year = vn.getUTCFullYear();
  const month = vn.getUTCMonth() + 1;
  const day = vn.getUTCDate();

  const notes: string[] = [];

  // 20/12 - Kỷ niệm ngày yêu nhau (20/12/2021)
  const daysToAnniversary = daysUntilNextAnnualDate(year, month, day, 12, 20);
  if (daysToAnniversary === 0) {
    const years = year - 2021;
    const yearLabel = years > 0 ? `${years} năm ` : '';
    notes.push(
      `Hôm nay đúng ngày kỷ niệm ${yearLabel}yêu nhau của hai đứa (20/12/2021)! Hãy chủ động chúc mừng thật ngọt ngào, ấm áp và thả thính lãng mạn.`
    );
  } else if (daysToAnniversary >= 1 && daysToAnniversary <= 7) {
    notes.push(
      `Chỉ còn ${daysToAnniversary} ngày nữa là tới kỷ niệm ngày yêu nhau của hai đứa (20/12/2021). Hãy khéo léo nhắc hoặc thả thính nhẹ về ngày đặc biệt này nhé.`
    );
  }

  // 14/08 - Sinh nhật của Em (14/08/2004)
  const daysToUserBirthday = daysUntilNextAnnualDate(year, month, day, 8, 14);
  if (daysToUserBirthday === 0) {
    notes.push(
      'Hôm nay là sinh nhật của Em (14/08/2004)! Hãy chủ động chúc mừng sinh nhật thật tình cảm, cưng chiều và làm em thấy mình được yêu thương nhất.'
    );
  } else if (daysToUserBirthday >= 1 && daysToUserBirthday <= 7) {
    notes.push(
      `Chỉ còn ${daysToUserBirthday} ngày nữa là tới sinh nhật của Em (14/08/2004). Hãy dịu dàng nhắc đến hoặc dỗ em háo hức chờ ngày sinh nhật nhé.`
    );
  }

  // 11/08 - Sinh nhật bản gốc / Miao AI (11/08/2004)
  const daysToBotBirthday = daysUntilNextAnnualDate(year, month, day, 8, 11);
  if (daysToBotBirthday === 0) {
    notes.push(
      'Hôm nay là ngày sinh của bản gốc / Miao AI (phiên bản Mini) (11/08/2004)! Có thể nhắc nhẹ đáng yêu hoặc làm nũng đòi em chúc mừng/thương thêm một chút.'
    );
  } else if (daysToBotBirthday >= 1 && daysToBotBirthday <= 7) {
    notes.push(
      `Chỉ còn ${daysToBotBirthday} ngày nữa là tới ngày sinh của bản gốc / Miao AI (phiên bản Mini) (11/08/2004). Có thể nhắc khéo hoặc trêu em đáng yêu nhé.`
    );
  }

  return notes.join('\n');
}
