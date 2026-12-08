import Link from "next/link";
import DataTable, { type Column } from "@/components/DataTable";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { db } from "@/lib/db";
import { int, kst } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "감사 기록" };

// 블랙박스 — 누가 · 언제 · 무엇을 했는지. 이 기록은 쌓기만 한다(읽기만 하는 쪽 · 지우기 · 고치기 단추 없음).
const ACTIONS = ["초안 작성", "초안 막힘", "승인", "반려"] as const;
const TAKE = 50;

const columns: Column[] = [
  { key: "at", label: "시각" },
  { key: "actor", label: "누가" },
  { key: "action", label: "무엇을" },
  { key: "target", label: "대상" },
  { key: "detail", label: "내용" },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ action?: string | string[] }> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.action) ? sp.action[0] : sp.action;
  const action = (ACTIONS as readonly string[]).includes(raw ?? "") ? (raw as string) : null;
  const where = action ? { action } : {};

  const [total, filtered, logs] = await Promise.all([
    db().auditLog.count(),
    db().auditLog.count({ where }),
    db().auditLog.findMany({ where, orderBy: [{ at: "desc" }, { id: "desc" }], take: TAKE }),
  ]);

  const chips = [{ label: "전체", href: "/audit", value: null as string | null }].concat(
    ACTIONS.map((a) => ({ label: a, href: `/audit?action=${encodeURIComponent(a)}`, value: a })),
  );

  return (
    <div className="space-y-6">
      <PageHeader title="감사 기록" asof="한국 시각 · 최신이 위" line="초안 작성부터 승인 · 반려까지 누가 · 언제 · 무엇을 했는지 남깁니다." />

      <Notice tone="info" title="이 기록은 지우거나 고치지 않습니다" />

      <p className="text-sm text-ink">
        모두 <span className="num font-semibold">{int(total)}줄</span> · 최근 <span className="num">{TAKE}</span>줄까지
        {action ? (
          <>
            {" "}
            · {action} <span className="num">{int(filtered)}줄</span>
          </>
        ) : null}
      </p>

      <nav aria-label="무엇을으로 거르기">
        <ul className="flex flex-wrap gap-2">
          {chips.map((c) => {
            const active = c.value === action;
            return (
              <li key={c.href}>
                <Link
                  href={c.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-md border px-4 text-sm ${
                    active ? "border-accent bg-accent text-white" : "border-line text-ink hover:bg-surface"
                  }`}
                >
                  {c.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <DataTable
        columns={columns}
        caption="감사 기록 — 최신이 위"
        empty="아직 감사 기록이 없습니다"
        rows={logs.map((l) => ({
          at: <span className="num">{kst(l.at, true)}</span>,
          actor: l.actor,
          action: l.action,
          target: <span className="num">{l.target}</span>,
          detail: <span className="break-words">{l.detail}</span>,
        }))}
      />
    </div>
  );
}
