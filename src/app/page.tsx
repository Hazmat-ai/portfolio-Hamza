import { Portfolio } from "@/components/convergence/Portfolio";
import { portfolioData } from "@/data/convergence/slices";
export default function HomePage() {
  return <Portfolio data={portfolioData()} />;
}
