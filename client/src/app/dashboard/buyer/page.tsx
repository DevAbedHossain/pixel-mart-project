import type { Metadata } from "next";
import { BuyerOverview } from "@/components/overview/buyer-overview";

export const metadata: Metadata = { title: "Overview" };

export default function BuyerOverviewPage() {
  return <BuyerOverview />;
}
