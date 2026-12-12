import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, MessageCircle, Minus, Plus } from "lucide-react";
import { ACTIVE_SALES_COUNTRIES, isActiveSalesCountry } from "@/lib/active-sales-policy";
import { t, type Locale } from "@/lib/i18n";
import { internationalShoppingCopy } from "@/lib/international-shopping-copy";
import { prepareLiveChatInquiry } from "@/lib/live-chat-inquiry";
import { specialOrderContactHref } from "@/lib/special-order-copy";
import { useStore } from "@/lib/store";
import { liveChatCopy } from "./live-chat-copy";
import "./live-chat.css";

type Message = { role: "user" | "assistant"; content: string };
type Props = { locale: Locale; shippingCountry: string };
const desktopQuery = "(min-width: 1024px)";

function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function ChatDestination({ locale }: { locale: Locale }) {
  const setCountry = useStore((state) => state.setShippingCountry);
  const names = new Intl.DisplayNames([locale === "tl" ? "fil" : locale], { type: "region" });
  const prompt = internationalShoppingCopy(locale).chooseCountry;
  return (
    <select className="jidokaan-live-chat__destination" aria-label={prompt} value=""
      onChange={(event) => setCountry(event.target.value)}>
      <option value="" disabled>{prompt}</option>
      {ACTIVE_SALES_COUNTRIES.map((code) => <option key={code} value={code}>{names.of(code) ?? code}</option>)}
    </select>
  );
}

export function LiveChat({ locale, shippingCountry }: Props) {
  const copy = liveChatCopy(locale);
  const desktop = useSyncExternalStore(subscribeToViewport, () => window.matchMedia(desktopQuery).matches, () => false);
  const eligible = isActiveSalesCountry(shippingCountry);
  const [connection, setConnection] = useState<"checking" | "ready" | "failed">("checking");
  const ready = eligible && connection === "ready";
  const [open, setOpen] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState<"error" | "limit" | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!eligible || connection !== "checking") return;
    const probe = new AbortController();
    const timeout = window.setTimeout(() => {
      probe.abort();
      setConnection("failed");
    }, 12_000);
    fetch(`/api/live-chat?shippingCountry=${encodeURIComponent(shippingCountry)}`, { cache: "no-store", signal: probe.signal })
      .then(async (response) => {
        const data = response.ok ? await response.json() : null;
        if (!probe.signal.aborted) setConnection(data?.available === true ? "ready" : "failed");
      })
      .catch(() => {
        if (!probe.signal.aborted) setConnection("failed");
      });
    return () => {
      window.clearTimeout(timeout);
      probe.abort();
    };
  }, [eligible, shippingCountry, connection]);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending, open, desktop]);

  async function send(question: string) {
    const content = question.trim();
    if (!ready || !content || content.length > 1200 || request.current) return;

    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 45_000);
    const conversation: Message[] = [...messages, { role: "user", content }];
    setPending(content);
    setText("");
    setError(null);

    try {
      const response = await fetch("/api/live-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversation.slice(-11), locale, shippingCountry }),
        signal: controller.signal,
      });
      if (!response.ok) {
        if (request.current === controller) {
          setError(response.status === 429 ? "limit" : "error");
          setText(content);
        }
        return;
      }
      const result = await response.json();
      if (typeof result?.reply !== "string" || !result.reply.trim()) throw new Error("Empty reply");
      if (request.current === controller) {
        setMessages([...conversation, { role: "assistant", content: result.reply.trim() }]);
      }
    } catch {
      if (request.current === controller) {
        setError("error");
        setText(content);
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setPending("");
      }
    }
  }

  if (desktop && !ready) return null;
  // The assistant may refer a customer to another official channel at their request.
  const lastReply = messages.at(-1);
  const handoff = lastReply?.role === "assistant" && lastReply.content.match(
    /https:\/\/(jidokaan\.com\/contact|ig\.me\/m\/jidokaan)(?=$|[\s?#.,!;:)'"\]。、])/i,
  );
  const domestic = handoff ? handoff[1].toLowerCase() === "jidokaan.com/contact" : shippingCountry === "KR";
  const contactHref = specialOrderContactHref(locale, domestic ? "KR" : "");
  const chat = (
    <section id="jidokaan-live-chat" className="jidokaan-live-chat" aria-label={copy.title} lang={locale}>
      <button type="button" className="jidokaan-live-chat__toggle" aria-expanded={open}
        aria-controls="jidokaan-live-chat-panel" onClick={() => setOpen(!open)}>
        <MessageCircle size={20} aria-hidden="true" />
        <strong>{copy.title}</strong>
        {open ? <Minus size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
      </button>
      <div id="jidokaan-live-chat-panel" hidden={!open}>
        <div className="jidokaan-live-chat__intro">{eligible ? copy.intro : copy.start}</div>
        {!eligible && <ChatDestination locale={locale} />}
        {eligible && connection === "checking" && <div role="status">{t(locale).common.loading}</div>}
        {eligible && connection === "failed" && (
          <button type="button" className="jidokaan-live-chat__retry" onClick={() => setConnection("checking")}>
            {copy.retry}
          </button>
        )}
        {ready && <>
          {!messages.length && !pending && !error && (
            <div className="jidokaan-live-chat__questions">
              {[copy.shipping, copy.order].map((question) => (
                <button key={question} type="button" onClick={() => void send(question)}>{question}</button>
              ))}
            </div>
          )}
          <div className="jidokaan-live-chat__log" ref={log} role="log" aria-live="polite" aria-relevant="additions">
            {messages.map((message, index) => (
              <div key={index} className={`jidokaan-live-chat__message is-${message.role}`} dir="auto">{message.content}</div>
            ))}
            {pending && <>
              <div className="jidokaan-live-chat__message is-user" dir="auto">{pending}</div>
              <div className="jidokaan-live-chat__busy">{copy.busy}</div>
            </>}
          </div>
          {error && <div className="jidokaan-live-chat__error" role="alert">{copy[error]}</div>}
          <form className="jidokaan-live-chat__form" onSubmit={(event) => { event.preventDefault(); void send(text); }}>
            <input type="text" aria-label={copy.input} placeholder={copy.input} value={text}
              autoComplete="off" maxLength={1200} readOnly={Boolean(pending)} dir="auto"
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) {
                  event.preventDefault();
                }
              }} />
            <button type="submit" aria-label={copy.send} disabled={Boolean(pending) || !text.trim()}>
              <ArrowUp size={19} aria-hidden="true" />
            </button>
          </form>
          <div className="jidokaan-live-chat__privacy">{copy.privacy}</div>
          {(messages.length > 0 || pending || error) && (
            <a className="jidokaan-live-chat__contact" href={domestic ? `${contactHref}&from=live-chat` : contactHref}
              onClick={() => {
                if (!domestic) return;
                const question = pending || text.trim();
                prepareLiveChatInquiry(question ? [...messages, { role: "user", content: question }] : messages);
              }}>{domestic ? copy.contact : "Instagram DM · @jidokaan"} <span aria-hidden="true">↗</span></a>
          )}
        </>}
      </div>
    </section>
  );
  return desktop ? createPortal(chat, document.body) : chat;
}
