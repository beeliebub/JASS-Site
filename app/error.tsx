"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** In place of a page that could not be put together. The details stand in the server's log. */
export default function PageError({ error }: { error: unknown }) {
  useEffect(() => console.error(error), [error]);

  return (
    <main id="main-content" className="page">
      <div className="cover cover--lost tone-accent">
        <div className="wrap">
          <div className="cover__text">
            <h1>This page could not be shown</h1>
            <p className="cover__lead">Something went wrong on the website, not on your side. The Minecraft server is not affected.</p>
            <p className="cover__go">
              {/* Both load everything anew: what is broken may be the part in memory, such as a tab from before the last update. */}
              <Button variant="primary" onClick={() => window.location.reload()}>
                Try again
              </Button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className="go tone-neutral">
                <span className="board">Back to the start</span>
              </a>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
