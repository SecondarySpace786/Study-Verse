"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Copy, Mic, NotebookPen, Plus, Send, Sparkles, Square, Trash2, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip, Select, Textarea } from "@/components/ui/fields";
import { db } from "@/lib/db";
import { readerHref } from "@/lib/links";
import { cn, uid } from "@/lib/utils";
import { createNote } from "@/services/notes";
import { listen, speak, stopSpeaking } from "@/services/speech";
import { askTutorApi, saveChat, studyContext } from "@/services/tutor";
import { useTutor } from "@/stores/tutor";
import type { Chat, ChatMessage } from "@/types";

const SUGGESTIONS = ["Explain the open page in easy Urdu", "What are the important points here?", "Ask me MCQs one by one", "Take my oral test on this chapter"];

export function Tutor() {
  const { open, set } = useTutor();
  if (!open) {
    return (
      <Button size="icon" aria-label={tr("Open StudyVerse AI")} className="fixed bottom-20 end-4 z-30 !size-13 rounded-full shadow-lift lg:bottom-6" onClick={() => set({ open: true })}>
        <Sparkles className="!size-6" />
      </Button>
    );
  }
  return <Panel />;
}

function Panel() {
  const { draft, question, set } = useTutor();
  const chats = useLiveQuery(() => db.chats.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [chatId, setChatId] = useState(uid);
  const [pending, setPending] = useState<ChatMessage[] | null>(null);
  const [page, setPage] = useState<{ book: string; page: number }>();
  const [lang, setLang] = useState<"ur-PK" | "en-US">("ur-PK");
  const [recording, setRecording] = useState(false);
  const [voice, setVoice] = useState(false);
  const [rate, setRate] = useState(1);
  const stopListening = useRef<(() => void) | null>(null);
  const request = useRef<AbortController | null>(null);
  const heard = useRef("");
  const end = useRef<HTMLDivElement>(null);
  const chat = chats.find((c) => c.id === chatId);
  const messages = useMemo(() => pending ?? chat?.messages ?? [], [pending, chat]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages]);
  useEffect(
    () => () => {
      stopListening.current?.();
      request.current?.abort();
      stopSpeaking();
    },
    [],
  );

  const record = () => {
    stopSpeaking();
    heard.current = "";
    const stop = listen(
      lang,
      (text) => {
        heard.current = text;
        set({ draft: text });
      },
      (error) => {
        setRecording(false);
        if (error && error !== "no-speech") toast.error(tr("The microphone could not be used"));
        else if (voice && heard.current.trim()) void send(heard.current);
      },
    );
    if (!stop) return void toast.error(tr("This browser has no speech recognition. Try Chrome or Edge."));
    stopListening.current = stop;
    setRecording(true);
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || request.current) return;
    stopSpeaking();
    const history: ChatMessage[] = [...(chat?.messages ?? []), { role: "user", content }];
    const show = (reply: string) => setPending([...history, { role: "assistant", content: reply }]);
    show("");
    set({ draft: "" });
    const controller = new AbortController();
    request.current = controller;
    try {
      const context = await studyContext(window.location, question);
      const open = new URLSearchParams(window.location.search);
      const bookId = question?.bookId ?? open.get("book") ?? open.get("id");
      setPage(context.page && bookId ? { book: bookId, page: context.page } : undefined);
      const reply = await askTutorApi({ messages: history.slice(-39), context }, show, controller.signal);
      await saveChat(chatId, [...history, { role: "assistant", content: reply }]);
      if (voice) speak(reply, rate, record);
    } catch (error) {
      set({ draft: content });
      if (!controller.signal.aborted) toast.error(error instanceof Error ? tr(error.message) : tr("The tutor could not be reached."));
    } finally {
      request.current = null;
      setPending(null);
    }
  };

  const stop = () => {
    request.current?.abort();
    stopListening.current?.();
    stopSpeaking();
  };
  const fresh = (id = uid()) => {
    stop();
    setChatId(id);
    set({ question: undefined, draft: "" });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  return (
    <aside aria-label="StudyVerse AI" className="fixed inset-x-0 bottom-0 z-40 flex h-[75dvh] flex-col rounded-t-3xl border bg-raised shadow-lift lg:inset-y-0 lg:start-auto lg:end-0 lg:h-auto lg:w-[26rem] lg:rounded-none">
      <header className="flex items-center gap-2 border-b p-3">
        <Sparkles className="size-5 text-accent-text" />
        <h2 className="me-auto font-bold">StudyVerse AI</h2>
        <Select aria-label={tr("Conversation history")} className="h-9 w-36 text-sm" value={chat ? chatId : ""} onChange={(e) => fresh(e.target.value || undefined)}>
          <option value="">{tr("New chat")}</option>
          {chats.map((c: Chat) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </Select>
        <Button variant="ghost" size="icon-sm" aria-label={tr("New chat")} onClick={() => fresh()}><Plus /></Button>
        {chat && <Button variant="ghost" size="icon-sm" aria-label={tr("Delete conversation")} onClick={() => void db.chats.delete(chatId).then(() => fresh())}><Trash2 /></Button>}
        <Button variant="ghost" size="icon-sm" aria-label={tr("Close")} onClick={() => set({ open: false })}><X /></Button>
      </header>

      <div className="scroll-thin flex-1 space-y-3 overflow-y-auto p-3">
        {!messages.length && <div className="flex flex-wrap gap-2">{SUGGESTIONS.map((s) => <Chip key={s} onClick={() => void send(tr(s))}>{tr(s)}</Chip>)}</div>}
        {question && <p className="rounded-xl bg-muted p-3 text-sm"><Text>{question.text}</Text></p>}
        {messages.map((message, i) => (
          <div key={i} className={cn("rounded-2xl p-3 text-sm", message.role === "user" ? "ms-8 bg-accent text-accent-ink" : "me-4 bg-muted")}>
            <Text as="div" className="whitespace-pre-wrap leading-relaxed">{message.content || "…"}</Text>
            {message.role === "assistant" && message.content && (
              <div className="mt-2 flex flex-wrap gap-1">
                <Button variant="ghost" size="icon-sm" aria-label={tr("Listen")} onClick={() => speak(message.content, rate)}><Volume2 /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Copy")} onClick={() => void navigator.clipboard.writeText(message.content).then(() => toast.success(tr("Copied")))}><Copy /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Save as note")} onClick={() => void createNote({ title: messages[i - 1]?.content.slice(0, 60) ?? "StudyVerse AI", text: message.content, html: `<p>${message.content.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>` }).then(() => toast.success(tr("Saved to notes")))}><NotebookPen /></Button>
                {page && i === messages.length - 1 && <Button variant="ghost" size="sm" asChild><Link href={readerHref(page.book, page.page)}><BookOpen /> {tr("Page {0}", page.page)}</Link></Button>}
              </div>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="space-y-2 border-t p-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Select aria-label={tr("Voice language")} className="h-8 w-24 text-xs" value={lang} onChange={(e) => setLang(e.target.value as "ur-PK" | "en-US")}><option value="ur-PK">اردو</option><option value="en-US">English</option></Select>
          <Select aria-label={tr("Speech speed")} className="h-8 w-20 text-xs" value={rate} onChange={(e) => setRate(Number(e.target.value))}>{[0.75, 1, 1.25, 1.5].map((r) => <option key={r} value={r}>{r}×</option>)}</Select>
          <Chip active={voice} onClick={() => setVoice(!voice)}>{tr("Voice conversation")}</Chip>
          <Button variant="ghost" size="sm" className="ms-auto" onClick={stop}><Square /> {tr("Stop")}</Button>
        </div>
        <div className="flex items-end gap-2">
          <Textarea aria-label={tr("Ask a question")} placeholder={tr(recording ? "Listening…" : "Ask a question")} className="min-h-11 flex-1" value={draft} onChange={(e) => set({ draft: e.target.value })} />
          <Button variant={recording ? "tint" : "outline"} size="icon" aria-pressed={recording} aria-label={tr("Microphone")} className={cn(recording && "animate-pulse")} onClick={() => (recording ? stopListening.current?.() : record())}><Mic /></Button>
          <Button type="submit" size="icon" aria-label={tr("Send")} disabled={!draft.trim() || !!pending}><Send /></Button>
        </div>
      </form>
    </aside>
  );
}
