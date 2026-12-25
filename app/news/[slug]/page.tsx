import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { titleSize } from "@/components/blocks/views/title-size";
import { ArticleFrame } from "@/components/blocks/views/wiki-article-view";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { TagPill } from "@/components/news/tag-pill";
import { ArticleNeighbors } from "@/components/pages/article-neighbors";
import { SiteChrome } from "@/components/pages/site-chrome";
import { PanelAwareLink } from "@/components/panel-aware-link";
import { Title, Words } from "@/components/words";
import { getCoverTones, getPostNeighbors, getVisiblePost } from "@/lib/content";
import { resolvePageTheme } from "@/lib/custom-themes";
import { formatDay } from "@/lib/format-date";
import { describePage, NOT_FOUND_METADATA } from "@/lib/page-metadata";
import { pagePath } from "@/lib/routes";
import { siteConfig } from "@/lib/site-config";
import { siteUrl } from "@/lib/site-url";
import { parseHeaderContent } from "@/lib/validation/pages";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getVisiblePost((await params).slug);
  if (!post) return NOT_FOUND_METADATA;
  return describePage({ title: post.title, description: post.excerpt, path: `/news/${post.slug}`, publishedAt: post.publishedAt });
}

const linkTo = (post?: { slug: string; title: string }) => post && { href: `/news/${post.slug}`, title: post.title };

export default async function PostPage({ params }: Props) {
  const post = await getVisiblePost((await params).slug);
  if (!post) notFound();

  // A post looks like the page whose list it stands in.
  const { page } = post.block;
  const [theme, tones, { before, after }] = await Promise.all([resolvePageTheme(page), getCoverTones([page.slug]), getPostNeighbors(post)]);
  const waiting = post.publishedAt > new Date();
  const excerpt = <Words>{post.excerpt}</Words>;

  return (
    <SiteChrome theme={theme} headerContent={parseHeaderContent(page.headerContent)}>
      {(waiting || !page.published) && (
        <p className="note-bar">
          {waiting
            ? `Only admins can see this post until ${formatDay(post.publishedAt)}.`
            : `Only admins can see this post, because the page “${page.title}” is hidden.`}
        </p>
      )}
      <section className={`cover tone-${tones[page.slug] ?? "info"}`}>
        <div className="wrap">
          <div className="cover__text">
            <div className="cover__kind">
              <nav aria-label="Breadcrumb">
                <PanelAwareLink href={pagePath(page.slug)}>
                  <Words>{page.title}</Words>
                </PanelAwareLink>
              </nav>
              <p>
                <time dateTime={post.publishedAt.toISOString().slice(0, 10)}>{formatDay(post.publishedAt)}</time>
              </p>
            </div>
            <h1 {...titleSize(post.title)}>
              <Title>{post.title}</Title>
            </h1>
            {post.body && <p className="cover__lead">{excerpt}</p>}
            {(post.tags.length > 0 || post.author) && (
              <p className="tags">
                {post.tags.map((tag) => (
                  <TagPill key={tag.id} tag={tag} />
                ))}
                {post.author && <span>Posted by {post.author}</span>}
              </p>
            )}
          </div>
        </div>
      </section>
      <ArticleFrame>{post.body ? <Markdown titled>{post.body}</Markdown> : <p className="text">{excerpt}</p>}</ArticleFrame>
      <ArticleNeighbors label="More news" before={linkTo(before)} after={linkTo(after)} />
      {!waiting && page.published && (
        <JsonLd
          data={{
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            datePublished: post.publishedAt.toISOString().slice(0, 10),
            url: `${siteUrl()}/news/${post.slug}`,
            author: post.author ? { "@type": "Person", name: post.author } : { "@type": "Organization", name: siteConfig.name },
          }}
        />
      )}
    </SiteChrome>
  );
}
