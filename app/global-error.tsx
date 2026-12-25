"use client";

/** The last resort, when even the frame around every page fails. It can use nothing of the site, not even its styles. */
export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#ffc01e", color: "#12170f", font: "1.125rem/1.6 system-ui, sans-serif" }}>
        <title>This page could not be shown</title>
        <main style={{ maxWidth: "32rem", padding: "1.5rem" }}>
          <h1 style={{ fontSize: "1.75rem", lineHeight: 1.2 }}>This page could not be shown</h1>
          <p>Something went wrong on the website, not on your side. Please try again in a minute.</p>
          <p>
            <a href="" style={{ color: "inherit" }}>
              Load the page again
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
