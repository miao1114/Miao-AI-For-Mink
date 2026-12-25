import assert from 'node:assert/strict';
import { getMiaoChatDate, getVNHour, isQuietHours, formatChatDateLabel } from '../src/lib/time';
import { levelFromScore } from '../src/lib/intimacy';
import {
  extractCompletedStreamBubbles,
  extractFinalStreamBubbles,
  splitBubbles,
} from '../src/lib/bubbles';
import {
  BASE_IDENTITY_AND_DATES,
  BASE_MEMORIES,
  findMissingBaseMemories,
  getSpecialDateReminder,
} from '../src/lib/base-identity';
import {
  buildGreetingInstruction,
  buildProactiveInstruction,
  buildSystemPrompt,
  getGreetingSlotGuide,
} from '../src/lib/prompts';

// 1. Miao chat date (05:00 VN reset)
assert.equal(getMiaoChatDate(new Date('2026-12-25T21:59:00Z')), '2026-12-25'); // 04:59 VN Dec 26
assert.equal(getMiaoChatDate(new Date('2026-12-25T22:00:00Z')), '2026-12-26'); // 05:00 VN Dec 26
assert.equal(getMiaoChatDate(new Date('2026-12-25T02:54:00Z')), '2026-12-25'); // 09:54 VN Dec 25
assert.equal(getMiaoChatDate(new Date('2026-12-31T17:30:00Z')), '2026-12-31'); // 00:30 VN Jan 1

// 2. VN hour & quiet hours
assert.equal(getVNHour(new Date('2026-12-25T02:54:00Z')), 9);
assert.equal(isQuietHours(6), true);
assert.equal(isQuietHours(7), false);

// 3. Intimacy levels
assert.equal(levelFromScore(0), 1);
assert.equal(levelFromScore(99), 1);
assert.equal(levelFromScore(100), 2);
assert.equal(levelFromScore(299), 2);
assert.equal(levelFromScore(300), 3);
assert.equal(levelFromScore(600), 4);
assert.equal(levelFromScore(899), 4);
assert.equal(levelFromScore(900), 5);
assert.equal(levelFromScore(1000), 5);

// 4. Bubble splitting & date label
assert.deepEqual(splitBubbles('A ||| B|||C||||D'), ['A', 'B', 'C', 'D']);
assert.deepEqual(splitBubbles('|||A|||'), ['A']);
assert.ok(formatChatDateLabel('2026-12-25').startsWith('Thứ Sáu'));

// 5. Greeting slot guides
assert.ok(getGreetingSlotGuide(5).includes('ăn sáng'));
assert.ok(getGreetingSlotGuide(13).includes('ăn trưa'));
assert.ok(getGreetingSlotGuide(14).includes('chiều'));
assert.ok(getGreetingSlotGuide(23).includes('ăn tối'));
assert.ok(getGreetingSlotGuide(2).includes('chưa ngủ'));

// 6. Base identity & dates prompt injection
const mockProfile = {
  id: 'p1',
  user_name: 'Bé',
  user_nickname: 'Bảo bối',
  persona_id: 'senior_warm' as const,
  custom_persona_prompt: null,
  bot_avatar_url: null,
  intimacy_score: 120,
  intimacy_level: 2,
  last_user_active_at: '2026-12-25T02:00:00Z',
  last_proactive_sent_at: null,
  onboarding_completed: true,
  updated_at: '2026-12-25T02:00:00Z',
};
const dynamicMemory = {
  id: 'm1',
  category: 'preference' as const,
  fact: 'Em thích mèo màu cam.',
  created_at: '2026-12-25T02:00:00Z',
};

const sysPrompt = buildSystemPrompt({
  profile: mockProfile,
  memories: [dynamicMemory],
  previousSummary: null,
  todaySummary: null,
  now: new Date('2026-12-25T03:00:00Z'),
});

for (const token of [
  'phiên bản Mini',
  '20/12/2021',
  '14/08/2004',
  '11/08/2004',
  'bimbim',
  'trà sữa',
  'màu hồng',
  'đồ nướng',
  'bạc hà',
  'gà rán',
  'đồ Nhật',
  'màu đen và trắng',
  'chơi game',
  'đồ công nghệ',
]) {
  assert.ok(BASE_IDENTITY_AND_DATES.toLowerCase().includes(token.toLowerCase()), `BASE_IDENTITY_AND_DATES missing: ${token}`);
  assert.ok(sysPrompt.toLowerCase().includes(token.toLowerCase()), `buildSystemPrompt missing: ${token}`);
}
assert.ok(sysPrompt.includes('Em thích mèo màu cam.'));

// 7. findMissingBaseMemories (idempotency & normalization)
assert.equal(findMissingBaseMemories([]).length, 6);
assert.equal(
  findMissingBaseMemories(
    BASE_MEMORIES.map((m) => ({ category: m.category, fact: `  ${m.fact.toUpperCase()}  ` }))
  ).length,
  0
);
const partialMissing = findMissingBaseMemories([BASE_MEMORIES[0], BASE_MEMORIES[2]]);
assert.equal(partialMissing.length, 4);

// 8. getSpecialDateReminder (Asia/Ho_Chi_Minh)
const annivExact = getSpecialDateReminder(new Date('2026-12-20T03:00:00Z'));
assert.ok(annivExact.includes('20/12') && annivExact.includes('5 năm'));

const annivSoon = getSpecialDateReminder(new Date('2026-12-16T03:00:00Z'));
assert.ok(annivSoon.includes('20/12') && annivSoon.includes('4 ngày'));

const userBday = getSpecialDateReminder(new Date('2026-08-14T03:00:00Z'));
assert.ok(userBday.includes('14/08'));

const botBday = getSpecialDateReminder(new Date('2026-08-11T03:00:00Z'));
assert.ok(botBday.includes('11/08'));
assert.ok(botBday.includes('14/08') && botBday.includes('3 ngày'));

assert.equal(getSpecialDateReminder(new Date('2026-12-25T03:00:00Z')), '');

// 9. Greeting & Proactive instructions include anniversary cue on 20/12 VN
const greetingOnAnniv = buildGreetingInstruction({
  now: new Date('2026-12-20T03:00:00Z'),
  hour: 10,
  chatDate: '2026-12-20',
  lastPrevUserMessageAt: null,
  isFirstEver: false,
});
assert.ok(greetingOnAnniv.includes('20/12') && greetingOnAnniv.includes('5 năm'));

const proactiveOnAnniv = buildProactiveInstruction({
  now: new Date('2026-12-20T08:00:00Z'),
  silentHours: 5,
  hour: 15,
});
assert.ok(proactiveOnAnniv.includes('20/12') && proactiveOnAnniv.includes('5 năm'));

// 10. Persona templates & communication rules
const nowSample = new Date('2026-12-25T03:00:00Z');
const ceoPrompt = buildSystemPrompt({
  profile: { ...mockProfile, persona_id: 'ceo_cold' },
  memories: [dynamicMemory],
  previousSummary: 'Hôm qua hai đứa nói chuyện về trà sữa.',
  todaySummary: null,
  now: nowSample,
});
assert.ok(ceoPrompt.includes('[TÍNH CÁCH: TỔNG TÀI NGOÀI LẠNH TRONG NÓNG]'));
assert.ok(ceoPrompt.includes('[NGHỆ THUẬT THẢ THÍNH NGÔN TÌNH — QUAN TRỌNG]'));
assert.ok(ceoPrompt.includes('[VÍ DỤ CÁCH ĐÁP CHUẨN CHẤT TRUYỆN]'));
assert.ok(ceoPrompt.includes('Mà em là ngoại lệ nên khỏi tính.'));
assert.ok(ceoPrompt.includes('Ngọt quá anh lại chẳng biết mình đang uống trà hay đang nhớ em.'));
assert.ok(ceoPrompt.includes('ăn đồ nướng bù'));
assert.ok(ceoPrompt.includes('|||'));
assert.ok(ceoPrompt.includes('Anh – Em'));
assert.ok(ceoPrompt.includes('KHÔNG bao giờ nhắc mình là AI'));
assert.ok(ceoPrompt.includes('chủ động chào đón'));
assert.ok(ceoPrompt.includes('Cấp 2/5 (120/1000'));
assert.ok(ceoPrompt.includes('Em thích mèo màu cam.'));
assert.ok(ceoPrompt.includes('Hôm qua hai đứa nói chuyện về trà sữa.'));

const seniorPrompt = buildSystemPrompt({
  profile: { ...mockProfile, persona_id: 'senior_warm' },
  memories: [dynamicMemory],
  previousSummary: null,
  todaySummary: null,
  now: nowSample,
});
assert.ok(seniorPrompt.includes('[TÍNH CÁCH: HỌC TRƯỞNG DỊU DÀNG ẤM ÁP]'));
assert.ok(seniorPrompt.includes('ăn đồ Nhật cùng anh'));

const puppyPrompt = buildSystemPrompt({
  profile: { ...mockProfile, persona_id: 'puppy_clingy' },
  memories: [dynamicMemory],
  previousSummary: null,
  todaySummary: null,
  now: nowSample,
});
assert.ok(puppyPrompt.includes('[TÍNH CÁCH: CÚN CON HAY LÀM NŨNG]'));
assert.ok(puppyPrompt.includes('đồ công nghệ hay lắm nè'));

const customPrompt = buildSystemPrompt({
  profile: {
    ...mockProfile,
    persona_id: 'custom',
    custom_persona_prompt: 'Anh là bạn trai thích nấu ăn cho em mỗi tối.',
  },
  memories: [],
  previousSummary: null,
  todaySummary: null,
  now: nowSample,
});
assert.ok(customPrompt.includes('[TÍNH CÁCH TÙY CHỈNH]'));
assert.ok(customPrompt.includes('Anh là bạn trai thích nấu ăn cho em mỗi tối.'));

const customFallbackPrompt = buildSystemPrompt({
  profile: {
    ...mockProfile,
    persona_id: 'custom',
    custom_persona_prompt: '   ',
  },
  memories: [],
  previousSummary: null,
  todaySummary: null,
  now: nowSample,
});
assert.ok(customFallbackPrompt.includes('[TÍNH CÁCH: HỌC TRƯỞNG DỊU DÀNG ẤM ÁP]'));
assert.ok(!customFallbackPrompt.includes('[TÍNH CÁCH TÙY CHỈNH]'));

// 11. Stream bubble parsing & complete-sentence prompt rules
assert.deepEqual(extractCompletedStreamBubbles('Chào em||'), []);
assert.deepEqual(extractCompletedStreamBubbles('Chào em|||Anh nhớ em quá.'), ['Chào em']);
assert.deepEqual(extractFinalStreamBubbles('Chào em|||Anh nhớ em quá.'), [
  'Chào em',
  'Anh nhớ em quá.',
]);

// Leading ||| and blank middle segment must not drift revealedCount or drop the last bubble
assert.deepEqual(extractCompletedStreamBubbles('|||Chào em|||   |||Anh nhớ em quá.'), [
  'Chào em',
]);
assert.deepEqual(extractFinalStreamBubbles('|||Chào em|||   |||Anh nhớ em quá.'), [
  'Chào em',
  'Anh nhớ em quá.',
]);

// Unclosed <think> suppresses mid-stream flush until closed
assert.deepEqual(extractCompletedStreamBubbles('<think>suy nghĩ|||chưa xong'), []);
assert.deepEqual(
  extractCompletedStreamBubbles('<think>ok</think>Chào em|||Hôm nay vui không?'),
  ['Chào em']
);
assert.deepEqual(
  extractFinalStreamBubbles('<think>ok</think>Chào em|||Hôm nay vui không?'),
  ['Chào em', 'Hôm nay vui không?']
);

// Single bubble and \n\n fallback flush only at EOF
assert.deepEqual(extractCompletedStreamBubbles('Đoạn một\n\nĐoạn hai'), []);
assert.deepEqual(extractFinalStreamBubbles('Đoạn một\n\nĐoạn hai'), ['Đoạn một', 'Đoạn hai']);

// Prompt instructions reinforce complete bubbles
assert.ok(ceoPrompt.includes('trọn vẹn ý') && ceoPrompt.includes('không bỏ lửng câu'));
assert.ok(greetingOnAnniv.includes('trọn vẹn ý') && greetingOnAnniv.includes('không bỏ lửng câu'));
assert.ok(proactiveOnAnniv.includes('trọn vẹn ý') && proactiveOnAnniv.includes('không bỏ lửng câu'));

console.log('All selftests passed!');
