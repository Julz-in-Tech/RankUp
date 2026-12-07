import { PageHeader } from "../../components/ui/States";
import { TransportExplorer } from "../nearby/TransportExplorer";

const TAXI_RANKS = ["taxi_rank"];

export function RankFinderPage() {
  return (
    <>
      <PageHeader
        title="Taxi ranks"
        intro="Near you, or by area or name."
      />
      <TransportExplorer
        fixedCategories={TAXI_RANKS}
        nameSearch={{ label: "Search taxi ranks by name", placeholder: "Search a rank by name, e.g. Bree" }}
      />
    </>
  );
}
