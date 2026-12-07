import { PageHeader } from "../../components/ui/States";
import { TransportExplorer } from "./TransportExplorer";

export function NearbyPage() {
  return (
    <>
      <PageHeader
        title="Nearby transport"
        intro="All transport near you, closest first."
      />
      <TransportExplorer />
    </>
  );
}
