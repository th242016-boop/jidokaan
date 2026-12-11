const DRAFT_KEY = "jidokaan-live-chat-inquiry-v1";
const MAX_LENGTH = 4800;

/** Carry the editable exchange to the owner's inquiry form only when the customer opens it. */
export function prepareLiveChatInquiry(messages: readonly { role: "user" | "assistant"; content: string }[]) {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
    const lines = messages.map(({ role, content }) => `${role === "user" ? "Q" : "AI"}: ${content.trim()}`);
    let draft = lines.join("\n\n");
    while (draft.length > MAX_LENGTH && lines.length > 1) {
      lines.shift();
      draft = lines.join("\n\n");
    }
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ text: draft.slice(0, MAX_LENGTH), time: Date.now() }));
  } catch {
    // The customer can still use the regular form when session storage is unavailable.
  }
}

export function takeLiveChatInquiry(): string {
  try {
    const saved = sessionStorage.getItem(DRAFT_KEY);
    sessionStorage.removeItem(DRAFT_KEY);
    if (!saved) return "";
    const draft = JSON.parse(saved);
    if (typeof draft?.text === "string" && typeof draft.time === "number" && Date.now() - draft.time < 600_000)
      return draft.text.slice(0, MAX_LENGTH);
  } catch { /* An invalid or unavailable draft leaves the regular inquiry form empty. */ }
  return "";
}
