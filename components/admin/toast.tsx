"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Message = { id: number; text: string };

type ToastContextValue = {
  /** Stays until it is closed: an error that leaves by itself is easily missed. */
  showError: (text: string) => void;
  showSuccess: (text: string) => void;
  /** Says "Saving…" while the request runs, and then what it has done. Errors are up to the caller. */
  showSaving: (request: Promise<unknown>, done?: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const SAVING = "Saving…";
/** One word is read at a glance. */
const WORD_MS = 2500;
const SENTENCE_MS = 5000;
/** A longer message stays for as long as reading it takes, even slowly. */
const READING_MS_PER_LETTER = 90;
/** A quick save goes straight to "Saved"; flashing "Saving…" first would only be noise. */
const SAVING_AFTER_MS = 500;
const MAX_ERRORS = 4;

const isSentence = (text: string) => text.includes(" ");

/** While something is being saved, the browser asks before it closes the page: further changes may still be waiting for their turn. */
const askFirst = (event: BeforeUnloadEvent) => event.preventDefault();

export function ToastProvider({ children }: { children: ReactNode }) {
  const [errors, setErrors] = useState<Message[]>([]);
  const [news, setNews] = useState<Message | null>(null);
  const nextId = useRef(0);
  const running = useRef(0);

  const showError = useCallback((text: string) => {
    // The same trouble again moves to the end instead of piling up.
    setErrors((shown) => [...shown.filter((error) => error.text !== text), { id: nextId.current++, text }].slice(-MAX_ERRORS));
    // Good news from before would now read as if it was about this.
    setNews((shown) => (shown?.text === SAVING ? shown : null));
  }, []);

  const showSuccess = useCallback((text: string) => setNews({ id: nextId.current++, text }), []);

  const showSaving = useCallback(
    (request: Promise<unknown>, done = "Saved") => {
      running.current += 1;
      window.addEventListener("beforeunload", askFirst);
      const late = setTimeout(() => showSuccess(SAVING), SAVING_AFTER_MS);
      const ended = () => {
        clearTimeout(late);
        running.current -= 1;
        if (running.current > 0) return false;
        window.removeEventListener("beforeunload", askFirst);
        return true;
      };
      request.then(
        () => ended() && showSuccess(done),
        () => ended() && setNews((shown) => (shown?.text === SAVING ? null : shown)),
      );
    },
    [showSuccess],
  );

  useEffect(() => {
    if (!news || news.text === SAVING) return;
    const timer = setTimeout(() => setNews(null), isSentence(news.text) ? Math.max(SENTENCE_MS, news.text.length * READING_MS_PER_LETTER) : WORD_MS);
    return () => clearTimeout(timer);
  }, [news]);

  const value = useMemo(() => ({ showError, showSuccess, showSaving }), [showError, showSuccess, showSaving]);
  return (
    <ToastContext value={value}>
      {children}
      {/* On the left, because everything that can be pressed in a list or above a block stands on the right. Both regions are there from the start: screen readers only announce what is added to a region they know. */}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-start gap-2 sm:right-auto sm:bottom-6 sm:left-6 sm:w-96">
        <div role="alert" className="flex w-full flex-col gap-2">
          {errors.map(({ id, text }) => (
            <div key={id} className="toast toast--error">
              <p className="min-w-0 flex-1 py-3">{text}</p>
              <CloseMessage onClick={() => setErrors((shown) => shown.filter((error) => error.id !== id))} />
            </div>
          ))}
        </div>
        <div role="status" className="max-w-full">
          {news && (
            <div key={news.id} className="toast flex items-start gap-2 pl-4">
              <p className={isSentence(news.text) ? "min-w-0 flex-1 py-3" : "py-1.5 pr-4"}>{news.text}</p>
              {isSentence(news.text) && <CloseMessage onClick={() => setNews(null)} />}
            </div>
          )}
        </div>
      </div>
    </ToastContext>
  );
}

/** A message can stand on just the button that somebody wants to press next. */
function CloseMessage({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close message" className="flex size-11 shrink-0 items-center justify-center">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M2 2l10 10M12 2L2 12" />
      </svg>
    </button>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}
