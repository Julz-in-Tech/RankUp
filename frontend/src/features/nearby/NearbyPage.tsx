import { PageHeader } from "../../components/ui/States";
import { TransportExplorer } from "./TransportExplorer";

export function NearbyPage() {
  return (
    <>
      <PageHeader
        title="Nearby transport"
        intro="Taxi ranks, bus stops, train and Gautrain stations, metered taxis and more, closest first."
      />
      <TransportExplorer />
    </>
  );
}
