"use client";

import { startTransition, useActionState, useRef, type FormEvent } from "react";
import { decide } from "@/app/dunning/actions";
import Notice from "@/components/Notice";

// 승인 · 반려 폼 — 화면 움직임만. 검사 · 승인 코드 비교 · 저장은 서버 액션(decide)이 한다.
// <form action>으로 보내지 않는다(React 19가 칸을 처음 값으로 되돌린다). 누른 단추의 decision 값을 함께 보낸다.

export default function DecisionForm({ draftId }: { draftId: number }) {
  const [state, formAction, pending] = useActionState(decide, { ok: false, message: "" });
  const pinRef = useRef<HTMLInputElement>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(e.currentTarget, submitter);
    if (pinRef.current) pinRef.current.value = ""; // 승인 코드는 보낼 때마다 비운다
    startTransition(() => formAction(data));
  }

  const id = `d${draftId}`;
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-line p-3">
      <input type="hidden" name="draftId" value={draftId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-approver`} className="text-sm font-semibold text-ink">
            승인자 별명
          </label>
          <input
            id={`${id}-approver`}
            name="approver"
            type="text"
            placeholder="실명 대신 별명(20자 이내)"
            className="mt-1 block min-h-11 w-full rounded-md border border-line px-3 text-ink"
          />
        </div>
        <div>
          <label htmlFor={`${id}-pin`} className="text-sm font-semibold text-ink">
            승인 코드
          </label>
          <input
            ref={pinRef}
            id={`${id}-pin`}
            name="pin"
            type="password"
            autoComplete="off"
            className="mt-1 block min-h-11 w-full rounded-md border border-line px-3 text-ink"
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-reason`} className="text-sm font-semibold text-ink">
          반려 사유 <span className="font-normal text-muted">(반려할 때만 · 5–200자)</span>
        </label>
        <textarea
          id={`${id}-reason`}
          name="reason"
          rows={2}
          placeholder="예: 금액 확인 후 다시 작성"
          className="mt-1 block w-full rounded-md border border-line p-3 text-ink"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending}
          className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "처리 중…" : "승인"}
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          disabled={pending}
          className="inline-flex min-h-11 items-center rounded-md border border-warn px-5 font-semibold text-warn hover:bg-surface disabled:opacity-60"
        >
          반려
        </button>
      </div>
      {state.message ? <Notice tone={state.ok ? "ok" : "warn"} title={state.message} /> : null}
    </form>
  );
}
