import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sistema de diseño" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
