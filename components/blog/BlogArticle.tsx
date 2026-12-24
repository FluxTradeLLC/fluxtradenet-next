import Link from "next/link";
import {
  blogBodyClass,
  blogHeadingClass,
  BlogPostShell,
} from "@/components/blog/BlogPostShell";
import type { Article, ArticleBlock } from "@/lib/blog-article";
import { contentLinkClass } from "@/lib/content-ui";

/** Turns **bold** and [links](/path) into elements. */
function Inline({ text }: { text: string }) {
  return text.split(/(\*\*.+?\*\*|\[.+?\]\(.+?\))/).map((part, index) => {
    const bold = part.match(/^\*\*(.+)\*\*$/);
    if (bold) {
      return (
        <strong key={index} className="text-white">
          {bold[1]}
        </strong>
      );
    }
    const link = part.match(/^\[(.+)\]\((.+)\)$/);
    if (link) {
      return (
        <Link key={index} href={link[2]} className={contentLinkClass}>
          {link[1]}
        </Link>
      );
    }
    return part;
  });
}

function Block({ block: { p, ul, ol, table }, label }: { block: ArticleBlock; label: string }) {
  if (p) {
    return (
      <p className={blogBodyClass}>
        <Inline text={p} />
      </p>
    );
  }
  const items = ul ?? ol;
  if (items) {
    const List = ul ? "ul" : "ol";
    return (
      <List
        className={`mb-4 space-y-2 pl-6 leading-relaxed text-muted ${ul ? "list-disc" : "list-decimal"}`}
      >
        {items.map((item) => (
          <li key={item}>
            <Inline text={item} />
          </li>
        ))}
      </List>
    );
  }
  if (table) {
    return (
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="mb-6 overflow-x-auto border-y border-border"
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-white">
              {table.head.map((cell) => (
                <th key={cell} scope="col" className="py-3 pr-4 align-bottom font-semibold">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(([first, ...rest]) => (
              <tr key={first} className="border-t border-border align-top text-muted">
                <th scope="row" className="py-3 pr-4 font-medium text-white">
                  {first}
                </th>
                {rest.map((cell, index) => (
                  <td key={index} className="py-3 pr-4">
                    <Inline text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
}

export function BlogArticle({ article }: { article: Article }) {
  return (
    <BlogPostShell
      backToBlog="Back to Blog"
      category={article.category}
      title={article.title}
      subtitle={article.excerpt}
      cta={article.cta}
    >
      {article.sections.map(({ heading, blocks }) => (
        <section key={heading}>
          <h2 className={blogHeadingClass}>{heading}</h2>
          {blocks.map((block, index) => (
            <Block key={index} block={block} label={heading} />
          ))}
        </section>
      ))}
    </BlogPostShell>
  );
}
