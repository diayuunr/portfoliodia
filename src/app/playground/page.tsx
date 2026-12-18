import type { Metadata } from "next";
import Playground from "@/components/playground/Playground";

export const metadata: Metadata = {
  title: "Playground",
  description: "A tiny floating-island game: walk around and discover highlights from Diayu's portfolio.",
};

export default function PlaygroundPage() {
  return <Playground />;
}
