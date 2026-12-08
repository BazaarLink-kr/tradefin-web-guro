import Link from "next/link";
import BarRow from "@/components/BarRow";
import DataTable, { type Column } from "@/components/DataTable";
import GradeBadge from "@/components/GradeBadge";
import KpiCard from "@/components/KpiCard";
import PageHeader from "@/components/PageHeader";
import { getBuyers, type Buyer, type Grade } from "@/lib/buyers";
import { int, pct, usd } from "@/lib/format";
import { byRegion, filterByGrade, GRADES, gradeCounts, isGrade, kpis, topRisk } from "@/lib/metrics";

export const dynamic = "force-dynamic";

export const metadata = { title: "바이어" };

const ASOF = "2026-09-30 · (가상) 합성 데이터";

function BuyerLink({ buyer, rank }: { buyer: Buyer; rank?: number }) {
  return (
    <div>
      <Link href={`/buyers/${buyer.id}`} className="text-accent underline-offset-2 hover:underline">
        {rank ? `${rank}. ` : ""}
        {buyer.name}
      </Link>
      <div className="num text-xs text-muted">{buyer.id}</div>
    </div>
  );
}

const topColumns: Column[] = [
  { key: "buyer", label: "바이어" },
  { key: "country", label: "나라" },
  { key: "grade", label: "등급" },
  { key: "pd", label: "위험 점수", align: "right" },
  { key: "ar", label: "채권", align: "right" },
  { key: "overdue", label: "연체", align: "right" },
  { key: "signal", label: "첫 신호" },
];

const listColumns: Column[] = topColumns.filter((c) => c.key !== "signal");

function row(b: Buyer, rank?: number) {
  return {
    buyer: <BuyerLink buyer={b} rank={rank} />,
    country: b.countryKo,
    grade: <GradeBadge grade={b.grade} />,
    pd: pct(b.pd30d),
    ar: usd(b.openArUsd),
    overdue: usd(b.overdueUsd),
    signal: b.signals[0] ?? "—",
  };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ grade?: string | string[] }>;
}) {
  const sp = await searchParams;
  const rawGrade = Array.isArray(sp.grade) ? sp.grade[0] : sp.grade;
  const upper = rawGrade?.trim().toUpperCase();
  const selected: Grade | null = isGrade(upper) ? upper : null;

  const buyers = await getBuyers();
  const k = kpis(buyers);
  const counts = gradeCounts(buyers);
  const top = topRisk(buyers, 10);
  const regions = byRegion(buyers);
  const maxAr = Math.max(0, ...regions.map((r) => r.arUsd));
  // C 몫(%)이 가장 큰 지역 하나만 강조
  const strongRegion = regions.reduce<(typeof regions)[number] | null>(
    (best, r) => (r.cShare !== null && (best === null || r.cShare > (best.cShare ?? -1)) ? r : best),
    null,
  )?.region;
  const list = filterByGrade(buyers, selected);

  const chips: { label: string; n: number; href: string; grade: Grade | null }[] = [
    { label: "전체", n: k.totalCount, href: "/buyers", grade: null },
    ...GRADES.map((g) => ({ label: g, n: counts[g], href: `/buyers?grade=${g}`, grade: g })),
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`바이어 ${int(k.totalCount)}곳`}
        asof={ASOF}
        line="위험 점수는 판단을 돕는 값이고, 결정은 사람이 합니다."
      />

      <section aria-label="요약 숫자" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="위험 바이어(C등급)" value={`${int(k.cCount)}곳`} />
        <KpiCard label="C등급 채권" value={usd(k.cArUsd)} sub={`전체의 ${pct(k.cShare)}`} />
        <KpiCard label="전체 채권" value={usd(k.totalArUsd)} sub={`${int(k.totalCount)}곳`} />
        <KpiCard label="연체 금액" value={usd(k.overdueUsd)} sub={`${int(k.overdueCount)}곳`} />
      </section>

      <section aria-labelledby="top-risk" className="space-y-3">
        <h2 id="top-risk" className="text-lg font-semibold text-ink">
          위험 상위 10
        </h2>
        <DataTable columns={topColumns} rows={top.map((b, i) => row(b, i + 1))} caption="위험 점수가 큰 순" />
      </section>

      <section aria-labelledby="by-region" className="space-y-3">
        <h2 id="by-region" className="text-lg font-semibold text-ink">
          지역별 채권
        </h2>
        <div className="rounded-lg border border-line p-4">
          {regions.map((r) => (
            <div key={r.region} className="border-b border-line pb-2 last:border-b-0 last:pb-0">
              <BarRow
                label={r.region}
                value={r.arUsd}
                max={maxAr}
                display={usd(r.arUsd)}
                strong={r.region === strongRegion}
              />
              <p className={`text-xs ${r.region === strongRegion ? "font-semibold text-warn" : "text-muted"}`}>
                C등급 <span className="num">{usd(r.cArUsd)}</span> · <span className="num">{pct(r.cShare)}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="all-list" className="space-y-3">
        <h2 id="all-list" className="text-lg font-semibold text-ink">
          전체 목록
        </h2>
        <nav aria-label="등급으로 거르기">
          <ul className="flex flex-wrap gap-2">
            {chips.map((c) => {
              const active = c.grade === selected;
              return (
                <li key={c.href}>
                  <Link
                    href={c.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-md border px-4 text-sm ${
                      active ? "border-accent bg-accent text-white" : "border-line text-ink hover:bg-surface"
                    }`}
                  >
                    {c.label} <span className="num ml-1">{int(c.n)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <p className="text-sm text-muted">
          {selected ? `${selected}등급` : "전체"} <span className="num">{int(list.length)}곳</span>
        </p>
        <DataTable columns={listColumns} rows={list.map((b) => row(b))} />
      </section>
    </div>
  );
}
