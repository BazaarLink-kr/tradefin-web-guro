import raw from "@/data/buyers.json";

// 바이어 데이터 읽기 — 지금은 data/buyers.json을 돌려준다.
// async로 두는 까닭: 5일차에 DB로 바꿀 때 이 두 함수의 속만 바뀌고, 부르는 쪽은 그대로다.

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

const BUYERS = raw as Buyer[];

export async function getBuyers(): Promise<Buyer[]> {
  return BUYERS;
}

export async function getBuyer(id: string): Promise<Buyer | null> {
  const key = id.trim().toUpperCase();
  return BUYERS.find((b) => b.id === key) ?? null;
}
