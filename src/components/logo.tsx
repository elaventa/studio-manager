import { Icon } from "@/components/icons";

/** The app's mark: an ink drop on a violet tile. */
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : "h-10 w-10 rounded-xl";
  const icon = size === "lg" ? "h-8 w-8" : "h-6 w-6";
  return (
    <span
      className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-sm shadow-brand-900/30 ${box}`}
      aria-hidden
    >
      <Icon name="drop" className={icon} />
    </span>
  );
}
