import type { FormTemplateV1, LocalText, Option } from "@/lib/form-template.types";

/** Pick the text for a language, falling back to English. */
export function t(text: LocalText | undefined, lang: string): string {
  if (text === undefined) return "";
  if (typeof text === "string") return text;
  return text[lang] ?? text.en;
}

/** Languages the form offers, English first. */
export function formLanguages(schema: FormTemplateV1): string[] {
  const langs = schema.languages?.length ? schema.languages : ["en"];
  return ["en", ...langs.filter((l) => l !== "en")];
}

export const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "हिन्दी",
  ml: "മലയാളം",
  kok: "कोंकणी",
  kn: "ಕನ್ನಡ",
  ta: "தமிழ்",
  mr: "मराठी",
};

export type NoticeContext = {
  business_name: string;
  privacy_contact_name?: string | null;
  privacy_contact_email?: string | null;
  privacy_contact_phone?: string | null;
};

/** Fill {{business_name}}, {{retention}} and {{privacy_contact}} in the DPDP notice. */
export function noticeText(schema: FormTemplateV1, lang: string, ctx: NoticeContext): string {
  if (!schema.notice) return "";
  const contact =
    [ctx.privacy_contact_name, ctx.privacy_contact_email, ctx.privacy_contact_phone]
      .filter(Boolean)
      .join(", ") || ctx.business_name;
  return t(schema.notice.text, lang)
    .replaceAll("{{business_name}}", ctx.business_name)
    .replaceAll("{{retention}}", schema.notice.retention)
    .replaceAll("{{privacy_contact}}", contact);
}

/** Used when a body_area field doesn't list its own areas. */
export const DEFAULT_BODY_AREAS: Option[] = [
  "head", "face", "ear", "neck", "chest", "stomach", "upper_back", "lower_back",
  "left_shoulder", "right_shoulder", "left_upper_arm", "right_upper_arm",
  "left_forearm", "right_forearm", "left_wrist", "right_wrist", "left_hand", "right_hand",
  "left_ribs", "right_ribs", "hip", "left_thigh", "right_thigh",
  "left_calf", "right_calf", "left_ankle", "right_ankle", "left_foot", "right_foot", "other",
].map((value) => ({
  value,
  label: value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
}));

export const ID_DOC_NAMES: Record<string, string> = {
  passport: "Passport",
  driving_licence: "Driving licence",
  voter_id: "Voter ID",
  pan: "PAN card",
  aadhaar_masked: "Masked Aadhaar",
};
