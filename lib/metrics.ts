import type { Buyer, Grade } from "@/lib/buyers";

// 계산만 하는 순수 함수 — 화면 글자는 만들지 않는다(형식은 lib/format.ts).
// 등급은 데이터의 grade 칸 그대로 쓴다 — pd30d로 다시 매기지 않는다.

export const GRADES: readonly Grade[] = ["S", "A", "B", "C"];

export function isGrade(v: unknown): v is Grade {
  return typeof v === "string" && (GRADES as readonly string[]).includes(v);
}

function sum(buyers: Buyer[], pick: (b: Buyer) => number): number {
  return buyers.reduce((s, b) => s + pick(b), 0);
}

export type Kpis = {
  cCount: number;
  cArUsd: number;
  /** C등급 채권 ÷ 전체 채권(0–1), 전체가 0이면 null */
  cShare: number | null;
  totalArUsd: number;
  totalCount: number;
  overdueUsd: number;
  overdueCount: number;
};

export function kpis(buyers: Buyer[]): Kpis {
  const c = buyers.filter((b) => b.grade === "C");
  const cArUsd = sum(c, (b) => b.openArUsd);
  const totalArUsd = sum(buyers, (b) => b.openArUsd);
  return {
    cCount: c.length,
    cArUsd,
    cShare: totalArUsd > 0 ? cArUsd / totalArUsd : null,
    totalArUsd,
    totalCount: buyers.length,
    overdueUsd: sum(buyers, (b) => b.overdueUsd),
    overdueCount: buyers.filter((b) => b.overdueUsd > 0).length,
  };
}

export function gradeCounts(buyers: Buyer[]): Record<Grade, number> {
  const out: Record<Grade, number> = { S: 0, A: 0, B: 0, C: 0 };
  for (const b of buyers) {
    if (isGrade(b.grade)) out[b.grade] += 1;
  }
  return out;
}

/** pd30d 큰 순, 같으면 id 순 — 원본 배열은 바꾸지 않는다 */
function byRisk(a: Buyer, b: Buyer): number {
  return b.pd30d - a.pd30d || a.id.localeCompare(b.id);
}

export function topRisk(buyers: Buyer[], n = 10): Buyer[] {
  return [...buyers].sort(byRisk).slice(0, n);
}

export type RegionRow = {
  region: string;
  count: number;
  arUsd: number;
  cArUsd: number;
  /** 그 지역 C등급 채권 ÷ 그 지역 채권(0–1), 지역 합이 0이면 null */
  cShare: number | null;
};

export function byRegion(buyers: Buyer[]): RegionRow[] {
  const map = new Map<string, RegionRow>();
  for (const b of buyers) {
    const row = map.get(b.region) ?? { region: b.region, count: 0, arUsd: 0, cArUsd: 0, cShare: null };
    row.count += 1;
    row.arUsd += b.openArUsd;
    if (b.grade === "C") row.cArUsd += b.openArUsd;
    map.set(b.region, row);
  }
  return [...map.values()]
    .map((r) => ({ ...r, cShare: r.arUsd > 0 ? r.cArUsd / r.arUsd : null }))
    .sort((a, b) => b.arUsd - a.arUsd || a.region.localeCompare(b.region));
}

/** grade가 S·A·B·C면 그 등급만, 아니면 전부 — 정렬은 topRisk와 같다 */
export function filterByGrade(buyers: Buyer[], grade: unknown): Buyer[] {
  const list = isGrade(grade) ? buyers.filter((b) => b.grade === grade) : buyers;
  return [...list].sort(byRisk);
}
