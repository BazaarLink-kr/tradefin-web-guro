import { db } from "@/lib/db";

// 바이어 데이터 읽기 — Supabase DB(Buyer 표)에서 읽는다.
// 함수 이름 · 인자 · async · 돌려주는 모양은 4일차 그대로 — 부르는 쪽은 바뀌지 않는다.

export type Grade = "S" | "A" | "B" | "C";

export type Buyer = {
  id: string;
  name: string;
  countryCode: string;
  countryKo: string;
  region: string;
  industry: string;
  paymentMethod: string;
  termsDays: number;
  openArUsd: number;
  overdueUsd: number;
  /** 0–1, 받을 돈이 0이면 null */
  pctAr31p: number | null;
  oldestOpenDays: number;
  /** 최근 1년 외상 거래가 없으면 null */
  avgDaysLate12m: number | null;
  /** 0–1 */
  pd30d: number;
  grade: Grade;
  signals: string[];
};

// DB의 grade 칸은 글자(String)라 여기서 Grade 형으로 맞춘다(값은 그대로).
export async function getBuyers(): Promise<Buyer[]> {
  const rows = await db().buyer.findMany({ orderBy: { id: "asc" } });
  return rows as Buyer[];
}

export async function getBuyer(id: string): Promise<Buyer | null> {
  const row = await db().buyer.findUnique({ where: { id: id.trim().toUpperCase() } });
  return row as Buyer | null;
}
