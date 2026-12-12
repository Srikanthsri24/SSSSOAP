import type { Metadata } from "next";
import Dashboard from "./dashboard";
import "../parthiyatra.css";

export const metadata: Metadata = {
  title: "Coordinator Portal | AP Youth Parthi Yatra 2027",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Dashboard />;
}
