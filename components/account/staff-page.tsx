import type { ReactNode } from "react";
import { SiteChrome } from "@/components/pages/site-chrome";

/** The frame of the pages for staff that are not under /admin: a cover without a drawing, and below it what there is to do. */
export function StaffPage({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <SiteChrome ending="ground">
      <section className="cover tone-neutral">
        <div className="wrap">
          <div className="cover__text">
            <h1>{title}</h1>
            <p className="cover__lead">{lead}</p>
          </div>
        </div>
      </section>
      <div className="wrap admin">{children}</div>
    </SiteChrome>
  );
}
