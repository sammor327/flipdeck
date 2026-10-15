import type { Metadata } from "next";
import { ShortsTool } from "./ShortsTool";

export const metadata: Metadata = {
  title: "Long-form → Shorts — TES Tools",
};

export default function ShortsPage() {
  return <ShortsTool />;
}
