import {
  IconBookmarkFilled,
  IconClock,
  IconCompass,
  IconHeadphones,
  IconPhoto,
  IconRadio,
  IconRepeat,
  IconSearch,
} from "@tabler/icons-react";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import IconQuranStand from "@/components/icons/IconQuranStand";
import { DuaNavIcon } from "@/components/icons/DuaIcon";
import { SalawatNavIcon } from "@/components/icons/SalawatIcon";
import { CreateSadaqahIcon } from "@/components/icons/SadaqahIcons";
import { SebhaNavIcon } from "@/components/icons/SebhaIcon";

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
  {
    href: "/listen-quran",
    icon: IconRepeat,
    title: "features.repeatHifz.title",
    desc: "features.repeatHifz.desc",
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
    href: "/generate-ayah-image",
    icon: IconPhoto,
    title: "features.ayahToImage.title",
    desc: "features.ayahToImage.desc",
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
    href: "/search-ayah",
    icon: IconSearch,
    title: "features.searchAyah.title",
    desc: "features.searchAyah.desc",
    gradient: "from-primary/30 to-primary/5",
  },
  {
    href: "/azkar",
    icon: DuaNavIcon,
    title: "features.azkar.title",
    desc: "features.azkar.desc",
    gradient: "from-primary/50 to-primary/10",
  },
  {
    href: "/read-hadith",
    icon: SalawatNavIcon,
    title: "features.hadith.title",
    desc: "features.hadith.desc",
    gradient: "from-primary/20 to-primary/5",
  },
];

export const secondaryTools: HomeTool[] = [
  {
    href: "/qibla",
    icon: IconCompass,
    title: "tools.qibla.title",
    desc: "tools.qibla.desc",
  },
  {
    href: "/tasbeeh",
    icon: SebhaNavIcon,
    title: "tools.tasbeeh.title",
    desc: "tools.tasbeeh.desc",
  },
  {
    href: "/sadaqa-garya",
    icon: CreateSadaqahIcon,
    title: "tools.sadaqaGarya.title",
    desc: "tools.sadaqaGarya.desc",
  },
  {
    href: "/favourites",
    icon: IconBookmarkFilled,
    title: "tools.favourites.title",
    desc: "tools.favourites.desc",
  },
];
