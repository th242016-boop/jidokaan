import { z } from "zod";
import { isActiveSalesCountry } from "./active-sales-policy";
import { limitInboxRequests } from "./inbox.server";
import { guardResponse, limitRequests, readBoundedJson } from "./request-guard.server";
import { buildLiveChatInstructions } from "./server/live-chat-instructions";

const chatBody = z.object({
  locale: z.string().regex(/^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/).default("en"),
  shippingCountry: z.string().trim().regex(/^(?:[a-zA-Z]{2})?$/).default(""),
  messages: z.array(z.discriminatedUnion("role", [
    z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(1200) }),
    z.object({ role: z.literal("assistant"), content: z.string().trim().min(1).max(3000) }),
  ])).min(1).max(11).refine(
    (messages) => messages.length % 2 === 1 &&
      messages.every((message, index) => message.role === (index % 2 === 0 ? "user" : "assistant")),
  ),
});

const upstreamReply = z.object({
  status: z.literal("completed"),
  output: z.array(z.object({
    type: z.string(),
    content: z.array(z.object({
      type: z.string(), text: z.string().optional(),
    })).optional(),
  })),
});

let activeRequests = 0;
const dayMilliseconds = 86_400_000;

function json(body: object, status = 200, extra: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });
}

function configuredKey() {
  const key = process.env.OPENAI_API_KEY?.trim() ?? "";
  return /^sk-[A-Za-z0-9_-]{20,}$/.test(key) ? key : "";
}

export function chatReadiness(shippingCountry: string | null) {
  return json({ available: isActiveSalesCountry(shippingCountry) && Boolean(configuredKey()) });
}

export async function postLiveChat(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return json({ error: "forbidden" }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "invalid_message" }, 415);
  }
  const key = configuredKey();
  if (!key) return json({ error: "unavailable" }, 503);

  let body: z.infer<typeof chatBody>;
  try {
    limitRequests(request, "liveChat");
    body = chatBody.parse(await readBoundedJson(request, 96 * 1024));
  } catch (error) {
    return guardResponse(error) ?? json({ error: "invalid_message" }, 400);
  }
  if (!isActiveSalesCountry(body.shippingCountry)) return json({ error: "unsupported_destination" }, 403);
  if (activeRequests >= 8) return json({ error: "rate_limit" }, 429, { "Retry-After": "5" });
  activeRequests++;
  try {
    // Each paid call consumes one slot in an atomic, deployment-wide daily bucket.
    const day = new Date().toISOString().slice(0, 10);
    await limitInboxRequests(`live-chat:${day}`, 500, dayMilliseconds / 1000);
    const instructions = await buildLiveChatInstructions(body.locale, body.shippingCountry.toUpperCase());
    // Keep the latest question and trim older exchanges in pairs for long conversations.
    const messages = [...body.messages];
    let characters = messages.reduce((total, message) => total + message.content.length, 0);
    while (characters > 7000 && messages.length > 2) {
      for (const message of messages.splice(0, 2)) characters -= message.content.length;
    }
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
      body: JSON.stringify({
        model: process.env.JIDOKAAN_CHAT_MODEL?.trim() || "gpt-5.4-mini",
        instructions,
        input: messages,
        max_output_tokens: 450,
        store: false,
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn("Live chat provider returned HTTP", response.status);
      return json({ error: "unavailable" }, 503);
    }
    const parsed = upstreamReply.safeParse(await response.json());
    const reply = parsed.data?.output
      .filter((item) => item.type === "message")
      .flatMap((item) => item.content ?? [])
      .filter((part) => part.type === "output_text")
      .map((part) => part.text)
      .join("\n").trim();
    return reply ? json({ reply }) : json({ error: "unavailable" }, 502);
  } catch (error) {
    if (error instanceof Error && error.message === "RATE_LIMIT") {
      const retrySeconds = Math.ceil((dayMilliseconds - Date.now() % dayMilliseconds) / 1000);
      return json({ error: "rate_limit" }, 429, { "Retry-After": String(retrySeconds) });
    }
    if (error instanceof Error && error.name === "TimeoutError") return json({ error: "unavailable" }, 504);
    return json({ error: "unavailable" }, 503);
  } finally {
    activeRequests--;
  }
}
