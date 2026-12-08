"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

// 승인 · 반려 — 서버가 검사하고, 승인 코드도 서버에서만 견준다. 메일은 보내지 않는다(발송 대기일 뿐).
// pending만 결정할 수 있다. 지우는 코드는 없다. 감사 기록은 create만 쓴다.

type DecideState = { ok: boolean; message: string };

/** 같은 길이로 만든 뒤 견준다(코드 값 · 길이가 시간 차이로 새지 않게) */
function samePin(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export async function decide(prev: DecideState, formData: FormData): Promise<DecideState> {
  // 1. 승인 코드가 설정되어 있는지
  const expected = process.env.APPROVER_PIN?.trim() ?? "";
  if (!expected) return { ok: false, message: "승인 코드가 설정되지 않았습니다" };

  // 2. 입력 검사(앞뒤 공백 제거)
  const id = Number(String(formData.get("draftId") ?? "").trim());
  const decision = String(formData.get("decision") ?? "").trim();
  const approver = String(formData.get("approver") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const pin = String(formData.get("pin") ?? "").trim();

  if (!Number.isInteger(id) || id < 1) return { ok: false, message: "초안 번호가 올바르지 않습니다" };
  if (decision !== "approve" && decision !== "reject") return { ok: false, message: "승인 또는 반려를 골라 주세요" };
  if (approver.length === 0) return { ok: false, message: "승인자 별명을 적어 주세요" };
  if (approver.length > 20) return { ok: false, message: "별명은 20자 이내로 적어 주세요" };
  if (decision === "reject" && reason.length < 5) return { ok: false, message: "반려 사유를 5자 이상 적어 주세요" };
  if (decision === "reject" && reason.length > 200) return { ok: false, message: "반려 사유는 200자 이내로 적어 주세요" };

  // 3. 승인 코드 — 다르면 DB는 아무것도 바꾸지 않는다(감사 기록도 없음). 코드 값은 어디에도 쓰지 않는다
  if (!samePin(pin, expected)) return { ok: false, message: "승인 코드가 다릅니다" };

  // 4. pending인 초안만 바꾸고, 바뀌었을 때만 감사 기록 1줄
  const approve = decision === "approve";
  let changed = false;
  try {
    changed = await db().$transaction(async (tx) => {
      const res = await tx.dunningDraft.updateMany({
        where: { id, status: "pending" },
        data: {
          status: approve ? "approved" : "rejected",
          decidedBy: approver,
          decidedAt: new Date(),
          reason: approve ? null : reason,
        },
      });
      if (res.count === 0) return false;
      const draft = await tx.dunningDraft.findUniqueOrThrow({ where: { id }, select: { buyerId: true } });
      await tx.auditLog.create({
        data: {
          actor: approver,
          action: approve ? "승인" : "반려",
          target: `${draft.buyerId} · 초안 #${id}`,
          detail: approve ? "발송 대기 — 실제 발송 없음" : `사유: ${reason}`,
        },
      });
      return true;
    });
  } catch {
    return { ok: false, message: "저장하지 못했습니다 — 잠시 뒤 다시 눌러 주세요" };
  }
  if (!changed) return { ok: false, message: "이미 처리된 초안입니다" };

  // 5. 화면 새로 그리기
  revalidatePath("/dunning");
  revalidatePath("/audit");
  return { ok: true, message: approve ? "승인했습니다 — 발송 대기(실제 발송 없음)" : "반려했습니다" };
}
