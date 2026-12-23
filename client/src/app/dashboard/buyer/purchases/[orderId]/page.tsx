import type { Metadata } from "next";
import { OrderDetails } from "@/components/purchases/order-details";

export const metadata: Metadata = { title: "Order details" };

export default async function OrderDetailsPage({ params }: PageProps<"/dashboard/buyer/purchases/[orderId]">) {
  const { orderId } = await params;
  return <OrderDetails key={orderId} orderId={orderId} />;
}
