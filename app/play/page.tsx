import Link from "next/link";
import BarRow from "@/components/BarRow";
import Crown from "@/components/Crown";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import StampBoard from "@/components/StampBoard";
import { getBuyers } from "@/lib/buyers";
import { int, kst } from "@/lib/format";
import { getHallOfFame } from "@/lib/quiz";
import { getLatestReviewForGrade, getReviewedBuyerIds, getTodayKings } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export const metadata = { title: "확인 놀이터" };

// 확인 놀이터 — 오늘의 확인왕 · C등급 도장 깨기. 숫자는 모두 DB에서 그때그때 센다.
export default async function Page() {
  const [buyers, reviewedIds, kings, fame] = await Promise.all([
    getBuyers(),
    getReviewedBuyerIds(),
    getTodayKings(),
    getHallOfFame(5),
  ]);

  const reviewed = new Set(reviewedIds);
  const stamps = buyers
    .filter((b) => b.grade === "C")
    .map((b) => ({ id: b.id, name: b.name, stamped: reviewed.has(b.id) }));
  const total = stamps.length;
  const got = stamps.filter((s) => s.stamped).length;
  const cleared = total > 0 && got === total;
  const last = cleared ? await getLatestReviewForGrade("C") : null;

  const top = kings[0]?.count ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="확인 놀이터"
        asof="확인 기록 · Supabase DB에서 그때그때 셈"
        line="위험 바이어를 하나씩 확인하며 도장을 모읍니다. 결정은 사람이 합니다."
      />

      <section aria-labelledby="kings" className="space-y-3">
        <h2 id="kings" className="text-lg font-semibold text-ink">
          오늘의 확인왕
        </h2>
        <p className="text-sm text-muted">오늘(한국 시각 0시부터) 별명마다 확인한 바이어 수 — 같은 곳은 한 번만 셉니다</p>
        {kings.length === 0 ? (
          <p className="text-sm text-muted">오늘은 아직 확인 기록이 없습니다</p>
        ) : (
          <div className="rounded-lg border border-line p-4">
            {kings.map((k) => {
              // 같은 수는 같은 등수(3 · 3 · 1곳 → 1 · 1 · 3등)
              const rank = 1 + kings.filter((o) => o.count > k.count).length;
              return (
                <div key={k.reviewer} className="flex items-center gap-2">
                  <span className="w-12 shrink-0">
                    {rank <= 3 ? <Crown rank={rank as 1 | 2 | 3} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <BarRow
                      label={k.reviewer}
                      value={k.count}
                      max={top}
                      strong={rank === 1}
                      display={`${int(k.count)}곳`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="stamps" className="space-y-3">
        <h2 id="stamps" className="text-lg font-semibold text-ink">
          C등급 도장 깨기
        </h2>
        <p className="text-ink">
          도장 <span className="num font-semibold">{int(got)}/{int(total)}</span>
          <span className="text-sm text-muted"> · C등급 바이어에 확인 기록을 남기면 도장 하나</span>
        </p>

        {cleared ? (
          <Notice tone="ok" title={`C등급 ${int(total)}곳을 모두 확인했습니다`}>
            도장판을 다 채웠습니다. 위험 바이어 전부를 사람이 한 번씩 들여다봤다는 뜻입니다.
            {last ? (
              <span className="mt-1 block text-muted">
                마지막 도장: <span className="num">{last.buyerId}</span> · {last.buyer.name} · {last.reviewer} ·{" "}
                <span className="num">{kst(last.createdAt)}</span>
              </span>
            ) : null}
          </Notice>
        ) : null}

        <StampBoard stamps={stamps} />
      </section>

      <section aria-labelledby="fame" className="space-y-3">
        <h2 id="fame" className="text-lg font-semibold text-ink">
          퀴즈 명예의 전당
        </h2>
        <p className="text-sm text-muted">위험 감별사 퀴즈 점수 높은 순 5명 — 같은 점수면 먼저 남긴 사람이 위</p>
        {fame.length === 0 ? (
          <p className="text-sm text-muted">
            아직 남긴 점수가 없습니다 —{" "}
            <Link href="/quiz" className="text-accent underline-offset-2 hover:underline">
              퀴즈 풀러 가기
            </Link>
          </p>
        ) : (
          <ol className="divide-y divide-line rounded-lg border border-line">
            {fame.map((f) => {
              const rank = 1 + fame.filter((o) => o.score > f.score).length;
              return (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                  <span className="w-12 shrink-0">
                    {rank <= 3 ? <Crown rank={rank as 1 | 2 | 3} /> : <span className="num text-sm text-muted">{rank}등</span>}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold text-ink">{f.nickname}</span>
                  <span className="num font-semibold text-ink">
                    {int(f.score)}/{int(f.total)}
                  </span>
                  <span className="num w-full text-right text-sm text-muted sm:w-auto">{kst(f.createdAt)}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
