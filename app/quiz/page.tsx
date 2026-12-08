import PageHeader from "@/components/PageHeader";
import QuizGame from "@/components/QuizGame";
import { getQuizQuestions } from "@/lib/quiz";

export const dynamic = "force-dynamic";

export const metadata = { title: "위험 감별사 퀴즈" };

// 위험 감별사 퀴즈 — 요청 때마다 서버가 DB의 바이어에서 새 10문제를 고른다.
export default async function Page() {
  const questions = await getQuizQuestions();

  return (
    <div className="space-y-6">
      <PageHeader
        title="위험 감별사 퀴즈"
        asof="2026-09-30 · (가상) 합성 데이터"
        line="이름을 가린 바이어 10곳의 등급을 맞혀 보세요. 정답은 데이터의 grade 칸 그대로입니다."
      />
      <QuizGame questions={questions} />
    </div>
  );
}
