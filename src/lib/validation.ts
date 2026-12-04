import { z } from "zod";
import { normalizePhone } from "@/lib/phone";

export type FormState = {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export function fieldErrors(error: z.ZodError): FormState {
  return {
    error: "Please fix the highlighted fields.",
    fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>,
  };
}

/** Empty input becomes null, so optional columns store NULL instead of "". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export { normalizePhone };

const phone = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const n = normalizePhone(v ?? "");
    if (n === "invalid") {
      ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number or +country code." });
      return z.NEVER;
    }
    return n;
  });

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(""), z.null()])
  // An unticked checkbox is left out of the form data entirely.
  .optional()
  .transform((v) => v === "on" || v === "true");

// ---------------------------------------------------------------------------
// Opening hours: {"mon":[["10:00","20:00"]], "tue":[], ...}
// ---------------------------------------------------------------------------
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export type OpeningHours = Partial<Record<Day, [string, string][]>>;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const openingHours = z
  .string()
  .default("{}")
  .transform((s, ctx) => {
    try {
      return JSON.parse(s) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "Opening hours are not valid." });
      return z.NEVER;
    }
  })
  .pipe(
    z.partialRecord(
      z.enum(DAYS),
      z.array(
        z.tuple([time, time]).refine(([a, b]) => a < b, "Closing time must be after opening time"),
      ),
    ),
  );

const reviewUrl = optionalText(500).refine(
  (v) => v === null || /^https:\/\/(g\.page|maps\.app\.goo\.gl|www\.google\.[a-z.]+|search\.google\.com|goo\.gl)\//.test(v),
  "Paste the Google review link that starts with https://",
);

// ---------------------------------------------------------------------------
// Schemas for each form
// ---------------------------------------------------------------------------
export const VERTICALS = [
  { value: "tattoo", label: "Tattoo studio" },
  { value: "piercing", label: "Piercing studio" },
  { value: "salon", label: "Salon" },
  { value: "spa", label: "Spa" },
  { value: "clinic", label: "Clinic" },
  { value: "other", label: "Other" },
] as const;

export const onboardingSchema = z.object({
  business_name: z.string().trim().min(1, "Enter your business name").max(120),
  vertical: z.enum(["tattoo", "piercing", "salon", "spa", "clinic", "other"]),
  owner_name: z.string().trim().min(1, "Enter your name").max(80),
  owner_is_artist: checkbox,
  branch_name: z.string().trim().min(1, "Name your first branch").max(80),
  branch_address: optionalText(300),
  branch_phone: phone,
  privacy_email: z.email("Enter an email clients can write to about their data"),
});

export const branchSchema = z.object({
  name: z.string().trim().min(1, "Enter a branch name").max(80),
  address: optionalText(300),
  phone,
  google_review_url: reviewUrl,
  opening_hours: openingHours,
  active: checkbox,
});

export const ROLES = [
  { value: "staff", label: "Staff", help: "Clients, visits, forms and the follow-up list" },
  { value: "manager", label: "Manager", help: "Everything staff can do, plus branches, forms and staff" },
  { value: "owner", label: "Owner", help: "Everything, including the access log and deleting client data" },
] as const;

export const memberSchema = z.object({
  display_name: z.string().trim().min(1, "Enter a name").max(80),
  phone,
  role: z.enum(["owner", "manager", "staff"]),
  is_artist: checkbox,
  default_branch_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.uuid().nullable()),
  active: checkbox,
});

export const inviteSchema = z.object({
  email: z.email("Enter a valid email"),
});

export const passwordSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(72),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

/** Only allow redirects inside this app (stops open-redirect tricks). */
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
    ? next
    : fallback;
}

// ---------------------------------------------------------------------------
// Clients and visits (staff screens)
// ---------------------------------------------------------------------------
const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.iso.date("Pick a valid date").nullable());

const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.uuid().nullable());

export const clientSchema = z.object({
  full_name: z.string().trim().min(1, "Enter the client's name").max(120),
  phone: phone.refine((v) => v === null || /^\+[1-9][0-9]{6,14}$/.test(v), "Enter a valid mobile number"),
  email: optionalText(254).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email"),
  date_of_birth: optionalDate,
  gender: optionalText(40),
  notes: optionalText(2000),
  stop_whatsapp: checkbox,
});

export const VISIT_STATUSES = [
  { value: "checked_in", label: "Checked in" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export const visitSchema = z.object({
  branch_id: z.uuid("Choose a branch"),
  artist_id: optionalUuid,
  service_type: optionalText(40),
  description: optionalText(1000),
  visit_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick the date and time"),
  amount: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== "" ? Number(v) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v < 10_000_000), "Enter an amount in rupees"),
  status: z.enum(["checked_in", "in_progress", "completed", "cancelled"]),
  notes: optionalText(2000),
});

export const eraseSchema = z.object({
  confirm_name: z.string().trim().min(1, "Type the client's name to confirm"),
  reason: z.string().trim().min(3, "Say why, for example: client asked by WhatsApp on 4 Dec").max(300),
});
