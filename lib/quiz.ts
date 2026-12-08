import { getBuyers, type Buyer, type Grade } from "@/lib/buyers";
import { db } from "@/lib/db";
import { int, pct, usd } from "@/lib/format";

// 위험 감별사 퀴즈 — 서버에서 문제를 고르고 힌트 글자를 만든다.
// 정답은 데이터의 grade 칸 그대로(다시 계산하지 않는다). 위험 점수(pd30d)는 등급을 거의 알려 주므로 힌트에서 뺀다.

export const QUIZ_TOTAL = 10;

// 등급별 문제 수 — C등급이 적으니 고르게 뽑는다(합 10)
const QUOTA: Record<Grade, number> = { C: 3, B: 2, A: 2, S: 3 };

export type QuizQuestion = {
  no: number;
  answer: Grade;
  id: string;
  name: string;
  hints: { label: string; value: string }[];
  signals: string[];
};

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function toQuestion(b: Buyer, i: number): QuizQuestion {
  return {
    no: i + 1,
    answer: b.grade,
    id: b.id,
    name: b.name,
    hints: [
      { label: "연체 금액", value: usd(b.overdueUsd) },
      { label: "31일 넘긴 채권 비중", value: pct(b.pctAr31p) },
      { label: "가장 오래 밀린 인보이스", value: `${int(b.oldestOpenDays)}일` },
      { label: "최근 1년 평균 지연", value: b.avgDaysLate12m === null ? "—" : `${b.avgDaysLate12m.toFixed(1)}일` },
    ],
    signals: b.signals.slice(0, 2),
  };
}

export async function getQuizQuestions(): Promise<QuizQuestion[]> {
  const buyers = await getBuyers();
  const picked: Buyer[] = [];
  for (const g of Object.keys(QUOTA) as Grade[]) {
    picked.push(...shuffle(buyers.filter((b) => b.grade === g)).slice(0, QUOTA[g]));
  }
  // 어느 등급이 모자라면 남은 바이어로 10문제를 채운다
  if (picked.length < QUIZ_TOTAL) {
    const used = new Set(picked.map((b) => b.id));
    picked.push(...shuffle(buyers.filter((b) => !used.has(b.id))).slice(0, QUIZ_TOTAL - picked.length));
  }
  return shuffle(picked).map(toQuestion);
}

/** 명예의 전당 — 점수 높은 순, 같으면 먼저 남긴 사람이 위 */
export async function getHallOfFame(take = 5) {
  return db().quizScore.findMany({
    orderBy: [{ score: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    take,
  });
}
