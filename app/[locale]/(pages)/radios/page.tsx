import OnlineOnly from "@/components/offline/OnlineOnly";
import Radios from "./components/Radios";

export default function App() {
  return (
    <OnlineOnly>
      <Radios />
    </OnlineOnly>
  );
}
