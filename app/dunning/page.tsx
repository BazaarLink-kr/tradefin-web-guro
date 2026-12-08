import Link from "next/link";
import DecisionForm from "@/components/DecisionForm";
import GradeBadge from "@/components/GradeBadge";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { db } from "@/lib/db";
import { int, kst, usd } from "@/lib/format";
import { GUARDS, type Check } from "@/lib/guardrails";

export const dynamic = "force-dynamic";

export const metadata = { title: "독촉 승인" };

// 승인 관제탑 — AI(초안 로봇)가 써 둔 초안을 사람이 승인 · 반려한다. 실제 발송은 없다.
const TABS = [
  { key: "pending", label: "대기" },
  { key: "approved", label: "승인" },
  { key: "rejected", label: "반려" },
  { key: "blocked", label: "막힘" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function asChecks(v: unknown): Check[] {
  // DB의 Json 칸 → 7칸(모양이 어긋나면 '확인 필요'로)
  const list = Array.isArray(v) ? (v as Partial<Check>[]) : [];
  return GUARDS.map((g) => {
    const c = list.find((x) => x?.id === g.id);
    return c
      ? { id: g.id, label: g.label, ok: c.ok === true, note: String(c.note ?? "") }
      : { id: g.id, label: g.label, ok: false, note: "확인 필요" };
  });
}

function CheckGrid({ checks }: { checks: Check[] }) {
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {checks.map((c) => (
        <li key={c.id} className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-surface px-2 py-1.5 text-sm">
          <span className="num font-semibold text-ink">{c.id}</span>
          <span className="text-ink">{c.label}</span>
          <span className={`font-semibold ${c.ok ? "text-grade-s" : "text-warn"}`}>{c.ok ? "통과" : "걸림"}</span>
          {!c.ok && c.note ? <span className="w-full break-words text-muted">{c.note}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab: TabKey = TABS.some((t) => t.key === raw) ? (raw as TabKey) : "pending";

  const [groups, drafts] = await Promise.all([
    db().dunningDraft.groupBy({ by: ["status"], _count: { _all: true } }),
    db().dunningDraft.findMany({
      where: { status: tab },
      orderBy: [{ overdueUsd: "desc" }, { id: "asc" }],
      include: { buyer: { select: { name: true, grade: true } } },
    }),
  ]);
  const count = (k: string) => groups.find((g) => g.status === k)?._count._all ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="독촉 승인" asof="2026-09-30 · (가상) 합성 데이터" line="초안은 AI가, 결정은 사람이 합니다." />

      <Notice tone="warn" title="AI는 초안까지만 — 승인해도 메일은 나가지 않습니다(실제 발송 없음)" />

      <nav aria-label="초안 상태">
        <ul className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const active = t.key === tab;
            return (
              <li key={t.key}>
                <Link
                  href={t.key === "pending" ? "/dunning" : `/dunning?tab=${t.key}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-md border px-4 text-sm ${
                    active ? "border-accent bg-accent text-white" : "border-line text-ink hover:bg-surface"
                  }`}
                >
                  {t.label} <span className="num ml-1">{int(count(t.key))}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {drafts.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">
          {TABS.find((t) => t.key === tab)?.label} 초안이 없습니다
          {tab === "pending" && count("pending") + count("approved") + count("rejected") + count("blocked") === 0
            ? " — 초안 로봇(npm run drafts)을 사람이 터미널에서 돌리면 여기에 쌓입니다"
            : ""}
        </p>
      ) : (
        <ul className="space-y-4">
          {drafts.map((d) => {
            const checks = asChecks(d.checks);
            const shown = d.status === "blocked" ? checks.filter((c) => !c.ok) : checks;
            return (
              <li key={d.id} className="space-y-3 rounded-lg border border-line p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/buyers/${d.buyerId}`} className="font-semibold text-accent underline-offset-2 hover:underline">
                    <span className="num">{d.buyerId}</span> · {d.buyer.name}
                  </Link>
                  <GradeBadge grade={d.buyer.grade} />
                  <span className="text-sm text-ink">
                    <span className="num">{d.stage}</span> · <span className="num">{d.tone}</span>
                  </span>
                  <span className="num text-sm font-semibold text-ink">연체 {usd(d.overdueUsd)}</span>
                  <span className="text-sm text-muted">
                    초안 #<span className="num">{d.id}</span> · <span className="num">{kst(d.createdAt)}</span>
                  </span>
                </div>

                <p className="rounded-md bg-surface p-2 text-sm text-ink">
                  <span className="font-semibold">요약</span> {d.summaryKo}
                </p>

                <div className="rounded-md border border-line p-3">
                  <p className="break-words font-semibold text-ink">{d.subject}</p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{d.body}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">
                    {d.status === "blocked" ? "걸린 검사" : "검사 G1–G7"}
                  </p>
                  <CheckGrid checks={shown} />
                </div>

                {d.status === "pending" ? <DecisionForm draftId={d.id} /> : null}
                {d.status === "approved" ? (
                  <p className="text-sm text-ink">
                    <span className="font-semibold text-accent">발송 대기 — 실제 발송 없음</span> · {d.decidedBy} ·{" "}
                    <span className="num">{d.decidedAt ? kst(d.decidedAt) : "—"}</span>
                  </p>
                ) : null}
                {d.status === "rejected" ? (
                  <p className="text-sm text-ink">
                    <span className="font-semibold text-warn">반려</span> · 사유: {d.reason} · {d.decidedBy} ·{" "}
                    <span className="num">{d.decidedAt ? kst(d.decidedAt) : "—"}</span>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
