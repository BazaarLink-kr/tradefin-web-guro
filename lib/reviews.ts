import { db } from "@/lib/db";

// 확인 기록 읽기 — 서버 전용(서버 컴포넌트에서만 부른다). 최신이 위.

const NEWEST_FIRST = [{ createdAt: "desc" as const }, { id: "desc" as const }];

export async function getReviews(buyerId: string, take = 20) {
  return db().review.findMany({ where: { buyerId }, orderBy: NEWEST_FIRST, take });
}

export async function getRecentReviews(take = 5) {
  return db().review.findMany({
    orderBy: NEWEST_FIRST,
    take,
    include: { buyer: { select: { name: true } } },
  });
}

/** 가장 최근 기록 하나 — 실시간 알림용(번호 · 바이어 · 상태만) */
export async function getLatestReview() {
  return db().review.findFirst({
    orderBy: NEWEST_FIRST,
    select: { id: true, buyerId: true, status: true },
  });
}

/** 기록이 1건 이상 있는 바이어 id(도장 깨기용) */
export async function getReviewedBuyerIds(): Promise<string[]> {
  const rows = await db().review.groupBy({ by: ["buyerId"] });
  return rows.map((r) => r.buyerId);
}

/** 그 등급 바이어에 남은 가장 최근 기록(엔딩 화면용) */
export async function getLatestReviewForGrade(grade: string) {
  return db().review.findFirst({
    where: { buyer: { grade } },
    orderBy: NEWEST_FIRST,
    include: { buyer: { select: { name: true } } },
  });
}

export type KingRow = { reviewer: string; count: number };

/** 오늘(KST 0시부터) 별명별로 확인한 바이어 수 — 같은 곳은 한 번만 센다. 많은 순, 같으면 별명 순 */
export async function getTodayKings(now = new Date()): Promise<KingRow[]> {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now); // 2026-12-08
  const start = new Date(`${day}T00:00:00+09:00`);
  const rows = await db().review.findMany({
    where: { createdAt: { gte: start } },
    select: { reviewer: true, buyerId: true },
  });
  const map = new Map<string, Set<string>>();
  for (const r of rows) {
    const set = map.get(r.reviewer) ?? new Set<string>();
    set.add(r.buyerId);
    map.set(r.reviewer, set);
  }
  return [...map.entries()]
    .map(([reviewer, set]) => ({ reviewer, count: set.size }))
    .sort((a, b) => b.count - a.count || a.reviewer.localeCompare(b.reviewer, "ko"));
}

// ── 읽어 주는 수첩: 최근 기록을 규칙으로 요약한다(키 · AI 없음) ──

type SummaryInput = { buyerId: string; status: string; memo: string; buyer: { name: string } };

/** 소리로 읽을 사투리 문장 · 화면에 보일 표준어 문장 · 바이어 줄 수 */
export type SpeechSummary = { speech: string[]; screen: string[]; count: number };

// 회사 꼬리(법인 형태)를 뗀다 — 소리로 들을 때 짧게
const SUFFIX =
  /[,\s]+(Co\.,? Ltd\.?|Pvt\. Ltd\.?|Ltd\. Şti\.|Sdn\. Bhd\.|Sp\. z o\.o\.|S\.A\. de C\.V\.|S\.A\.E\.|S\.A\.|GmbH|B\.V\.|JSC|Est\.|LLC|Inc\.|Ltda\.|K\.K\.|AG|plc|PLC|Ltd\.?|Corp\.)$/;

function shortName(name: string): string {
  let n = name.trim().replace(/^PT\s+/, "");
  for (let i = 0; i < 2 && SUFFIX.test(n); i++) n = n.replace(SUFFIX, "");
  return n.trim() || name;
}

// 메모의 첫 마디(첫 마침표 · 줄바꿈 · '—' 앞), 최대 40자
function firstClause(memo: string): string {
  const head = memo.split(/[.!?\n—]|\s-\s/).map((s) => s.trim()).find((s) => s.length > 0) ?? memo.trim();
  const chars = Array.from(head);
  return chars.length > 40 ? chars.slice(0, 40).join("") : head;
}

const SAY: Record<string, string> = {
  "확인 필요": "확인 좀 해 봐야 된데이",
  "확인 완료": "확인 끝났다",
  보류: "일단 보류해 뒀데이",
};

export function speechSummary(recent: SummaryInput[]): SpeechSummary {
  if (recent.length === 0) return { speech: [], screen: [], count: 0 };

  const n = (s: string) => recent.filter((r) => r.status === s).length;
  const counts = [
    { s: "확인 필요", k: "확인 필요가", v: n("확인 필요") },
    { s: "확인 완료", k: "확인 끝난 기", v: n("확인 완료") },
    { s: "보류", k: "보류가", v: n("보류") },
  ].filter((c) => c.v > 0);

  // 같은 바이어는 최신 1건만(들어온 순서 = 최신순), '확인 필요'를 먼저
  const seen = new Set<string>();
  const latest = recent.filter((r) => (seen.has(r.buyerId) ? false : (seen.add(r.buyerId), true)));
  const ordered = [...latest.filter((r) => r.status === "확인 필요"), ...latest.filter((r) => r.status !== "확인 필요")];

  const speech = [
    `최근 확인 기록 ${recent.length}건 있다 아이가.`,
    `${counts.map((c) => `${c.k} ${c.v}건`).join(", ")}이데이.`,
    ...ordered.map((r) => `${shortName(r.buyer.name)} 쪽은 ${SAY[r.status] ?? r.status}. ${firstClause(r.memo)}.`),
    "고마 이까지다.",
  ];
  const screen = [
    `최근 확인 기록 ${recent.length}건 — ${counts.map((c) => `${c.s} ${c.v}건`).join(" · ")}`,
    ...ordered.map((r) => `${r.buyerId} ${shortName(r.buyer.name)} — ${r.status} — ${firstClause(r.memo)}`),
  ];
  return { speech, screen, count: ordered.length };
}

/** 상태 배지 모양: 색 + 글자(색만으로 구분하지 않는다). 확인 필요 warn · 확인 완료 accent · 보류 muted */
const STATUS_STYLE: Record<string, string> = {
  "확인 필요": "border-warn text-warn",
  "확인 완료": "border-accent text-accent",
  보류: "border-line text-muted",
};

export function statusClass(status: string): string {
  return `inline-flex items-center rounded border px-1.5 text-sm font-semibold ${STATUS_STYLE[status] ?? "border-line text-muted"}`;
}
