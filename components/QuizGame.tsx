"use client";

import { startTransition, useActionState, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveQuizScore } from "@/app/quiz/actions";
import GradeBadge from "@/components/GradeBadge";
import Notice from "@/components/Notice";
import type { Grade } from "@/lib/buyers";
import type { QuizQuestion } from "@/lib/quiz";

// 위험 감별사 퀴즈 — 고르기 · 점수만 여기서. 문제 · 정답은 서버가 만들어 props로 준다.

const CHOICES: Grade[] = ["S", "A", "B", "C"];

function titleFor(score: number, total: number): string {
  if (score === total) return "위험 감별 달인";
  if (score >= total - 2) return "위험 감별사";
  if (score >= Math.ceil(total / 2)) return "수습 감별사";
  return "새내기 감별사";
}

// 판마다 key를 바꿔 한 판의 상태(고른 등급 · 저장 결과)를 통째로 새로 시작한다
export default function QuizGame({ questions }: { questions: QuizQuestion[] }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [round, setRound] = useState(0);

  function again() {
    setRound((r) => r + 1);
    startRefresh(() => router.refresh()); // 서버가 새 10문제를 고른다
  }

  if (refreshing) return <p className="text-muted">새 문제를 고르는 중…</p>;
  return <QuizRound key={round} questions={questions} onAgain={again} />;
}

function QuizRound({ questions, onAgain }: { questions: QuizQuestion[]; onAgain: () => void }) {
  const [idx, setIdx] = useState(0); // 지금 문제(0부터)
  const [picks, setPicks] = useState<Grade[]>([]); // 고른 등급(문제 순서대로)
  const [revealed, setRevealed] = useState(false); // 지금 문제의 정답을 보여 주는 중
  const [done, setDone] = useState(false); // 결과 화면
  const [state, formAction, saving] = useActionState(saveQuizScore, { ok: false, message: "" });

  const total = questions.length;
  const score = picks.filter((p, i) => p === questions[i]?.answer).length;

  function pick(g: Grade) {
    setPicks((p) => [...p.slice(0, idx), g]);
    setRevealed(true);
  }

  function next() {
    if (idx >= total - 1) {
      setDone(true);
      return;
    }
    setIdx(idx + 1);
    setRevealed(false);
  }


  function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  // 결과 화면
  if (done) {
    return (
      <section aria-labelledby="quiz-result" className="space-y-4">
        <div className="rounded-lg border border-line p-4">
          <p id="quiz-result" className="text-2xl font-bold text-ink">
            <span className="num">
              {total}문제 중 {score}개
            </span>{" "}
            — {titleFor(score, total)}
          </p>
          <p className="mt-1 text-sm text-muted">등급은 데이터의 grade 칸 그대로입니다. 판단을 돕는 연습이고, 결정은 사람이 합니다.</p>
        </div>

        {state.ok ? null : (
          <form onSubmit={onSave} className="space-y-2 rounded-lg border border-line p-4">
            <input type="hidden" name="score" value={score} />
            <label htmlFor="quiz-nickname" className="text-sm font-semibold text-ink">
              명예의 전당에 남기기
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="quiz-nickname"
                name="nickname"
                type="text"
                placeholder="실명 대신 별명"
                className="min-h-11 min-w-0 flex-1 rounded-md border border-line px-3 text-ink"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-semibold text-white disabled:opacity-60"
              >
                {saving ? "저장 중…" : "점수 남기기"}
              </button>
            </div>
          </form>
        )}
        {state.message ? <Notice tone={state.ok ? "ok" : "warn"} title={state.message} /> : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAgain}
            className="inline-flex min-h-11 items-center rounded-md border border-accent px-4 font-semibold text-accent hover:bg-surface"
          >
            다시 하기(새 문제)
          </button>
          <Link
            href="/play"
            className="inline-flex min-h-11 items-center rounded-md border border-line px-4 text-ink hover:bg-surface"
          >
            명예의 전당 보기
          </Link>
        </div>
      </section>
    );
  }

  const q = questions[idx];
  const mine = revealed ? picks[idx] : null;
  const right = mine === q.answer;

  return (
    <section aria-labelledby="quiz-q" className="space-y-4">
      <p className="text-sm text-muted">
        <span className="num">
          {idx + 1} / {total}
        </span>{" "}
        · 맞힌 수 <span className="num">{score}</span>
      </p>

      <div className="rounded-lg border border-line p-4">
        <h2 id="quiz-q" className="text-lg font-semibold text-ink">
          이 바이어의 등급은?
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          {q.hints.map((h) => (
            <div key={h.label} className="rounded-md bg-surface p-3">
              <dt className="text-sm text-muted">{h.label}</dt>
              <dd className="num mt-1 font-semibold text-ink">{h.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm font-semibold text-ink">위험 신호</p>
        <ul className="mt-1 list-disc pl-5 text-sm text-ink">
          {q.signals.length === 0 ? <li>없음</li> : q.signals.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>

      {revealed ? (
        <div className="space-y-3">
          <Notice tone={right ? "ok" : "warn"} title={right ? "맞혔습니다" : `아쉽습니다 — 고른 등급 ${mine}`}>
            <span className="flex flex-wrap items-center gap-2">
              정답 <GradeBadge grade={q.answer} /> ·{" "}
              <Link href={`/buyers/${q.id}`} className="text-accent underline-offset-2 hover:underline">
                <span className="num">{q.id}</span> {q.name}
              </Link>
            </span>
          </Notice>
          <button
            type="button"
            onClick={next}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-accent px-4 font-semibold text-white sm:w-auto"
          >
            {idx === total - 1 ? "결과 보기" : "다음 문제"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="등급 고르기">
          {CHOICES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => pick(g)}
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-line text-lg font-bold text-ink hover:bg-surface"
            >
              {g}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
