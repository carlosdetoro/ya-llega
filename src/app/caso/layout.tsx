import type { Metadata } from "next";

// Internal page for the portfolio: reachable by its address, kept out of search engines.
export const metadata: Metadata = { title: "Caso de estudio", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
