import type { Metadata } from "next";
import Registration from "./registration";
import "../parthiyatra.css";

export const metadata: Metadata = { title: "Registration | AP Youth Parthi Yatra 2027" };

export default function Page() {
  return <Registration />;
}
