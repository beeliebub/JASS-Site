"use client";

import { useEffect, useRef, useState } from "react";
import type { Entry } from "@/components/admin/changes/history";
import { fetchJson, messageOf } from "@/lib/api-client";

export type Filter = { kind: string; actor: string };

type Answer = { data: Entry[]; totalPages: number };

/** The entries, newest first, 50 to a page. */
export function fetchEntries({ kind, actor }: Filter, page = 1, signal?: AbortSignal): Promise<Answer> {
  const query = new URLSearchParams({ page: String(page), ...(kind ? { entityType: kind } : {}), ...(actor ? { actorEmail: actor } : {}) });
  return fetchJson(`/api/audit-log?${query}`, { signal });
}

type History = {
  filter: Filter;
  entries: Entry[];
  /** The newest entries of everybody: they show what others have undone in a list that holds only one person's changes. */
  latest: Entry[];
  pages: number;
  totalPages: number;
};

/** How many pages one press of the button looks through at most while it searches. */
const SEARCHED_AT_ONCE = 20;

const without = (entries: Entry[], known: Entry[]) => {
  const ids = new Set(known.map(({ id }) => id));
  return entries.filter(({ id }) => !ids.has(id));
};

/** The newest page, and behind it what was loaded before, unless something in between would be missing. */
function withNewest(current: History | null, filter: Filter, newest: Answer, latest: Entry[]): History {
  const loaded = current?.filter === filter ? current.entries : [];
  const older = without(loaded, newest.data);
  const joined = older.length < loaded.length;
  return {
    filter,
    entries: joined ? [...newest.data, ...older] : newest.data,
    latest,
    pages: joined && current ? current.pages : 1,
    totalPages: newest.totalPages,
  };
}

/** The part of the site's history that fits `filter`, loaded page by page. */
export function useHistory(filter: Filter) {
  const [history, setHistory] = useState<History | null>(null);
  const [failure, setFailure] = useState<{ filter: Filter; text: string; during: "newest" | "older" } | null>(null);
  const [loading, setLoading] = useState<"newest" | "older" | null>(null);
  /** Counts up to load the newest page again. */
  const [round, setRound] = useState(0);
  /** The one request that may still change the list. Any other is dropped, so a late answer can never replace a newer one. */
  const running = useRef<AbortController>(null);

  function start(): AbortSignal {
    running.current?.abort();
    running.current = new AbortController();
    return running.current.signal;
  }

  useEffect(() => {
    const signal = start();
    Promise.all([fetchEntries(filter, 1, signal), filter.actor ? fetchEntries({ kind: "", actor: "" }, 1, signal) : null]).then(
      ([newest, everybody]) => {
        if (signal.aborted) return;
        setHistory((current) => withNewest(current, filter, newest, everybody?.data ?? []));
        setFailure(null);
        setLoading(null);
      },
      (error) => {
        if (signal.aborted) return;
        setFailure({ filter, text: messageOf(error), during: "newest" });
        setLoading(null);
      },
    );
    return () => running.current?.abort();
  }, [filter, round]);

  function refresh() {
    setLoading("newest");
    setRound((count) => count + 1);
  }

  /** Loads the next page, and goes on until `isEnough` says that something worth showing has turned up. */
  async function loadOlder(isEnough: (entries: Entry[], hasOlder: boolean) => boolean) {
    if (!history || loading) return;
    const signal = start();
    setLoading("older");
    try {
      let { entries, pages, totalPages } = history;
      for (let left = SEARCHED_AT_ONCE; left > 0 && pages < totalPages; left--) {
        const answer = await fetchEntries(filter, pages + 1, signal);
        if (signal.aborted) return;
        // Whatever was changed in the meantime has moved the rest down, so a part of this page may be known already.
        entries = [...entries, ...without(answer.data, entries)];
        pages += 1;
        totalPages = answer.totalPages;
        setHistory({ ...history, entries, pages, totalPages });
        if (isEnough(entries, pages < totalPages)) break;
      }
      setFailure(null);
    } catch (error) {
      if (!signal.aborted) setFailure({ filter, text: messageOf(error), during: "older" });
    } finally {
      if (!signal.aborted) setLoading(null);
    }
  }

  return {
    history,
    /** False while the list is still the one of the filter before. */
    isCurrent: history?.filter === filter,
    problem: failure?.filter === filter ? failure : null,
    loading,
    refresh,
    loadOlder,
  };
}
