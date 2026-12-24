import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BlogArticle } from "@/components/blog/BlogArticle";
import { blogPosts, getBlogPost } from "@/lib/blog";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    return { title: "Blog Post Not Found" };
  }

  return {
    title: post.seo.title,
    description: post.seo.description,
    keywords: post.seo.keywords.split(", "),
    alternates: { canonical: `${SITE_URL}/blog/${slug}` },
    openGraph: {
      ...SHARED_OPEN_GRAPH,
      title: post.seo.title,
      description: post.seo.description,
      url: `${SITE_URL}/blog/${slug}`,
      type: "article",
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    notFound();
  }

  return (
    <>
      <Header />
      <main>
        {post.article ? <BlogArticle article={post.article} /> : <post.component />}
      </main>
      <Footer />
    </>
  );
}
