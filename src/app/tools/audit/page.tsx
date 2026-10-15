import type { Metadata } from "next";
import { AuditTool } from "./AuditTool";

export const metadata: Metadata = {
  title: "Riftbound Space Audit — TES Tools",
};

export default function AuditPage() {
  return <AuditTool />;
}
