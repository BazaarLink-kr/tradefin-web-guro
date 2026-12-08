// 확인왕 왕관: SVG 그림 + 등수 글자(색만으로 순위를 말하지 않는다). 1등 금 · 2등 은 · 3등 동.
const MEDAL = {
  1: { name: "금관", text: "text-medal-gold" },
  2: { name: "은관", text: "text-medal-silver" },
  3: { name: "동관", text: "text-medal-bronze" },
} as const;

export default function Crown({ rank }: { rank: 1 | 2 | 3 }) {
  const m = MEDAL[rank];
  return (
    <span className={`inline-flex items-center gap-1 ${m.text}`} aria-label={`${rank}등 ${m.name}`}>
      <svg viewBox="0 0 24 20" className="h-5 w-6" aria-hidden="true" focusable="false">
        <path
          d="M2 6 L7 11 L12 3 L17 11 L22 6 L20 16 H4 Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="4" y="17" width="16" height="2.5" rx="1" fill="currentColor" />
        <circle cx="2" cy="5" r="1.6" fill="currentColor" />
        <circle cx="12" cy="2" r="1.6" fill="currentColor" />
        <circle cx="22" cy="5" r="1.6" fill="currentColor" />
      </svg>
      <span className="num text-xs font-semibold" aria-hidden="true">
        {rank}등
      </span>
    </span>
  );
}
