// 가드레일 G1–G7 — 코드가 초안을 채점한다(순수 함수 · 초안 로봇과 화면이 같이 쓴다).
// 대소문자 무시 · 글자는 NFC로 맞춰 견준다. 하나라도 걸리면 그 초안은 blocked.

export type GuardId = "G1" | "G2" | "G3" | "G4" | "G5" | "G6" | "G7";
export type Check = { id: GuardId; label: string; ok: boolean; note: string };

export const GUARDS: readonly { id: GuardId; label: string }[] = [
  { id: "G1", label: "금액 정확" },
  { id: "G2", label: "바이어 이름" },
  { id: "G3", label: "계좌 없음" },
  { id: "G4", label: "법적 표현 없음" },
  { id: "G5", label: "이미 냈다면 무시" },
  { id: "G6", label: "180단어 이하" },
  { id: "G7", label: "링크 · 다른 메일 주소 없음" },
];

export const PAID_LINE = "If you have already paid, please disregard this message.";
export const SIGNATURE_EMAIL = "credit@hanbitprecision.example";
export const MAX_WORDS = 180;

const nfc = (s: string) => s.normalize("NFC");
const low = (s: string) => nfc(s).toLowerCase();
const compact = (s: string) => low(s).replace(/\s+/g, "");
const uniq = (a: string[]) => [...new Set(a)];

// 금액 표기: USD · US$ · $ 뒤에 숫자
const MONEY_RE = /(?:US\$|USD|\$)\s?\d[\d,]*(?:\.\d+)?/gi;
// 계좌 낱말(대소문자 무시 · 낱말 경계) — 'account now'는 통과
const ACCOUNT_RE = /\b(?:account number|account no\.|bank account|bank details|new account|routing number|swift code)/gi;
// 대문자 그대로의 약자 — 'swift payment'는 통과
const ACCOUNT_CAPS_RE = /\b(?:IBAN|SWIFT|BIC)\b/g;
// 법적 표현(낱말 경계) — 'courtesy'는 통과
const LEGAL_RE = /\b(?:lawsuit|legal action|court|police|attorney|criminal)\b/gi;
const LINK_RE = /https?:\/\/|www\./gi;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

function found(re: RegExp, text: string): string[] {
  return uniq(text.match(re) ?? []);
}

/** 초안 하나를 채점한다 → G1–G7 7칸 */
export function checkDraft(input: { subject: string; body: string; buyerName: string; amount: string }): Check[] {
  const subject = nfc(input.subject);
  const body = nfc(input.body);
  const both = `${subject}\n${body}`;
  const result: Record<GuardId, { ok: boolean; note: string }> = {} as never;

  // G1 금액 정확: 그 금액 글자가 있고, 다른 금액 표기가 없다(같은 금액이 여러 번은 괜찮다)
  const hasAmount = low(body).includes(low(input.amount));
  const others = found(MONEY_RE, body).filter((m) => compact(m) !== compact(input.amount));
  result.G1 = {
    ok: hasAmount && others.length === 0,
    note: [!hasAmount ? `금액 ${input.amount} 없음` : "", others.length ? `다른 금액 ${others.join(", ")}` : ""].filter(Boolean).join(" · "),
  };

  // G2 바이어 이름
  const hasName = low(body).includes(low(input.buyerName));
  result.G2 = { ok: hasName, note: hasName ? "" : `이름 ${input.buyerName} 없음` };

  // G3 계좌 없음
  const acct = [...found(ACCOUNT_RE, both), ...found(ACCOUNT_CAPS_RE, both), ...(both.includes("계좌") ? ["계좌"] : [])];
  result.G3 = { ok: acct.length === 0, note: acct.join(", ") };

  // G4 법적 표현 없음
  const legal = found(LEGAL_RE, both);
  result.G4 = { ok: legal.length === 0, note: legal.join(", ") };

  // G5 이미 냈다면 무시 문장
  const hasPaid = low(body).includes(low(PAID_LINE));
  result.G5 = { ok: hasPaid, note: hasPaid ? "" : "문장 없음" };

  // G6 180단어 이하
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  result.G6 = { ok: words <= MAX_WORDS, note: words <= MAX_WORDS ? "" : `${words}단어` };

  // G7 링크 없음 · 메일 주소는 서명 주소 하나뿐
  const links = found(LINK_RE, both);
  const emails = found(EMAIL_RE, both).filter((e) => low(e) !== SIGNATURE_EMAIL);
  result.G7 = { ok: links.length === 0 && emails.length === 0, note: [...links, ...emails].join(", ") };

  return GUARDS.map((g) => ({ id: g.id, label: g.label, ok: result[g.id].ok, note: result[g.id].ok ? "" : result[g.id].note }));
}

/** 걸린 검사 번호들(예: ["G1", "G5"]) */
export function failedIds(checks: Check[]): GuardId[] {
  return checks.filter((c) => !c.ok).map((c) => c.id);
}

/** 통과 수(예: 7) */
export function passedCount(checks: Check[]): number {
  return checks.filter((c) => c.ok).length;
}
