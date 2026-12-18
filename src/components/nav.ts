import { BookOpen, BookMarked, Gem, Home, Mic, PlayCircle } from "lucide-react";
import { FEATURES } from "@/lib/features";

const ALL_NAV = [
  { href: "/", label: "Utama", short: "Utama", icon: Home },
  { href: "/dars-bukhari", label: "Dars Soheh al-Bukhari", short: "Bukhari", icon: BookOpen },
  { href: "/dars-muslim", label: "Dars Soheh Muslim", short: "Muslim", icon: BookMarked },
  { href: "/fawaid-zahabiyyah", label: "Fawaid Zahabiyyah", short: "Fawaid", icon: Gem },
  { href: "/dars-syeikhuna", label: "Dars Syeikhuna", short: "Dars", icon: PlayCircle },
  { href: "/podcast-hikmah", label: "Podcast Hikmah", short: "Podcast", icon: Mic },
];

/** Dars Syeikhuna is hidden while FEATURES.dars is off (see src/lib/features.ts). */
export const NAV = ALL_NAV.filter((n) => FEATURES.dars || n.href !== "/dars-syeikhuna");
