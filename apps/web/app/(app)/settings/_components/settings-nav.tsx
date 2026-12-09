import { SubNav } from "@/components/sub-nav";

const links = [
  { href: "/settings", label: "General" },
  { href: "/settings/alerts", label: "Alerts" },
  { href: "/settings/updates", label: "Updates" },
];

export function SettingsNav() {
  return <SubNav label="Settings" links={links} />;
}
