import { NextRequest, NextResponse } from 'next/server';
import { getProfile, updateProfile } from '@/lib/db';
import { getLevelInfo, levelProgress } from '@/lib/intimacy';
import { VALID_PERSONA_IDS } from '@/lib/personas';
import type { PersonaId, Profile } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const profile = await getProfile();
    const info = getLevelInfo(profile.intimacy_level);
    return NextResponse.json({
      profile,
      level: {
        level: info.level,
        label: info.label,
        progress: levelProgress(profile.intimacy_score),
      },
    });
  } catch (err) {
    console.error('[GET /api/profile]', err);
    return NextResponse.json({ error: 'Không tải được hồ sơ.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  const current = await getProfile().catch(() => null);
  if (!current) {
    return NextResponse.json({ error: 'Không tìm thấy hồ sơ.' }, { status: 500 });
  }

  const patch: Partial<
    Pick<
      Profile,
      | 'user_name'
      | 'user_nickname'
      | 'persona_id'
      | 'custom_persona_prompt'
      | 'bot_avatar_url'
      | 'onboarding_completed'
      | 'last_user_active_at'
    >
  > = {};

  if ('user_name' in body) {
    if (typeof body.user_name !== 'string') {
      return NextResponse.json({ error: 'Tên không hợp lệ.' }, { status: 400 });
    }
    patch.user_name = body.user_name.trim().slice(0, 40);
  }

  if ('user_nickname' in body) {
    if (typeof body.user_nickname !== 'string' || !body.user_nickname.trim()) {
      return NextResponse.json({ error: 'Biệt danh không được để trống.' }, { status: 400 });
    }
    patch.user_nickname = body.user_nickname.trim().slice(0, 40);
  }

  if ('persona_id' in body) {
    const pid = body.persona_id as PersonaId;
    if (!VALID_PERSONA_IDS.has(pid)) {
      return NextResponse.json({ error: 'Gu bạn trai không hợp lệ.' }, { status: 400 });
    }
    patch.persona_id = pid;
  }

  if ('custom_persona_prompt' in body) {
    if (body.custom_persona_prompt === null) {
      patch.custom_persona_prompt = null;
    } else if (typeof body.custom_persona_prompt === 'string') {
      patch.custom_persona_prompt = body.custom_persona_prompt.trim().slice(0, 2000);
    } else {
      return NextResponse.json({ error: 'Mô tả tính cách không hợp lệ.' }, { status: 400 });
    }
  }

  const nextPersona = patch.persona_id ?? current.persona_id;
  const nextCustom =
    'custom_persona_prompt' in patch ? patch.custom_persona_prompt : current.custom_persona_prompt;
  if (nextPersona === 'custom' && !(nextCustom || '').trim()) {
    return NextResponse.json(
      { error: 'Em hãy viết vài dòng mô tả tính cách cho Miao nhé.' },
      { status: 400 }
    );
  }

  if ('bot_avatar_url' in body) {
    const raw = body.bot_avatar_url;
    if (raw === null || raw === '') {
      patch.bot_avatar_url = null;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      const isHttp = /^https?:\/\/.+/i.test(trimmed);
      const isDataImage = /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(trimmed);
      if (isHttp && trimmed.length <= 2000) {
        patch.bot_avatar_url = trimmed;
      } else if (isDataImage && trimmed.length <= 400_000) {
        patch.bot_avatar_url = trimmed;
      } else {
        return NextResponse.json(
          { error: 'Ảnh đại diện không hợp lệ hoặc dung lượng quá lớn.' },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json({ error: 'Ảnh đại diện không hợp lệ.' }, { status: 400 });
    }
  }

  if ('onboarding_completed' in body) {
    if (typeof body.onboarding_completed !== 'boolean') {
      return NextResponse.json({ error: 'Trạng thái onboarding không hợp lệ.' }, { status: 400 });
    }
    patch.onboarding_completed = body.onboarding_completed;
    if (body.onboarding_completed && !current.onboarding_completed) {
      patch.last_user_active_at = new Date().toISOString();
    }
  }

  try {
    const updated = await updateProfile(patch);
    const info = getLevelInfo(updated.intimacy_level);
    return NextResponse.json({
      profile: updated,
      level: {
        level: info.level,
        label: info.label,
        progress: levelProgress(updated.intimacy_score),
      },
    });
  } catch (err) {
    console.error('[PATCH /api/profile]', err);
    return NextResponse.json({ error: 'Không thể lưu thay đổi.' }, { status: 500 });
  }
}
