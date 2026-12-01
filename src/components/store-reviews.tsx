import { useCallback, useEffect, useRef, useState } from "react";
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

function lastReviewStart(element: HTMLDivElement, cards: ArrayLike<HTMLElement>) {
  const first = cards[0];
  if (!first) return 0;
  const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0;
  const visible = Math.max(1, Math.floor((element.clientWidth + gap) / (first.offsetWidth + gap)));
  return Math.max(0, cards.length - visible);
}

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
  const moveTo = useCallback((index: number) => {
    const element = track.current;
    const cards = element?.querySelectorAll<HTMLElement>(".store-review-card");
    const card = cards?.[index];
    if (!element || !card) return;
    element.scrollTo({ left: card.offsetLeft, behavior: "smooth" });
  }, []);
  const syncActiveIndex = () => {
    const element = track.current;
    if (!element) return;
    const cards = [...element.querySelectorAll<HTMLElement>(".store-review-card")];
    if (!cards.length) return;
    const current = cards.reduce(
      (closest, card, index) =>
        Math.abs(card.offsetLeft - element.scrollLeft) <
        Math.abs(cards[closest]!.offsetLeft - element.scrollLeft)
          ? index
          : closest,
      0,
    );
    setActiveIndex(Math.min(current, lastReviewStart(element, cards)));
  };
  useEffect(() => {
    if (reviews.length < 2) return;
    const timer = window.setInterval(() => {
      const element = track.current;
      if (
        !element ||
        document.hidden ||
        element.matches(":hover") ||
        element.contains(document.activeElement) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      const cards = element.querySelectorAll<HTMLElement>(".store-review-card");
      const next = activeIndex >= lastReviewStart(element, cards) ? 0 : activeIndex + 1;
      moveTo(next);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeIndex, moveTo, reviews.length]);
  const lastIndex = () => {
    const element = track.current;
    const cards = element?.querySelectorAll<HTMLElement>(".store-review-card");
    return element && cards ? lastReviewStart(element, cards) : 0;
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
          <span className="store-reviews-count" aria-live="polite">
            {activeIndex + 1} of {reviews.length}
          </span>
        )}
      </div>
      {reviews.length ? (
        <div className="store-reviews-carousel">
          <button
            type="button"
            className="store-reviews-arrow"
            aria-label="Previous customer review"
            onClick={() => moveTo(activeIndex <= 0 ? lastIndex() : activeIndex - 1)}
          >
            <ChevronLeft size={20} />
          </button>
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
                  <div
                    className="store-review-stars"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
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
                  <span aria-hidden="true">
                    {review.customer_name.trim().charAt(0).toUpperCase()}
                  </span>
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
          <button
            type="button"
            className="store-reviews-arrow"
            aria-label="Next customer review"
            onClick={() => moveTo(activeIndex >= lastIndex() ? 0 : activeIndex + 1)}
          >
            <ChevronRight size={20} />
          </button>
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
