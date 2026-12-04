// No imports, so both the browser (consent form) and the server can use it.

/**
 * Indian numbers to E.164 (+91XXXXXXXXXX). Numbers that already start with +
 * are kept, so tourists' foreign numbers work too. Returns null for empty
 * input and "invalid" for anything else.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.replace(/[\s\-().]/g, "");
  if (raw === "") return null;
  if (/^\+[1-9]\d{7,14}$/.test(raw)) return raw;
  if (/^0?[6-9]\d{9}$/.test(raw)) return "+91" + raw.slice(-10);
  if (/^91[6-9]\d{9}$/.test(raw)) return "+" + raw;
  if (/^00[1-9]\d{7,14}$/.test(raw)) return "+" + raw.slice(2);
  return "invalid";
}
