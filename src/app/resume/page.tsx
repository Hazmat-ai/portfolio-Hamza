import type { Metadata } from "next";
import { Portfolio } from "@/components/convergence/Portfolio";
import { portfolioData } from "@/data/convergence/slices";
export const metadata: Metadata = {
  title: "Résumé",
  description: "Hamza Rizvi’s experience, education, projects and skills.",
  alternates: { canonical: "/resume" },
};
export default function ResumePage() {
  return (
    <Portfolio data={portfolioData()} initialTab="resume" autoIntro={false} />
  );
}
