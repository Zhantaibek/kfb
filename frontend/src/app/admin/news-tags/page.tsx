import { NewsTagsManager } from "@/components/admin/NewsTagsManager";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Теги новостей" };

export default function AdminNewsTagsPage() {
  return <NewsTagsManager />;
}
