import {
  IconBookmarkFilled,
  IconClock,
  IconCompass,
  IconHeadphones,
  IconMicrophone,
  IconPhoto,
  IconRadio,
  IconRepeat,
  IconSearch,
} from "@tabler/icons-react";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import IconQuranStand from "@/components/icons/IconQuranStand";
import { DuaNavIcon } from "@/components/icons/DuaIcon";
import { SalawatNavIcon } from "@/components/icons/SalawatIcon";
import { MySadaqatIcon } from "@/components/icons/SadaqahIcons";
import { SebhaNavIcon } from "@/components/icons/SebhaIcon";
import { KhatmaIcon } from "@/components/icons/KhatmaIcon";
import { TafseerIcon } from "@/components/icons/TafseerIcon";
import { AllahIcon } from "@/components/icons/AllahIcon";

export type HomeFeature = {
  href: string;
  icon: TablerIcon;
  title: string;
  desc: string;
  gradient: string;
};

export type HomeTool = {
  href: string;
  icon: TablerIcon;
  title: string;
  desc: string;
};

export const featuredFeatures: HomeFeature[] = [
  {
    href: "/khatmat",
    icon: KhatmaIcon as unknown as TablerIcon,
    title: "features.khatma.title",
    desc: "features.khatma.desc",
    gradient: "from-primary/30 to-primary/5",
  },
  {
    href: "/read-quran",
    icon: IconQuranStand,
    title: "features.readQuran.title",
    desc: "features.readQuran.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/listen-quran",
    icon: IconHeadphones,
    title: "features.listenQuran.title",
    desc: "features.listenQuran.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  ...(RECITATION_ENABLED
    ? [
        {
          href: "/recitation",
          icon: IconMicrophone,
          title: "features.recitation.title",
          desc: "features.recitation.desc",
          gradient: "from-primary/20 to-primary/5",
        },
      ]
    : []),
  {
    href: "/names-of-allah",
    icon: AllahIcon as unknown as TablerIcon,
    title: "features.namesOfAllah.title",
    desc: "features.namesOfAllah.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/read-hadith",
    icon: SalawatNavIcon,
    title: "features.hadith.title",
    desc: "features.hadith.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/read-tafsir",
    icon: TafseerIcon as unknown as TablerIcon,
    title: "features.tafsir.title",
    desc: "features.tafsir.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/prayer-times",
    icon: IconClock,
    title: "features.prayerTimes.title",
    desc: "features.prayerTimes.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/radios",
    icon: IconRadio,
    title: "features.listenRadio.title",
    desc: "features.listenRadio.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/azkar",
    icon: DuaNavIcon,
    title: "features.azkar.title",
    desc: "features.azkar.desc",
    gradient: "from-primary/50 to-primary/10",
  },
  {
    href: "/listen-quran",
    icon: IconRepeat,
    title: "features.repeatHifz.title",
    desc: "features.repeatHifz.desc",
    gradient: "from-primary/20 to-primary/5",
  },
  {
    href: "/search-ayah",
    icon: IconSearch,
    title: "features.searchAyah.title",
    desc: "features.searchAyah.desc",
    gradient: "from-primary/30 to-primary/5",
  },
  {
    href: "/generate-ayah-image",
    icon: IconPhoto,
    title: "features.ayahToImage.title",
    desc: "features.ayahToImage.desc",
    gradient: "from-primary/20 to-primary/5",
  },
];

export const secondaryTools: HomeTool[] = [
  {
    href: "/tasbeeh",
    icon: SebhaNavIcon,
    title: "tools.tasbeeh.title",
    desc: "tools.tasbeeh.desc",
  },
  {
    href: "/qibla",
    icon: IconCompass,
    title: "tools.qibla.title",
    desc: "tools.qibla.desc",
  },
  {
    href: "/sadaqat",
    icon: MySadaqatIcon,
    title: "tools.sadaqat.title",
    desc: "tools.sadaqat.desc",
  },
  {
    href: "/favourites",
    icon: IconBookmarkFilled,
    title: "tools.favourites.title",
    desc: "tools.favourites.desc",
  },
];
