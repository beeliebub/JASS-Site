"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";

/**
 * The one kind of window this site opens. The browser's own modal dialog
 * takes and keeps the focus, closes with Escape, and keeps the page behind it
 * out of reach.
 */
export function Dialog({ title, onClose, children, wide = false, describedBy }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; describedBy?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Closing it while it is still in the page is what gives the focus back to where it was.
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      // Not every `cancel` is about this window: one from a file picker or from a window inside this one comes by here, too.
      // And one that can't be prevented only says that the browser closes it now, which is dealt with below.
      onCancel={(event) => {
        if (event.target !== ref.current || !event.cancelable) return;
        event.preventDefault();
        onClose();
      }}
      // At the second Escape in a row a browser closes a window whatever the page says. But typed text has to be asked
      // about first, and a request that is still running has to be able to say that it failed.
      onClose={() => {
        if (!ref.current || ref.current.open) return;
        ref.current.showModal();
        onClose();
      }}
      // The dialog itself is only hit outside its content. Both ends of the click count: whoever marks text and lets go
      // of the button out there doesn't want to close anything.
      onPointerDown={(event) => (pressedOutside.current = event.target === ref.current)}
      onClick={(event) => {
        // The second half of a double click on the button that opened the window lands out there, too.
        if (event.detail < 2 && pressedOutside.current && event.target === ref.current) onClose();
      }}
      className={wide ? "dialog dialog--wide" : "dialog"}
    >
      <div className="dialog__body">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export type Question = {
  title: string;
  text?: ReactNode;
  /** What the button that goes ahead says, such as "Delete page". */
  action: string;
  danger?: boolean;
};

const ConfirmContext = createContext<((question: Question) => Promise<boolean>) | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [asked, setAsked] = useState<{ question: Question; answer: (yes: boolean) => void } | null>(null);
  const textId = useId();

  const confirm = useCallback(
    (question: Question) =>
      new Promise<boolean>((resolve) => {
        setAsked({
          question,
          answer: (yes) => {
            setAsked(null);
            resolve(yes);
          },
        });
      }),
    [],
  );

  return (
    <ConfirmContext value={confirm}>
      {children}
      {asked && (
        // The focus is on a button right away. A screen reader only reads out what the answer leads to if the window is described by it.
        <Dialog title={asked.question.title} onClose={() => asked.answer(false)} describedBy={asked.question.text ? textId : undefined}>
          {asked.question.text && (
            <div id={textId} className="flex flex-col gap-3 text-pretty">
              {asked.question.text}
            </div>
          )}
          <div className="dialog__actions">
            <Button onClick={() => asked.answer(false)}>Cancel</Button>
            <Button variant={asked.question.danger ? "danger" : "primary"} onClick={() => asked.answer(true)}>
              {asked.question.action}
            </Button>
          </div>
        </Dialog>
      )}
    </ConfirmContext>
  );
}

/** Asks before something is done, and resolves to whether to go ahead. */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider");
  return confirm;
}
