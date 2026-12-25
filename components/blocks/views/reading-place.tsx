"use client";

import { useEffect, useRef } from "react";

/** In pixels from the top of the screen, a little below the header: a heading that has come up to here is being read. */
const READING_LINE = 130;

const idOf = (link: HTMLAnchorElement) => decodeURIComponent(link.hash.slice(1));

/** Marks the part being read in the contents of the article around it. Without script they are a plain list of links. */
export function ReadingPlace() {
  const place = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const links = () => [...(place.current?.closest(".article")?.querySelectorAll<HTMLAnchorElement>(".toc a") ?? [])];
    let jumped = false;

    function mark(id: string) {
      for (const link of links()) {
        if (idOf(link) !== id) link.removeAttribute("aria-current");
        else if (!link.hasAttribute("aria-current")) {
          link.setAttribute("aria-current", "location");
          // Contents that are longer than the screen scroll in their own box. It follows, without moving the page.
          const box = link.closest(".toc")!;
          const { top, bottom } = box.getBoundingClientRect();
          const at = link.getBoundingClientRect();
          if (at.top < top || at.bottom > bottom) box.scrollTop += at.top - top - box.clientHeight / 2;
        }
      }
    }

    function follow() {
      // A chosen entry stays marked where the page is too short to bring its heading all the way up.
      if (jumped) return void (jumped = false);
      const { scrollHeight, scrollTop, clientHeight } = document.documentElement;
      // For the same reason the line comes down as the page comes to its end.
      const line = Math.max(READING_LINE, clientHeight - (scrollHeight - clientHeight - scrollTop));
      const ids = links().map(idOf);
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line);
      const current = passed.at(-1) ?? ids[0];
      if (current) mark(current);
    }

    function choose({ target }: MouseEvent) {
      const link = target instanceof Element && target.closest<HTMLAnchorElement>(".toc a");
      if (!link || !links().includes(link)) return;
      jumped = true;
      mark(idOf(link));
    }

    follow();
    addEventListener("scroll", follow, { passive: true });
    addEventListener("resize", follow);
    addEventListener("click", choose);
    return () => {
      removeEventListener("scroll", follow);
      removeEventListener("resize", follow);
      removeEventListener("click", choose);
    };
  }, []);

  return <span ref={place} hidden />;
}
