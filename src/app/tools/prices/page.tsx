import type { Metadata } from "next";
import { PricesTool } from "./PricesTool";

export const metadata: Metadata = {
  title: "Prices & Social Graphics — TES Tools",
};

export default function PricesPage() {
  return <PricesTool />;
}
