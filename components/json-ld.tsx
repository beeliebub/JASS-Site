/** Facts about a page in the form search engines read (schema.org). */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  // "<" can't end the script element early when it is written as an escape.
  const json = JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
