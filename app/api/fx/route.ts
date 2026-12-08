import saved from "@/data/fx_fallback.json";
import { kst } from "@/lib/format";

// 환율 레이더 — USD 기준 KRW · EUR · JPY · CNY. 60초 동안 같은 응답을 다시 쓴다.
// 받지 못하면(시간 초과 · 오류 · 검사 실패) 또는 FX_FORCE_FALLBACK=1이면 data/fx_fallback.json의 최신 블록(대체 값).
export const revalidate = 60;

const PROVIDER = "api.frankfurter.dev";
const ENDPOINT = "https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW,EUR,JPY,CNY";
const QUOTES = ["KRW", "EUR", "JPY", "CNY"] as const;

type Quote = (typeof QUOTES)[number];
type Row = { date: string; base: string; quote: string; rate: number };
type Rates = Record<Quote, number>;

/** 응답 목록 → { date, rates } — 네 통화가 모두 있고 rate가 0보다 큰 수여야 한다. 어긋나면 null */
function parse(rows: unknown): { date: string; rates: Rates } | null {
  if (!Array.isArray(rows)) return null;
  const rates: Partial<Rates> = {};
  let date = "";
  for (const q of QUOTES) {
    const r = rows.find((x): x is Row => typeof x === "object" && x !== null && (x as Row).quote === q);
    if (!r || (r as Row).base !== "USD" || typeof r.rate !== "number" || !Number.isFinite(r.rate) || r.rate <= 0) {
      return null;
    }
    rates[q] = r.rate;
    if (typeof r.date === "string" && r.date > date) date = r.date;
  }
  return date ? { date, rates: rates as Rates } : null;
}

async function fetchLive() {
  try {
    const res = await fetch(ENDPOINT, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return parse(await res.json());
  } catch {
    return null;
  }
}

export async function GET() {
  const now = new Date();
  const stamp = { fetchedAt: now.toISOString(), fetchedAtKst: kst(now, true) };

  const live = process.env.FX_FORCE_FALLBACK === "1" ? null : await fetchLive();
  if (live) {
    return Response.json({ date: live.date, base: "USD", rates: live.rates, ...stamp, provider: PROVIDER, fallback: false });
  }

  const block = parse(saved.latest);
  if (!block) {
    return Response.json({ error: "환율 저장본을 읽지 못했습니다" }, { status: 500 });
  }
  return Response.json({
    date: block.date,
    base: "USD",
    rates: block.rates,
    ...stamp,
    provider: saved.provider,
    fallback: true,
    savedAt: saved.savedAt,
    savedAtKst: kst(saved.savedAt, true),
  });
}
