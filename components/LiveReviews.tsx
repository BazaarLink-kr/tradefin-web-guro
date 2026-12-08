"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Notice from "@/components/Notice";

// 실시간 '띵!' — 10초마다 /api/reviews/latest에 묻고, 새 기록이 있으면 화면 안 알림 + 목록 새로 고침.
// 소리 · 바탕화면 알림은 사람이 '소리 · 알림 켜기'를 누른 뒤에만(브라우저가 그 전에는 막는다).
// 바탕화면 알림은 PC 브라우저 전용 — 실패하면 화면 안 알림만 남는다.

type Latest = { id: number; buyerId: string; status: string } | null;

const POLL_MS = 10_000;

function ding(ctx: AudioContext) {
  // 소리 파일 없이 코드로 만든 두 음 '띵-동'
  const now = ctx.currentTime;
  [
    { f: 880, t: 0 },
    { f: 1320, t: 0.15 },
  ].forEach(({ f, t }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, now + t);
    gain.gain.exponentialRampToValueAtTime(0.3, now + t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + t);
    osc.stop(now + t + 0.55);
  });
}

export default function LiveReviews({ initialId }: { initialId: number | null }) {
  const router = useRouter();
  const lastId = useRef<number | null>(initialId);
  const audio = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  const [news, setNews] = useState<{ text: string; n: number } | null>(null);

  useEffect(() => {
    let stopped = false;

    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/reviews/latest", { cache: "no-store" });
        if (!res.ok) return;
        const { latest } = (await res.json()) as { latest: Latest };
        if (stopped || !latest || latest.id === lastId.current) return;
        if (lastId.current !== null && latest.id < lastId.current) return;
        lastId.current = latest.id;

        const text = `새 확인 기록: ${latest.buyerId} · ${latest.status}`;
        setNews((prev) => ({ text, n: (prev?.n ?? 0) + 1 }));
        router.refresh(); // 목록 · 읽어 주기 요약을 서버에서 새로 그린다

        if (audio.current) ding(audio.current);
        if (audio.current && "Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("한빛정밀 웹 작업대", { body: text });
          } catch {
            // Android Chrome 등은 여기서 실패 — 화면 안 알림만 남긴다
          }
        }
      } catch {
        // 네트워크가 잠깐 끊겨도 다음 차례에 다시 묻는다
      }
    }

    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);

  async function turnOn() {
    const Ctx = window.AudioContext;
    if (Ctx) {
      audio.current ??= new Ctx();
      await audio.current.resume();
      ding(audio.current); // 켜졌다는 확인 소리
    }
    if ("Notification" in window && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        // 권한을 물을 수 없는 브라우저 — 소리 · 화면 안 알림만
      }
    }
    setOn(true);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">새 기록을 10초마다 확인합니다</span>
        {on ? (
          <span className="rounded border border-grade-s px-1.5 text-sm font-semibold text-grade-s">소리 · 알림 켜짐</span>
        ) : (
          <button
            type="button"
            onClick={turnOn}
            className="inline-flex min-h-11 items-center rounded-md border border-line px-4 text-sm text-ink hover:bg-surface"
          >
            소리 · 알림 켜기
          </button>
        )}
      </div>
      {news ? (
        <Notice tone="info" title={news.text}>
          {news.n > 1 ? (
            <>
              이 화면을 연 뒤로 새 기록 <span className="num">{news.n}</span>번 — 아래 목록은 이미 새로 고쳤습니다.
            </>
          ) : (
            "아래 목록은 이미 새로 고쳤습니다."
          )}
        </Notice>
      ) : null}
    </div>
  );
}
