import type { Metadata } from "next";
import { SellerOverview } from "@/components/seller/seller-overview";

export const metadata: Metadata = { title: "Seller Overview" };

export default function SellerOverviewPage() {
  return <SellerOverview />;
}
