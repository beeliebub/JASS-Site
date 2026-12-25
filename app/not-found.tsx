import Link from "next/link";
import { SiteChrome } from "@/components/pages/site-chrome";
import { Plate } from "@/components/plates/plate";

export const metadata = { title: "Page not found" };

/** For every address nothing stands at, or nothing this visitor may see. */
export default function NotFound() {
  return (
    <SiteChrome ending="none">
      <section className="cover cover--lost tone-accent">
        <div className="wrap">
          <div className="cover__text">
            <h1>You’ve walked off the map</h1>
            <p className="cover__lead">There’s no page at this address. It may have moved, or nobody has built it yet.</p>
            <p className="cover__go">
              <Link href="/" className="go tone-primary">
                <span className="board">Back to the start</span>
              </Link>
              <Link href="/wiki" className="go tone-neutral">
                <span className="board">Wiki</span>
              </Link>
            </p>
          </div>
          <div className="cover__plate">
            <Plate name="edge" />
          </div>
        </div>
      </section>
    </SiteChrome>
  );
}
