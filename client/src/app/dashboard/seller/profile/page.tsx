import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";

export const metadata: Metadata = { title: "My Profile" };

export default function SellerProfilePage() {
  return <ProfileView />;
}
