import type { Metadata } from "next";
import { AdminOrderDetailsView } from "@/components/admin/admin-order-details";

export const metadata: Metadata = { title: "Order details" };

export default async function AdminOrderPage({ params }: PageProps<"/dashboard/admin/orders/[id]">) {
  const { id } = await params;
  return <AdminOrderDetailsView key={id} id={id} />;
}
