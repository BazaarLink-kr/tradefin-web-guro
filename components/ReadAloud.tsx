"use client";

import { useEffect, useState } from "react";

// 읽어 주는 수첩 — 브라우저 내장 읽기(speechSynthesis) · 키 없음.
// speech: 소리로 읽을 문장(경상도 말투 요약) · screen: 화면에 보일 표준어 요약. 둘 다 서버에서 만들어 받는다.
// 단추를 눌렀을 때만 읽는다. 읽은 글은 어디에도 저장하거나 보내지 않는다.

// 기기에 깔린 한국어 여성 목소리를 먼저 고른다(이름은 기기마다 다르다)
const FEMALE = /SunHi|Heami|Yuna|Sora|female|여성|Google 한국/i;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const ko = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("ko"));
  return ko.find((v) => FEMALE.test(v.name)) ?? ko[0];
}

function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" strokeLinejoin="round" />
      <path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" strokeLinecap="round" />
    </svg>
  );
}

export default function ReadAloud({ speech, screen, count }: { speech: string[]; screen: string[]; count: number }) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const ok = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
    setSupported(ok);
    if (!ok) return;
    window.speechSynthesis.getVoices(); // 목소리 목록을 미리 불러 둔다(Chrome은 처음에 빈 목록)
    return () => window.speechSynthesis.cancel();
  }, []);

  function onClick() {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const voice = pickVoice();
    speech.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      if (voice) u.voice = voice;
      u.pitch = 1.1;
      u.rate = 0.95;
      if (i === speech.length - 1) {
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
      }
      synth.speak(u);
    });
    setSpeaking(true);
  }

  if (speech.length === 0) return null;

  return (
    <div className="space-y-3">
      {supported === false ? (
        <p className="text-sm text-muted">이 브라우저는 읽어 주기를 지원하지 않습니다 — Chrome · Edge에서 열어 주세요</p>
      ) : (
        <button
          type="button"
          onClick={onClick}
          disabled={supported === null}
          aria-pressed={speaking}
          className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold sm:w-auto disabled:opacity-60 ${
            speaking ? "border-2 border-warn bg-bg text-warn" : "border-2 border-accent bg-accent text-white hover:opacity-90"
          }`}
        >
          <SpeakerIcon />
          {speaking ? "멈추기" : <span>읽어 줘 · 주요 내용 <span className="num">{count}</span>건</span>}
        </button>
      )}

      <div className="rounded-lg bg-surface p-3">
        <p className="text-sm font-semibold text-ink">들을 내용(요약)</p>
        <ul className="mt-1 space-y-0.5 text-sm text-muted">
          {screen.map((line, i) => (
            <li key={i} className="break-words">
              {line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
