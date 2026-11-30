import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Star } from "lucide-react";

type StoreReview = { id: string; customer_name: string; rating: number; review_text: string };

export function StoreReviews() {
  const { data } = useQuery({
    queryKey: ["public", "reviews"],
    queryFn: () => api<{ reviews: StoreReview[] }>("reviews"),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  if (!data?.reviews.length) return null;
  return (
    <section className="retail-container store-reviews" aria-labelledby="customer-reviews-title">
      <div className="store-reviews-heading">
        <span className="eyebrow">CUSTOMER REVIEWS</span>
        <h2 id="customer-reviews-title">Care people can count on</h2>
      </div>
      <div className="store-reviews-grid">
        {data.reviews.map((review) => (
          <article className="store-review-card" key={review.id}>
            <div className="store-review-stars" aria-label={`${review.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  size={16}
                  fill={index < review.rating ? "currentColor" : "none"}
                />
              ))}
            </div>
            <p>{review.review_text}</p>
            <strong>{review.customer_name}</strong>
          </article>
        ))}
      </div>
    </section>
  );
}
