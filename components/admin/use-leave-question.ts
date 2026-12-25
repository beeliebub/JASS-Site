"use client";

import { useEffect } from "react";
import { useConfirm, type Question } from "@/components/ui/dialog";

const UNSAVED: Question = { title: "Leave without saving?", text: "What you changed on this page has not been saved yet.", action: "Leave", danger: true };

/** What the browser says about going to another page. Not in TypeScript's own list yet, and missing in older browsers. */
type Navigation = EventTarget & { traverseTo: (key: string) => unknown };
type NavigateEvent = Event & { navigationType: string; destination: { key: string } };

/** After a yes. Two forms on one page must not ask twice, and neither must the browser. */
let leaving = false;

/**
 * For what would be lost with this page, such as a form that is only saved with
 * its button: while `active`, a link and the browser's Back button ask before
 * they lead away, and the browser asks before it closes the page.
 */
export function useLeaveQuestion(active: boolean, question: Question = UNSAVED) {
  const confirm = useConfirm();

  useEffect(() => {
    if (!active) return;
    leaving = false;
    const { navigation } = window as Window & { navigation?: Navigation };

    async function ask(leave: () => void) {
      if (!(await confirm(question))) return;
      leaving = true;
      leave();
    }
    function askAtLink(event: MouseEvent) {
      if (leaving || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      // The browser itself asks before it goes to another site.
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void ask(() => link.click());
    }
    function askAtBack(event: Event) {
      const { navigationType, destination } = event as NavigateEvent;
      if (leaving || navigationType !== "traverse" || !event.cancelable) return;
      event.preventDefault();
      void ask(() => navigation?.traverseTo(destination.key));
    }
    const warn = (event: BeforeUnloadEvent) => {
      if (!leaving) event.preventDefault();
    };

    // At the window and on the way down, which is before the link itself hears of the click.
    window.addEventListener("click", askAtLink, true);
    navigation?.addEventListener("navigate", askAtBack);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("click", askAtLink, true);
      navigation?.removeEventListener("navigate", askAtBack);
      window.removeEventListener("beforeunload", warn);
    };
  }, [active, confirm, question]);
}
