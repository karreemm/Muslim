import catalogData from "@/public/data/listenQuran/mp3quran-catalog.json";
import type { Mp3QuranCatalog } from "@/lib/services/listenQuran/mp3quran";
import ListenQuranPage from "./ListenQuran";

const catalog = catalogData as unknown as Mp3QuranCatalog;

export default function App() {
  return <ListenQuranPage initialCatalog={catalog} />;
}
