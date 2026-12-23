import type { Metadata } from "next";
import { ProductForm } from "@/components/seller/product-form";

export const metadata: Metadata = { title: "Add Product" };

export default function AddProductPage() {
  return <ProductForm />;
}
