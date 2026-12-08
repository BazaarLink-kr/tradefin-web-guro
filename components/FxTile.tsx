"use client";

import { useEffect, useState } from "react";
import { fx, int, krw, usd } from "@/lib/format";

// 환율 레이더 타일 — 화면 움직임만. 달러 합은 서버(app/page.tsx)가 계산해 props로 준다.
// 마운트할 때 한 번, 그 뒤 60초마다 /api/fx를 받는다. 원화 = Math.round(usd × rate) 한 번만.

type FxResponse = {
  date: string;
  base: "USD";
  rates: { KRW: number; EUR: number; JPY: number; CNY: number };
  fetchedAt: string;
  fetchedAtKst: string;
  provider: string;
  fallback: boolean;
  savedAt?: string;
  savedAtKst?: string;
};

const REFRESH_MS = 60_000;

function toKrw(amountUsd: number, rate: number): number {
  return Math.round(amountUsd * rate);
}

/** 차이 글자: +12,345원 · -12,345원 · 0원 */
function signedKrw(v: number): string {
  return v > 0 ? `+${krw(v)}` : krw(v);
}

export default function FxTile({
  cArUsd,
  overdueUsd,
  overdueCount,
  base,
}: {
  cArUsd: number;
  overdueUsd: number;
  overdueCount: number;
  base: { date: string; krw: number };
}) {
  const [data, setData] = useState<FxResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    async function load() {
      try {
        const res = await fetch("/api/fx");
        if (!res.ok) throw new Error(String(res.status));
        const json = (await res.json()) as FxResponse;
        if (!stopped) {
          setData(json);
          setFailed(false);
        }
      } catch {
        if (!stopped) setFailed(true); // 받아 둔 값이 있으면 그대로 보여 준다
      }
    }
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  const rate = data?.rates.KRW;
  const cToday = rate ? toKrw(cArUsd, rate) : null;
  const cBase = toKrw(cArUsd, base.krw);
  const baseLabel = base.date.slice(5).replace("-", "/").replace(/^0/, ""); // 2026-09-30 → 9/30

  return (
    <section aria-labelledby="fx-title" className="rounded-lg border border-line bg-surface p-4">
      <h2 id="fx-title" className="text-sm font-semibold text-muted">
        지금 환율로 본 원화
      </h2>

      {!data ? (
        <p className="mt-2 text-ink">{failed ? "환율을 받지 못했습니다 — 60초 뒤 다시 받습니다" : "환율 받는 중…"}</p>
      ) : (
        <div className="mt-1 space-y-2">
          <div>
            <p className="num text-3xl font-bold text-ink">{krw(cToday)}</p>
            <p className="text-sm text-muted">
              C등급 <span className="num">{usd(cArUsd)}</span> × 오늘 환율
            </p>
          </div>

          <p className="text-sm text-ink">
            <span className="num">1 USD = {fx(rate)}</span> · <span className="num">{data.date}</span> · {data.provider} · 받은
            시각 <span className="num">{data.fetchedAtKst.slice(11)}</span>
          </p>

          <p className="text-sm text-ink">
            <span className="num">
              {baseLabel} 기준 {fx(base.krw)}
            </span>{" "}
            → C등급 <span className="num">{usd(cArUsd)}</span> = <span className="num">{krw(cBase)}</span>
            {cToday !== null ? (
              <>
                {" "}
                · 오늘 − {baseLabel} <span className="num font-semibold">{signedKrw(cToday - cBase)}</span>
              </>
            ) : null}
          </p>

          <p className="text-sm text-ink">
            연체 <span className="num">{int(overdueCount)}곳</span> <span className="num">{usd(overdueUsd)}</span> ={" "}
            <span className="num">{krw(rate ? toKrw(overdueUsd, rate) : null)}</span>(오늘 환율)
          </p>

          {data.fallback ? (
            <p>
              <span className="inline-flex items-center rounded border border-warn px-1.5 text-sm font-semibold text-warn">
                대체 값 · 저장 시각 <span className="num ml-1">{data.savedAtKst}</span>
              </span>
            </p>
          ) : null}
          {failed ? <p className="text-sm text-warn">새 환율을 받지 못해 마지막으로 받은 값을 보여 줍니다</p> : null}

          <p className="text-xs text-muted">환율은 참고값입니다 — 결제 · 회계 기준이 아닙니다</p>
        </div>
      )}
    </section>
  );
}
