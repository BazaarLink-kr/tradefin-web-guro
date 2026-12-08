import { getLatestReview } from "@/lib/reviews";

// 실시간 알림용 — 가장 최근 확인 기록의 번호 · 바이어 · 상태만 돌려준다(메모 · 별명은 보내지 않는다).
// 부를 때마다 DB를 새로 읽는다(캐시 없음).
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const latest = await getLatestReview();
    return Response.json({ ok: true, latest });
  } catch {
    // 오류 글 · 주소는 내보내지 않는다
    return Response.json({ ok: false, latest: null }, { status: 503 });
  }
}
