"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

// 퀴즈 점수 남기기 — 검사는 여기(서버)가 한다. 점수는 브라우저가 보내는 값이다(가상 데이터 게임이라 그대로 둔다).

type SaveState = { ok: boolean; message: string };

const TOTAL = 10;

export async function saveQuizScore(prev: SaveState, formData: FormData): Promise<SaveState> {
  const nickname = String(formData.get("nickname") ?? "").trim();
  const score = Number(String(formData.get("score") ?? "").trim());

  if (nickname.length === 0) return { ok: false, message: "별명을 적어 주세요" };
  if (nickname.length > 20) return { ok: false, message: "별명은 20자 이내로 적어 주세요" };
  if (!Number.isInteger(score) || score < 0 || score > TOTAL) return { ok: false, message: "점수가 올바르지 않습니다" };

  try {
    await db().quizScore.create({ data: { nickname, score, total: TOTAL } });
  } catch {
    return { ok: false, message: "저장하지 못했습니다 — 잠시 뒤 다시 눌러 주세요" };
  }

  revalidatePath("/play");
  return { ok: true, message: "명예의 전당에 남겼습니다 — 놀이터에서 볼 수 있습니다" };
}
