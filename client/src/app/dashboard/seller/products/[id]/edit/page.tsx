import type { Metadata } from "next";
import { EditProduct } from "@/components/seller/product-details";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/dashboard/seller/products/[id]/edit">) {
  const { id } = await params;
  return <EditProduct key={id} id={id} />;
}
