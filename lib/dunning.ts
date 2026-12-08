import type { Grade } from "@/lib/buyers";

// 독촉 계산 — 단계 · 말투 · 금액 글자 · 대상 고르기. 순수 함수(초안 로봇과 화면이 같이 쓴다).
// 숫자 · 단계 · 말투는 모두 여기서 코드로 정한다(AI 엔진에게 맡기지 않는다).

export type Stage = "D+7" | "D+15" | "D+30";
export type Tone = "T1" | "T2" | "T3";
export type StageOrWait = Stage | "대기" | "확인 필요";
export type ToneMatrix = Record<Stage, Record<Grade, Tone>>;

export const STAGES: readonly Stage[] = ["D+7", "D+15", "D+30"];
export const TONES: readonly Tone[] = ["T1", "T2", "T3"];
const GRADES: readonly Grade[] = ["S", "A", "B", "C"];

/** 밀린 날 수(가장 오래 밀린 인보이스) → 단계: 30 이상 D+30 · 15–29 D+15 · 7–14 D+7 · 1–6 대기 · 0 이하 확인 필요 */
export function stageFor(oldestOpenDays: number): StageOrWait {
  if (!Number.isFinite(oldestOpenDays) || oldestOpenDays <= 0) return "확인 필요";
  if (oldestOpenDays >= 30) return "D+30";
  if (oldestOpenDays >= 15) return "D+15";
  if (oldestOpenDays >= 7) return "D+7";
  return "대기";
}

/** data/tone_matrix.csv 글 → 단계 × 등급 → 말투. 열은 stage,S,A,B,C 그대로여야 한다 */
export function parseToneMatrix(csv: string): ToneMatrix {
  const lines = csv
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const header = lines[0]?.split(",").map((s) => s.trim());
  if (!header || header.join(",") !== "stage,S,A,B,C") throw new Error("말투 표의 첫 줄이 stage,S,A,B,C가 아닙니다");

  const out: Partial<ToneMatrix> = {};
  for (const line of lines.slice(1)) {
    const [stage, ...cells] = line.split(",").map((s) => s.trim());
    if (!(STAGES as readonly string[]).includes(stage)) throw new Error(`말투 표에 모르는 단계가 있습니다: ${stage}`);
    const row = {} as Record<Grade, Tone>;
    GRADES.forEach((g, i) => {
      const t = cells[i];
      if (!(TONES as readonly string[]).includes(t)) throw new Error(`말투 표 ${stage} · ${g} 칸이 T1 · T2 · T3가 아닙니다`);
      row[g] = t as Tone;
    });
    out[stage as Stage] = row;
  }
  for (const s of STAGES) if (!out[s]) throw new Error(`말투 표에 ${s} 줄이 없습니다`);
  return out as ToneMatrix;
}

const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 연체 금액 글자: 12345 → "USD 12,345.00" */
export function amountText(usd: number): string {
  return `USD ${money.format(usd)}`;
}

export type DraftBuyer = { id: string; name: string; grade: string; overdueUsd: number; oldestOpenDays: number };

export type DraftTarget = {
  id: string;
  name: string;
  grade: Grade;
  stage: Stage;
  tone: Tone;
  overdueUsd: number;
  oldestOpenDays: number;
  amount: string;
};

export type DraftPlan = {
  overdueCount: number; // 연체 곳 수(overdueUsd > 0)
  targets: DraftTarget[]; // 독촉 대상 전부(이미 초안 있는 곳 포함) — 연체 큰 순, 같으면 번호 순
  waiting: DraftBuyer[]; // 대기(1–6일) — 밀린 날 적은 순, 같으면 번호 순
  unknown: DraftBuyer[]; // 확인 필요(밀린 날 0 이하 · 등급을 모름)
  already: DraftTarget[]; // 이미 초안 있음(상태와 상관없이)
  todo: DraftTarget[]; // 새로 쓸 초안
};

/** 대상 · 단계 · 말투 · 순서를 정한다. existing = 이미 초안이 있는 바이어 번호 */
export function planDrafts(buyers: DraftBuyer[], matrix: ToneMatrix, existing: Set<string>): DraftPlan {
  const overdue = buyers.filter((b) => b.overdueUsd > 0);
  const targets: DraftTarget[] = [];
  const waiting: DraftBuyer[] = [];
  const unknown: DraftBuyer[] = [];

  for (const b of overdue) {
    const stage = stageFor(b.oldestOpenDays);
    if (stage === "대기") {
      waiting.push(b);
      continue;
    }
    if (stage === "확인 필요" || !(GRADES as readonly string[]).includes(b.grade)) {
      unknown.push(b);
      continue;
    }
    const grade = b.grade as Grade;
    targets.push({
      id: b.id,
      name: b.name,
      grade,
      stage,
      tone: matrix[stage][grade],
      overdueUsd: b.overdueUsd,
      oldestOpenDays: b.oldestOpenDays,
      amount: amountText(b.overdueUsd),
    });
  }

  targets.sort((a, b) => b.overdueUsd - a.overdueUsd || a.id.localeCompare(b.id));
  waiting.sort((a, b) => a.oldestOpenDays - b.oldestOpenDays || a.id.localeCompare(b.id));
  unknown.sort((a, b) => a.id.localeCompare(b.id));

  return {
    overdueCount: overdue.length,
    targets,
    waiting,
    unknown,
    already: targets.filter((t) => existing.has(t.id)),
    todo: targets.filter((t) => !existing.has(t.id)),
  };
}

/** 개수 세기(dry-run 줄용) */
export function countBy<T extends string>(items: { [k: string]: unknown }[], key: string, values: readonly T[]) {
  const out = Object.fromEntries(values.map((v) => [v, 0])) as Record<T, number>;
  for (const it of items) {
    const v = it[key] as T;
    if (v in out) out[v] += 1;
  }
  return out;
}
