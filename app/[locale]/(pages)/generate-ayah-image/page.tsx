import QuranOfflineGate from "@/components/offline/QuranOfflineGate";
import GenerateAyahImage from "./GenerateAyahImage";

export default function GenerateAyahImagePage() {
  return (
    <QuranOfflineGate
      titleKey="offline.quranDataRequiredTitle"
      descriptionKey="offline.quranDataRequiredDescription"
    >
      <GenerateAyahImage />
    </QuranOfflineGate>
  );
}
