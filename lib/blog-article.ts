/**
 * An article written entirely in JSON, in content/blog/articles. Paragraphs,
 * list items and table cells may contain **bold** and [links](/path).
 */
export type ArticleBlock = {
  p?: string;
  ul?: string[];
  ol?: string[];
  table?: { head: string[]; rows: string[][] };
};

export type Article = {
  slug: string;
  category: string;
  title: string;
  /** Shown under the title and on the blog page. */
  excerpt: string;
  seo: { title: string; description: string; keywords: string };
  sections: { heading: string; blocks: ArticleBlock[] }[];
  cta: { heading: string; description: string; button: string; href: string };
};
