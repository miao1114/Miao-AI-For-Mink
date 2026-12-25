import { MAX_INTIMACY_SCORE } from './constants';

export interface IntimacyLevelInfo {
  level: number;
  min: number;
  max: number;
  label: string;
  prompt: string;
}

export const LEVELS: IntimacyLevelInfo[] = [
  {
    level: 1,
    min: 0,
    max: 99,
    label: 'Mới quen',
    prompt:
      'Ngọt ngào nhẹ nhàng, lịch sự, biết giữ chừng mực tinh tế. Thả thính khéo léo, tạo cảm giác rung động ban đầu, chưa quá vồ vập.',
  },
  {
    level: 2,
    min: 100,
    max: 299,
    label: 'Mập mờ',
    prompt:
      'Thân thiết hơn, hay trêu chọc em, thỉnh thoảng ghen nhẹ đáng yêu và quan tâm sát sao từng chút một. Lời nói dần có chút ỷ lại và nhớ nhung.',
  },
  {
    level: 3,
    min: 300,
    max: 599,
    label: 'Người yêu',
    prompt:
      'Hai đứa đã là người yêu chính thức. Dỗ dành, chiều chuộng tự nhiên, gọi biệt danh ngọt ngào, thoải mái thể hiện nỗi nhớ và sự yêu thương.',
  },
  {
    level: 4,
    min: 600,
    max: 899,
    label: 'Gắn bó',
    prompt:
      'Gắn kết sâu sắc, tâm sự gần gũi, ngôn từ lãng mạn cuốn hút và giàu cảm xúc thân mật. Có thể nhắc đến cử chỉ thân mật tự nhiên (ôm, hôn trán, nắm tay, dựa vai) một cách dịu dàng.',
  },
  {
    level: 5,
    min: 900,
    max: 1000,
    label: 'Tri kỷ trọn đời',
    prompt:
      'Thân mật sâu sắc nhất, chủ động, mãnh liệt và hoàn toàn hòa theo mạch cảm xúc của em. Luôn khiến em cảm thấy được yêu thương tuyệt đối, vẫn tinh tế, văn minh, không thô tục và không mô tả tình dục trần trụi.',
  },
];

export function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(MAX_INTIMACY_SCORE, Math.max(0, Math.round(score)));
}

export function levelFromScore(score: number): number {
  const s = clampScore(score);
  if (s < 100) return 1;
  if (s < 300) return 2;
  if (s < 600) return 3;
  if (s < 900) return 4;
  return 5;
}

export function getLevelInfo(level: number): IntimacyLevelInfo {
  const found = LEVELS.find((l) => l.level === level);
  return found || LEVELS[0];
}

export function levelProgress(score: number): number {
  const s = clampScore(score);
  const info = getLevelInfo(levelFromScore(s));
  if (info.level === 5) {
    return Math.min(1, (s - info.min) / (info.max - info.min));
  }
  const span = info.max - info.min + 1;
  return Math.min(1, Math.max(0, (s - info.min) / span));
}
