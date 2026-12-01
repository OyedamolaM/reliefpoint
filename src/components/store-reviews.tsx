import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

type StoreReview = {
  id: string;
  customer_name: string;
  rating: number;
  review_text: string;
  created_at: string;
};

export function StoreReviews() {
  const { data, isPending } = useQuery({
    queryKey: ["public", "reviews"],
    queryFn: () => api<{ reviews: StoreReview[] }>("reviews"),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const track = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const reviews = data?.reviews ?? [];
  const move = (direction: -1 | 1) => {
    const element = track.current;
    const firstCard = element?.querySelector<HTMLElement>(".store-review-card");
    if (!element || !firstCard) return;
    const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 16;
    element.scrollBy({ left: direction * (firstCard.offsetWidth + gap), behavior: "smooth" });
  };
  const syncActiveIndex = () => {
    const element = track.current;
    if (!element) return;
    const cards = [...element.querySelectorAll<HTMLElement>(".store-review-card")];
    if (!cards.length) return;
    const current = cards.reduce((closest, card, index) =>
      Math.abs(card.offsetLeft - element.scrollLeft) <
      Math.abs(cards[closest]!.offsetLeft - element.scrollLeft)
        ? index
        : closest,
    0);
    setActiveIndex(current);
  };
  return (
    <section className="retail-container store-reviews" aria-labelledby="customer-reviews-title">
      <div className="store-reviews-heading">
        <div>
          <span className="eyebrow">KIND WORDS FROM OUR CUSTOMERS</span>
          <h2 id="customer-reviews-title">Customer reviews</h2>
          <p>Read about the experiences customers have shared with our pharmacy team.</p>
        </div>
        {reviews.length > 0 && (
          <div className="store-reviews-controls">
            <span className="store-reviews-count" aria-live="polite">
              {activeIndex + 1} of {reviews.length}
            </span>
            <button
              type="button"
              className="store-reviews-arrow"
              aria-label="Previous customer review"
              disabled={activeIndex === 0}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="store-reviews-arrow"
              aria-label="Next customer review"
              disabled={activeIndex >= reviews.length - 1}
              onClick={() => move(1)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}
      </div>
      {reviews.length ? (
        <div
          ref={track}
          className="store-reviews-track"
          onScroll={syncActiveIndex}
          role="region"
          aria-label="Customer reviews; swipe or use the review controls to browse"
          tabIndex={0}
        >
          {reviews.map((review) => (
            <article className="store-review-card" key={review.id}>
              <div className="store-review-card-top">
                <div className="store-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star
                      key={index}
                      size={16}
                      fill={index < review.rating ? "currentColor" : "none"}
                    />
                  ))}
                </div>
                <span>{review.rating}.0</span>
              </div>
              <blockquote>{review.review_text}</blockquote>
              <div className="store-review-author">
                <span aria-hidden="true">{review.customer_name.trim().charAt(0).toUpperCase()}</span>
                <div>
                  <strong>{review.customer_name}</strong>
                  <time dateTime={review.created_at}>
                    {new Intl.DateTimeFormat("en-NG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(review.created_at))}
                  </time>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="store-reviews-empty" aria-live="polite">
          <span className="store-reviews-empty-stars" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
              <Star key={index} size={17} />
            ))}
          </span>
          <p>{isPending ? "Loading customer reviews…" : "Customer reviews will appear here."}</p>
        </div>
      )}
    </section>
  );
}
