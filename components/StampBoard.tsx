import Link from "next/link";

// C등급 도장판 — 칸마다 바이어 하나. 기록이 있으면 '확인' 도장(색 + 글자), 없으면 빈칸.
export type Stamp = { id: string; name: string; stamped: boolean };

export default function StampBoard({ stamps }: { stamps: Stamp[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
      {stamps.map((s) => (
        <li key={s.id}>
          <Link
            href={`/buyers/${s.id}`}
            aria-label={`${s.id} ${s.name} — ${s.stamped ? "도장 찍음" : "아직"}`}
            className={`flex min-h-11 flex-col gap-1 rounded-lg border p-3 hover:bg-surface ${
              s.stamped ? "border-grade-c" : "border-dashed border-line"
            }`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="num text-sm font-semibold text-ink">{s.id}</span>
              {s.stamped ? (
                <span className="rounded bg-grade-c px-1.5 text-sm font-semibold text-white">확인</span>
              ) : (
                <span className="rounded border border-line px-1.5 text-sm text-muted">아직</span>
              )}
            </span>
            <span className="truncate text-sm text-muted" title={s.name}>
              {s.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
