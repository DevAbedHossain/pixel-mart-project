import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryStrip } from "@/components/home/category-strip";
import { CustomerReviews } from "@/components/home/customer-reviews";
import { FeaturedCreators } from "@/components/home/featured-creators";
import { Hero } from "@/components/home/hero";
import { HowItWorks } from "@/components/home/how-it-works";
import { ProductGridSection } from "@/components/home/product-grid-section";
import { SellerCta } from "@/components/home/seller-cta";
import { TrendingProducts } from "@/components/home/trending-products";
import { WhyPixelMart } from "@/components/home/why-pixelmart";
import { getCategories, getHomeSections, getLatestReviews } from "@/lib/api";

export default async function HomePage() {
  const [home, categories, reviews] = await Promise.all([getHomeSections(), getCategories(), getLatestReviews()]);

  const heroProducts = home ? [...home.featured, ...home.recent, ...home.trending] : [];

  return (
    <>
      <Hero products={heroProducts} />
      <CategoryStrip categories={categories ?? []} />

      {home ? (
        <>
          <ProductGridSection
            id="featured"
            eyebrow="Featured products"
            title="Worth a closer look"
            description="Approved products with the best buyer ratings."
            products={home.featured}
            action={{ label: "Explore all products", href: "/explore" }}
          />
          <TrendingProducts products={home.trending} />
          <FeaturedCreators creators={home.creators} />
        </>
      ) : (
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div role="alert" className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
            <p className="font-semibold">We couldn&apos;t load products right now.</p>
            <p className="mt-1 text-sm text-muted-foreground">Please check your connection and try again.</p>
            <Button asChild variant="outline" className="mt-5">
              <Link href="/">
                <RotateCw aria-hidden /> Try again
              </Link>
            </Button>
          </div>
        </div>
      )}

      <WhyPixelMart />

      {home && (
        <ProductGridSection
          id="recent"
          eyebrow="Recently added"
          title="Fresh from creators"
          description="The newest products to pass review."
          products={home.recent}
          columns={4}
          action={{ label: "See all new products", href: "/explore?sort=newest" }}
        />
      )}

      <CustomerReviews reviews={reviews.slice(0, 8)} />
      <HowItWorks />
      <SellerCta />
    </>
  );
}
