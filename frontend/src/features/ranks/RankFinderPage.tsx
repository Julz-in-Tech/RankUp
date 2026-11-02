import { PageHeader } from "../../components/ui/States";
import { TransportExplorer } from "../nearby/TransportExplorer";

const TAXI_RANKS = ["taxi_rank"];

export function RankFinderPage() {
  return (
    <>
      <PageHeader
        title="Find a taxi rank"
        intro="Find ranks near you, or anywhere you're planning to go. Search by area or by rank name."
      />
      <TransportExplorer
        fixedCategories={TAXI_RANKS}
        nameSearch={{ label: "Search taxi ranks by name", placeholder: "Or search a rank by name" }}
      />
    </>
  );
}
