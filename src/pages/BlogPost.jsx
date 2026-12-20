import { Link, useParams } from "react-router-dom";
import { blogPosts } from "@/data/blogPosts";
import { useFiatCountry, fiatVisible, Cover } from "@/pages/Blog";

export default function BlogPost() {
  const { slug } = useParams();
  const country = useFiatCountry();
  const post = blogPosts.find((p) => p.slug === slug && fiatVisible(p, country));

  if (!post) {
    return (
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-28 text-center">
        <h1 className="text-2xl font-bold">Post not found</h1>
        <Link to="/blog" className="mt-4 inline-block text-cyan-300 hover:underline">
          Back to blog
        </Link>
      </main>
    );
  }

  const related = blogPosts
    .filter((p) => p.slug !== slug && fiatVisible(p, country))
    .slice(0, 3);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-28">
      <Link to="/blog" className="text-sm text-cyan-300 hover:underline">
        ← All posts
      </Link>
      <p className="mt-6 text-xs uppercase tracking-wide text-cyan-300">{post.category}</p>
      <h1 className="mt-2 text-4xl font-bold leading-tight tracking-tight">{post.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {post.date} · {post.readTime}
      </p>
      <div className="mt-6 overflow-hidden rounded-xl">
        <Cover post={post} tall />
      </div>
      <p className="mt-6 text-lg text-muted-foreground">{post.excerpt}</p>

      {post.sections.map((s) => (
        <section key={s.h} className="mt-8">
          <h2 className="text-2xl font-semibold">{s.h}</h2>
          {s.p.map((t, i) => (
            <p key={i} className="mt-3 leading-7 text-muted-foreground">{t}</p>
          ))}
        </section>
      ))}

      <div className="mt-12 rounded-2xl border border-border p-6 text-center">
        <p className="text-lg font-semibold">Ready to swap?</p>
        <Link
          to="/"
          className="mt-4 inline-block cursor-pointer rounded-full border border-cyan-400/40 bg-card px-6 py-2.5 font-medium text-foreground transition hover:bg-cyan-400 hover:text-black active:bg-cyan-400 active:text-black"
        >
          Start Swapping
        </Link>
      </div>

      <h2 className="mt-12 text-xl font-semibold">More from the blog</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {related.map((p) => (
          <Link
            key={p.slug}
            to={`/blog/${p.slug}`}
            className="rounded-2xl border border-border p-4 transition hover:border-cyan-400"
          >
            <p className="text-xs text-cyan-300">{p.category}</p>
            <p className="mt-1 font-medium leading-snug">{p.title}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
