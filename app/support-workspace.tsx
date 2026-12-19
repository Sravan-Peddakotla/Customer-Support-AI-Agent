"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import type { OrderContext } from "@/src/server/agent/types";

type ChatMessage = {
  id: string;
  role: "customer" | "assistant";
  content: string;
  createdAt: string;
};
type WorkflowEvent = {
  id: string;
  step: string;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

const workflowNames: Record<string, string> = {
  intent_detection: "Intent detection",
  context_retrieval: "Context retrieval",
  policy_retrieval: "Policy retrieval",
  eligibility_validation: "Eligibility validation",
  information_collection: "Information collection",
  decision_making: "Decision engine",
  tool_execution: "Tool execution",
  response_generation: "Response generation",
};

const eventStyles: Record<string, string> = {
  started: "bg-blue-50 text-blue-700",
  completed: "bg-emerald-50 text-emerald-800",
  blocked: "bg-amber-50 text-amber-800",
  failed: "bg-rose-50 text-rose-700",
};

export default function SupportWorkspace({
  conversationId,
  customerName,
  context,
  history,
  initialEvents,
  startReturn,
}: {
  conversationId: string;
  customerName: string;
  context: OrderContext;
  history: ChatMessage[];
  initialEvents: WorkflowEvent[];
  startReturn: boolean;
}) {
  const [messages, setMessages] = useState(history);
  const [events, setEvents] = useState(initialEvents);
  const [message, setMessage] = useState(
    startReturn ? "IÃ¢â‚¬â„¢d like to return this product." : "",
  );
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const container = messagesContainerRef.current;
    container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const refreshEvents = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/events`,
        { cache: "no-store" },
      );
      if (response.ok) setEvents((await response.json()) as WorkflowEvent[]);
    } catch {
      /* Keep the last persisted trace visible when offline. */
    }
  }, [conversationId]);

  useEffect(() => {
    if (!isSending) return;
    const timer = window.setInterval(() => {
      void refreshEvents();
    }, 900);
    return () => window.clearInterval(timer);
  }, [isSending, refreshEvents]);

  const latestStatus = useMemo(() => {
    const latest = events.at(-1);
    if (!latest) return "Ready when you are";
    if (latest.status === "started")
      return `${workflowNames[latest.step] ?? latest.step} in progress`;
    if (latest.status === "failed") return "Recovered from an error";
    if (latest.status === "blocked") return "Rule check blocked this action";
    return "Workflow complete";
  }, [events]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = message.trim();
    if (!content || isSending) return;
    setMessage("");
    setError("");
    setIsSending(true);
    const now = new Date().toISOString();
    const customerMessage: ChatMessage = {
      id: `customer-${Date.now()}`,
      role: "customer",
      content,
      createdAt: now,
    };
    const assistantId = `assistant-${Date.now()}`;
    setMessages((current) => [
      ...current,
      customerMessage,
      { id: assistantId, role: "assistant", content: "", createdAt: now },
    ]);

    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content }),
        },
      );
      if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          data.error ?? "I couldnÃ¢â‚¬â„¢t send that message. Please try again.",
        );
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((current) =>
          current.map((item) =>
            item.id === assistantId
              ? { ...item, content: item.content + chunk }
              : item,
          ),
        );
      }
      await refreshEvents();
    } catch (sendError) {
      const errorMessage =
        sendError instanceof Error
          ? sendError.message
          : "I couldnÃ¢â‚¬â„¢t send that message. Please try again.";
      setError(errorMessage);
      setMessages((current) =>
        current.filter((item) => item.id !== assistantId),
      );
      setMessage(content);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  }

  const olderMessages = messages
    .filter((item) => item.role === "customer")
    .slice(-5)
    .reverse();

  return (
    <main className="flex h-dvh min-h-0 flex-col overflow-hidden bg-[#f5f7f5] text-[#24302a]">
      <header className="flex h-[66px] shrink-0 items-center justify-between border-b border-[#e3e9e4] bg-white px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[11px] bg-[#253a32] text-white">
            <LeafIcon />
          </span>
          <span className="text-[16px] font-semibold tracking-[-0.04em]">
            morrow <span className="font-normal text-[#a1aaa4]">care</span>
          </span>
        </Link>
        <div className="hidden items-center gap-2 text-[14px] text-[#8c9890] sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#75a47f]" /> Secure
          support conversation
        </div>
        <div className="flex items-center gap-4">
          <Link
            href={`/orders/${encodeURIComponent(context.id)}`}
            className="text-[15px] font-semibold text-[#63766a] hover:text-[#253a32]"
          >
            Back to order
          </Link>
        </div>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col overflow-hidden px-3 py-4 sm:px-6 sm:py-5">
        <div className="mb-4 flex shrink-0 items-center justify-between px-1">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-[#87948b]">
              Customer support
            </p>
            <h1 className="mt-1 text-[20px] font-semibold tracking-[-0.04em]">
              A little help, right when you need it.
            </h1>
          </div>
          <span className="hidden rounded-full border border-[#e2e9e3] bg-white px-3 py-1.5 text-[13px] font-medium text-[#829087] md:inline-flex">
            Thread {conversationId.slice(0, 8)}
          </span>
        </div>

        <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto xl:grid-cols-[250px_minmax(360px,1fr)_300px] xl:overflow-hidden">
          <aside className="min-h-0 space-y-3 xl:overflow-y-auto xl:pr-1">
            <Panel title="Order context" icon={<BoxIcon />}>
              <div
                className={`grid aspect-[1.45/1] place-items-center rounded-xl bg-gradient-to-br ${toneClass(context.productId)}`}
              >
                <span className="grid h-16 w-16 place-items-center rounded-[35%] border border-white/60 bg-white/30 text-[12px] font-semibold tracking-[0.14em] text-slate-600/60">
                  ITEM
                </span>
              </div>
              <h2 className="mt-3 text-[16px] font-semibold leading-5">
                {context.productName}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#8c9890]">
                {context.category}
                {context.isPersonalized ? " Ã‚Â· Personalized" : ""}
              </p>
              <div className="mt-3 space-y-2 border-t border-[#edf1ed] pt-3 text-[13px]">
                <ContextLine label="Order" value={context.id} />
                <ContextLine label="Status" value={context.status} />
                <ContextLine label="Tracking" value={context.trackingStatus} />
                <ContextLine
                  label="Price"
                  value={formatPrice(context.priceCents)}
                />
              </div>
            </Panel>
            <Panel title="Conversation history" icon={<HistoryIcon />}>
              {olderMessages.length ? (
                <ul className="space-y-2">
                  {olderMessages.map((item) => (
                    <li key={item.id} className="rounded-xl bg-[#f6f8f6] p-2.5">
                      <p className="line-clamp-2 text-[13px] leading-4 text-[#637168]">
                        {item.content}
                      </p>
                      <time className="mt-1 block text-[12px] text-[#a1aaa4]">
                        {formatTime(item.createdAt)}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] leading-5 text-[#909b94]">
                  Your messages about this product will appear here as the
                  conversation grows.
                </p>
              )}
              <p className="mt-3 rounded-xl border border-dashed border-[#dce4dd] px-3 py-2 text-[12px] leading-4 text-[#89958d]">
                This thread is saved to this product and order. Switching
                products opens a separate conversation.
              </p>
            </Panel>
          </aside>

          <section className="flex min-h-[480px] flex-col overflow-hidden rounded-[22px] border border-[#e2e9e3] bg-white shadow-[0_8px_30px_rgba(28,49,37,0.045)] xl:min-h-0">
            <div className="flex items-center justify-between border-b border-[#edf1ed] px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e8efe9] text-[#4d6a55]">
                  <SparkleIcon />
                </span>
                <div>
                  <p className="text-[15px] font-semibold">Morrow support</p>
                  <p className="mt-0.5 text-[12px] text-[#9aa49d]">
                    Here to make things right
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#f2f6f2] px-2.5 py-1 text-[12px] font-medium text-[#728579]">
                AI support agent
              </span>
            </div>

            <div
              ref={messagesContainerRef}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6"
              aria-live="polite"
              aria-label="Conversation messages"
            >
              {!messages.length && (
                <div className="mx-auto mt-12 max-w-[340px] text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#eff4ef] text-[#5b7861]">
                    <SparkleIcon />
                  </span>
                  <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.035em]">
                    Hi {customerName.split(" ")[0]}, how can I help?
                  </h2>
                  <p className="mt-2 text-[14px] leading-5 text-[#89958d]">
                    I can check this order, explain the return policy, or help
                    submit a support request.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Suggestion
                      onPick={setMessage}
                      label="Where is my order?"
                    />
                    <Suggestion
                      onPick={setMessage}
                      label="Can I return this?"
                    />
                  </div>
                </div>
              )}
              {messages.map((item) => (
                <ChatBubble key={item.id} message={item} />
              ))}
              {isSending &&
                messages.at(-1)?.role === "assistant" &&
                !messages.at(-1)?.content && (
                  <div className="mr-auto flex items-center gap-2 rounded-2xl rounded-bl-md bg-[#f3f6f3] px-4 py-3 text-[13px] text-[#87948b]">
                    <span className="flex gap-1">
                      <i className="h-1 w-1 animate-bounce rounded-full bg-[#79917e]" />
                      <i className="h-1 w-1 animate-bounce rounded-full bg-[#79917e] [animation-delay:120ms]" />
                      <i className="h-1 w-1 animate-bounce rounded-full bg-[#79917e] [animation-delay:240ms]" />
                    </span>
                    Reviewing your order
                  </div>
                )}
            </div>

            {error && (
              <p
                role="alert"
                className="mx-4 mb-2 rounded-xl bg-rose-50 px-3 py-2 text-[14px] text-rose-700 sm:mx-6"
              >
                {error}
              </p>
            )}
            <form
              onSubmit={sendMessage}
              className="border-t border-[#edf1ed] bg-[#fcfdfc] p-3 sm:p-4"
            >
              <div className="rounded-2xl border border-[#e2e9e3] bg-white p-2 shadow-sm focus-within:border-[#a9bbb0] focus-within:ring-4 focus-within:ring-[#789080]/10">
                <textarea
                  ref={inputRef}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  rows={2}
                  maxLength={1500}
                  placeholder="Write a message"
                  className="max-h-28 min-h-[46px] w-full resize-y bg-transparent px-2 py-1.5 text-[15px] leading-5 outline-none placeholder:text-[#a1aaa4]"
                  aria-label="Message to support"
                />
                <div className="flex items-center justify-between px-1 pt-1">
                  <span className="text-[12px] text-[#a4ada6]">
                    Enter to send Ã‚Â· Shift + Enter for a new line
                  </span>
                  <button
                    type="submit"
                    disabled={!message.trim() || isSending}
                    className="inline-flex h-8 items-center gap-2 rounded-full bg-[#253a32] px-4 text-[13px] font-semibold text-white transition hover:bg-[#334c41] disabled:cursor-not-allowed disabled:bg-[#cbd4cc]"
                  >
                    {isSending ? "Sending" : "Send"}
                    <SendIcon />
                  </button>
                </div>
              </div>
              <p className="mt-2 text-center text-[12px] text-[#a3aca5]">
                Please donÃ¢â‚¬â„¢t share passwords, payment details, or security
                codes.
              </p>
            </form>
          </section>

          <aside className="min-h-0 overflow-y-auto overscroll-contain rounded-[22px] border border-[#e2e9e3] bg-white p-4 shadow-[0_8px_30px_rgba(28,49,37,0.035)] sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold uppercase tracking-[0.15em] text-[#8a978e]">
                  Agent workflow
                </p>
                <h2 className="mt-1 text-[16px] font-semibold tracking-[-0.02em]">
                  Execution trace
                </h2>
              </div>
              <span
                className={`mt-1 h-2 w-2 rounded-full ${isSending ? "animate-pulse bg-[#7b9b80]" : "bg-[#bac5bc]"}`}
                aria-label={isSending ? "Workflow active" : "Workflow idle"}
              />
            </div>
            <p className="mt-2 rounded-lg bg-[#f6f8f6] px-2.5 py-2 text-[13px] text-[#718077]">
              {isSending
                ? latestStatus
                : events.length
                  ? latestStatus
                  : "Waiting for a message"}
            </p>
            <div className="relative mt-4 space-y-0.5">
              <div className="absolute bottom-3 left-[11px] top-3 w-px bg-[#e6ece7]" />
              <AnimatePresence initial={false}>
                {events.slice(-30).map((event) => (
                  <WorkflowRow key={event.id} event={event} />
                ))}
              </AnimatePresence>
              {!events.length && (
                <div className="relative rounded-xl border border-dashed border-[#e1e8e2] p-4 text-center text-[13px] leading-5 text-[#9aa49d]">
                  When you send a message, the backend workflow steps will
                  appear here with their actual status and time.
                </div>
              )}
            </div>
            <div className="mt-5 border-t border-[#edf1ed] pt-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.13em] text-[#9aa49d]">
                What this shows
              </p>
              <p className="mt-1.5 text-[13px] leading-5 text-[#849087]">
                Persisted backend events for intent, context, policy, rule
                checks, and tool calls. No simulated workflow steps.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[20px] border border-[#e2e9e3] bg-white p-3.5 shadow-[0_4px_18px_rgba(28,49,37,0.025)]">
      <div className="mb-3 flex items-center gap-2 text-[#738279]">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#f1f5f1]">
          {icon}
        </span>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em]">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function ContextLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-[#98a39b]">{label}</span>
      <span className="max-w-[145px] truncate text-right font-medium text-[#55645a]">
        {value}
      </span>
    </div>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const customer = message.role === "customer";
  const source = message.content.match(/Policy source:\s*([^\.\n]+)/)?.[1];
  return (
    <motion.div
      initial={{ opacity: 0, y: 7 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${customer ? "justify-end" : "justify-start"}`}
    >
      <div
        className={`max-w-[88%] rounded-[18px] px-4 py-3 ${customer ? "rounded-br-md bg-[#253a32] text-white" : "rounded-bl-md bg-[#f3f6f3] text-[#36443b]"}`}
      >
        <p className="whitespace-pre-wrap text-[14px] leading-[1.75]">
          {message.content || " "}
        </p>
        {source && (
          <span
            className={`mt-2 inline-flex rounded-full px-2 py-1 text-[11px] font-medium ${customer ? "bg-white/10 text-white/70" : "bg-white text-[#78877c]"}`}
          >
            Source Ã‚Â· {source}
          </span>
        )}
        <time
          className={`mt-1.5 block text-[11px] ${customer ? "text-white/50" : "text-[#a0aaa3]"}`}
        >
          {formatTime(message.createdAt)}
        </time>
      </div>
    </motion.div>
  );
}

function WorkflowRow({ event }: { event: WorkflowEvent }) {
  const metadata = event.metadata;
  const detail =
    typeof metadata.tool === "string"
      ? metadata.tool.replaceAll("_", " ")
      : typeof metadata.intent === "string"
        ? `intent Ã‚Â· ${metadata.intent}`
        : typeof metadata.reason === "string"
          ? metadata.reason
          : typeof metadata.matches === "object" && metadata.matches
            ? "policy passages retrieved"
            : "";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      className="relative flex gap-2.5 py-1.5"
    >
      <span
        className={`z-10 mt-0.5 grid h-[23px] w-[23px] shrink-0 place-items-center rounded-full border border-white text-[12px] ${event.status === "completed" ? "bg-[#e8f2e9] text-[#507156]" : event.status === "blocked" ? "bg-amber-100 text-amber-700" : event.status === "failed" ? "bg-rose-100 text-rose-700" : "bg-blue-50 text-blue-700"}`}
      >
        {event.status === "completed"
          ? "Ã¢Å“â€œ"
          : event.status === "failed"
            ? "!"
            : event.status === "blocked"
              ? "Ã¢â‚¬â€œ"
              : "Ã‚Â·"}
      </span>
      <div className="min-w-0 flex-1 rounded-xl px-2 py-1.5 hover:bg-[#fafbfa]">
        <div className="flex items-start justify-between gap-1">
          <p className="text-[13px] font-semibold text-[#536157]">
            {workflowNames[event.step] ?? event.step}
          </p>
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase ${eventStyles[event.status] ?? "bg-slate-100 text-slate-600"}`}
          >
            {event.status}
          </span>
        </div>
        {detail && (
          <p className="mt-1 line-clamp-2 text-[12px] leading-4 text-[#929d95]">
            {detail}
          </p>
        )}
        <time className="mt-1 block text-[11px] text-[#adb5af]">
          {formatTime(event.createdAt)}
        </time>
      </div>
    </motion.div>
  );
}

function Suggestion({
  label,
  onPick,
}: {
  label: string;
  onPick: (value: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(label)}
      className="rounded-full border border-[#e1e8e2] bg-white px-3 py-1.5 text-[12px] font-medium text-[#6d7b71] transition hover:bg-[#f6f9f6]"
    >
      {label}
    </button>
  );
}

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}
function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(value));
}
function toneClass(productId: string) {
  const palette = [
    "from-[#f6dfe0] to-[#f0c8ce]",
    "from-[#dce7f3] to-[#b9cce2]",
    "from-[#f7e2d5] to-[#efc7ae]",
    "from-[#e7e2f3] to-[#cbc4e3]",
    "from-[#dcebe3] to-[#bfd9ca]",
  ];
  const n = Number(productId.match(/\d+$/)?.[0] ?? 0);
  return palette[n % palette.length];
}

function LeafIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <path d="M19.5 4.5C12 4.5 6 7.8 6 13.2c0 3.1 2.3 5.3 5.3 5.3 5.2 0 8.2-6.4 8.2-14Z" />
      <path d="M4 20c2-4.4 5.5-7.4 10.5-9.2" />
    </svg>
  );
}
function BoxIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <path d="m2 4 6-2 6 2v8l-6 2-6-2V4Z" />
      <path d="m2.3 4.2 5.7 2 5.7-2M8 6.2V14" />
    </svg>
  );
}
function HistoryIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <path d="M3 5V2.5M3 5h2.5" />
      <path d="M3.5 5A5.5 5.5 0 1 1 2.5 9" />
      <path d="M8 4.5V8l2.3 1.4" />
    </svg>
  );
}
function SparkleIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      aria-hidden="true"
    >
      <path d="m10 2 1.4 5.2L16.5 9l-5.1 1.5L10 16l-1.5-5.5L3.5 9l5-1.8L10 2Z" />
      <path d="m16 13 .7 2.3L19 16l-2.3.7L16 19l-.7-2.3L13 16l2.3-.7L16 13Z" />
    </svg>
  );
}
function SendIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="m2 3 12 5-12 5 2-5-2-5Z" />
      <path d="M4 8h10" />
    </svg>
  );
}
