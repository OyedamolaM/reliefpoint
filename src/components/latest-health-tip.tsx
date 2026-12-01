import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { api } from "@/lib/api";
import { Button } from "./ui/button";

type LatestPost = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  cover: string;
  cover_alt?: string;
};

export function LatestHealthTip() {
  const posts = useQuery({
    queryKey: ["posts", 0],
    queryFn: () => api<{ posts: LatestPost[] }>("posts"),
    staleTime: 300000,
    retry: false,
  });
  const latest = posts.data?.posts[0];

  return (
    <section className="retail-container latest-tip-section" aria-labelledby="latest-tip-title">
      <div className="latest-tip-heading">
        <div>
          <span className="eyebrow">FROM OUR PHARMACY TEAM</span>
          <h2 id="latest-tip-title">Our Latest Health Tip</h2>
        </div>
        <Button asChild variant="outline" className="latest-tip-all-button">
          <Link to="/health-tips">View all health tips</Link>
        </Button>
      </div>
      {latest ? (
        <article className="latest-tip-card">
          <Link
            to="/health-tips/$slug"
            params={{ slug: latest.slug }}
            className="latest-tip-image-link"
            aria-label={latest.title}
          >
            <img src={latest.cover} alt={latest.cover_alt ?? ""} loading="lazy" />
          </Link>
          <div className="latest-tip-content">
            <span className="latest-tip-category">{latest.category}</span>
            <h3>
              <Link to="/health-tips/$slug" params={{ slug: latest.slug }}>
                {latest.title}
              </Link>
            </h3>
            <p>{latest.summary}</p>
            <Button asChild className="latest-tip-read-button">
              <Link to="/health-tips/$slug" params={{ slug: latest.slug }}>
                Read health tip
              </Link>
            </Button>
          </div>
        </article>
      ) : (
        <div className="latest-tip-empty">
          <p>Health tips will appear here.</p>
          <Button asChild variant="outline">
            <Link to="/health-tips">View all health tips</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
