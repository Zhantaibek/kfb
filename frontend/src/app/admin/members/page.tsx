import { MembersManager } from "@/components/admin/MembersManager";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Участники торгов" };

export default function AdminMembersPage() {
  return <MembersManager />;
}
