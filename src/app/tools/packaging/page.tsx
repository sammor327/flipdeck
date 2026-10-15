import type { Metadata } from "next";
import { PackagingTool } from "./PackagingTool";

export const metadata: Metadata = {
  title: "YouTube Packaging — TES Tools",
};

export default function PackagingPage() {
  return <PackagingTool />;
}
