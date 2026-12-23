import type { Metadata } from "next";
import { SellerProductDetails } from "@/components/seller/product-details";

export const metadata: Metadata = { title: "Product details" };

export default async function SellerProductPage({ params }: PageProps<"/dashboard/seller/products/[id]">) {
  const { id } = await params;
  return <SellerProductDetails key={id} id={id} />;
}
