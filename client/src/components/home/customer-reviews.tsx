import Link from "next/link";
import { MessageSquareQuote, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import type { Review } from "@/lib/api";
import { initials } from "@/lib/format";

/** Latest reviews from verified buyers. Shows an honest empty state until reviews exist. */
export function CustomerReviews({ reviews }: { reviews: Review[] }) {
  return (
    <section aria-labelledby="reviews-heading" className="bg-muted/60 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="reviews-heading"
            eyebrow="Customer reviews"
            title="What buyers say"
            description="Reviews come only from buyers who purchased the product."
          />
        </Reveal>

        {reviews.length === 0 ? (
          <Reveal>
            <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
              <MessageSquareQuote className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
              <p className="mt-4 font-semibold">No reviews yet</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Reviews from verified buyers will appear here after their first purchases.
              </p>
            </div>
          </Reveal>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {reviews.map((review, index) => (
              <li key={review.id}>
                <Reveal delay={index * 0.05} className="h-full">
                  <figure className="flex h-full flex-col rounded-xl border bg-card p-6">
                    <div className="flex gap-0.5" aria-label={`Rated ${review.rating} out of 5`}>
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          aria-hidden
                          className={i < review.rating ? "size-4 fill-warm text-warm" : "size-4 text-border"}
                        />
                      ))}
                    </div>
                    <blockquote className="mt-4 line-clamp-5 flex-1 text-sm leading-relaxed">“{review.comment}”</blockquote>
                    <figcaption className="mt-6 flex items-center gap-3 border-t pt-4">
                      <Avatar className="size-9">
                        {review.reviewer.image && <AvatarImage src={review.reviewer.image} alt="" />}
                        <AvatarFallback>{initials(review.reviewer.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{review.reviewer.name}</p>
                        <Link
                          href={`/products/${review.product.slug}`}
                          className="block truncate text-xs text-muted-foreground hover:text-primary"
                        >
                          on {review.product.name}
                        </Link>
                      </div>
                    </figcaption>
                  </figure>
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
