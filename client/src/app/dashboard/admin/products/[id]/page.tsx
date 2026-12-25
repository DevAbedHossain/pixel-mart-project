import type { Metadata } from "next";
import { AdminProductDetails } from "@/components/admin/admin-product-details";

export const metadata: Metadata = { title: "Product details" };

export default async function AdminProductPage({ params }: PageProps<"/dashboard/admin/products/[id]">) {
  const { id } = await params;
  return <AdminProductDetails key={id} id={id} />;
}
