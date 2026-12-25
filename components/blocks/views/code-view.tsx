import type { ReactNode } from "react";
import { Section } from "@/components/blocks/section";
import type { BlockViewProps } from "@/components/blocks/types";
import { InlineText } from "@/components/inline-text";
import { CopyButton } from "@/components/ui/copy-button";

/** For text that counts letter by letter. */
export function CodeFrame({ action, caption, children }: { action?: ReactNode; caption?: ReactNode; children: ReactNode }) {
  return (
    <figure className="code">
      <div className="code__text">
        {children}
        {action}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** Long lines scroll inside the frame instead of wrapping: a command that looks like two is typed as two. */
export function CodeText({ children, name, caption }: { children: string; name?: string; caption?: ReactNode }) {
  return (
    <CodeFrame action={<CopyButton text={children} of={name || children.trim().split("\n", 1)[0].slice(0, 40)} />} caption={caption}>
      <pre tabIndex={0}>
        <code data-copied-text="">{children}</code>
      </pre>
    </CodeFrame>
  );
}

export function CodeView({ data: { code, language, caption } }: BlockViewProps<"code">) {
  return (
    <Section flow>
      <CodeText
        name={language}
        caption={
          (language || caption) && (
            <>
              {language && <b>{language}</b>} {caption && <InlineText>{caption}</InlineText>}
            </>
          )
        }
      >
        {code}
      </CodeText>
    </Section>
  );
}
