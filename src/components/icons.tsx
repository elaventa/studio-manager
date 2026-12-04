// Simple line icons (no extra library). Always shown next to a text label:
// an icon helps people who read slowly, the word removes any doubt.

const PATHS = {
  home: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5",
  form: "M8 3h8l3 3v15H5V3h3m0 0v3h8V3M8.5 12h7M8.5 16h5",
  people: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.5 3.5 0 0 1 0 6.7",
  message: "M4 5h16v11H8l-4 4V5zM8 9.5h8M8 12.5h5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13.5l1.6 1-1.5 2.6-1.8-.6a7 7 0 0 1-1.7 1L15.6 20h-3l-.4-1.9a7 7 0 0 1-1.7-1l-1.8.6-1.5-2.6 1.6-1a7 7 0 0 1 0-2l-1.6-1 1.5-2.6 1.8.6a7 7 0 0 1 1.7-1L12.6 4h3l.4 1.9a7 7 0 0 1 1.7 1l1.8-.6 1.5 2.6-1.6 1a7 7 0 0 1 0 2z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  tablet: "M6 3h12v18H6zM11 18h2",
  phone: "M8 3h8v18H8zM11 18h2",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2",
  store: "M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  back: "M15 5l-7 7 7 7",
  drop: "M12 3.5c-3 4-6 7.3-6 10.5a6 6 0 0 0 12 0c0-3.2-3-6.5-6-10.5zM9.5 14.5a2.5 2.5 0 0 0 2.5 2.5",
  chart: "M4 20h16M7 16v-4M12 16V8M17 16v-7",
  whatsapp: "M5 19l1.2-3.6A7.5 7.5 0 1 1 9 18.3L5 19zM9.5 9.5c.3 1.8 2.2 3.8 4 4.2l1-1 1.5.8-.3 1.3c-3 .3-6.5-3-6.4-6.2l1.3-.3.8 1.5-1 .7",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
