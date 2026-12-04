"use client";

import type { FormField, Option } from "@/lib/form-template.types";
import { DEFAULT_BODY_AREAS, ID_DOC_NAMES, t } from "@/lib/forms/text";
import { PhotoPicker } from "@/components/intake/photo-picker";
import { SignaturePad } from "@/components/intake/signature-pad";
import type { Uploader } from "@/components/intake/uploads";

const input =
  "w-full min-h-14 rounded-xl border-2 border-zinc-300 bg-white px-4 py-3 text-lg text-zinc-900 " +
  "focus:border-brand-700 focus:outline-none focus:ring-1 focus:ring-brand-600";

type Props = {
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
  lang: string;
  today: string;
  upload: Uploader;
  staff?: { id: string; name: string }[];
};

/** One question on the tablet / QR form. */
export function FieldInput(props: Props) {
  const { field, error, lang } = props;

  if (field.type === "paragraph") {
    return <p className="rounded-lg bg-zinc-100 px-4 py-3 text-base text-zinc-700">{t(field.text, lang)}</p>;
  }

  const label = field.type === "consent" ? null : t(field.label, lang);
  return (
    <div id={`field-${field.id}`} className="scroll-mt-24">
      {label && (
        <p id={`label-${field.id}`} className="mb-2 text-lg font-semibold text-zinc-900">
          {label}
          {field.required ? <span className="text-red-600"> *</span> : <span className="text-base font-normal text-zinc-500"> (optional)</span>}
        </p>
      )}
      {field.help && <p className="-mt-1 mb-2 text-base text-zinc-500">{t(field.help, lang)}</p>}
      <div role="group" aria-labelledby={label ? `label-${field.id}` : undefined}>
        <Control {...props} />
      </div>
      {error && <p className="mt-1.5 text-base font-medium text-red-600">{error}</p>}
    </div>
  );
}

function Control({ field, value, onChange, lang, today, upload, staff }: Props) {
  const s = typeof value === "string" ? value : "";

  switch (field.type) {
    case "paragraph":
      return null;

    case "text":
      return <input className={input} value={s} maxLength={field.max_length ?? 500} onChange={(e) => onChange(e.target.value)} autoComplete={field.maps_to === "client.full_name" ? "name" : "off"} />;

    case "textarea":
      return <textarea className={input} rows={4} value={s} maxLength={field.max_length ?? 5000} onChange={(e) => onChange(e.target.value)} />;

    case "number":
      return (
        <div className="flex items-center gap-2">
          <input
            className={`${input} max-w-40`}
            type="number"
            inputMode="decimal"
            min={field.min}
            max={field.max}
            step={field.step ?? "any"}
            value={typeof value === "number" || typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
          />
          {field.unit && <span className="text-zinc-600">{field.unit}</span>}
        </div>
      );

    case "phone":
      return <input className={input} type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={s} onChange={(e) => onChange(e.target.value)} />;

    case "email":
      return <input className={input} type="email" inputMode="email" autoComplete="email" value={s} onChange={(e) => onChange(e.target.value)} />;

    case "date":
      return <input className={`${input} max-w-56`} type="date" min={field.min} max={field.max} value={s} onChange={(e) => onChange(e.target.value)} />;

    case "date_of_birth":
      return <input className={`${input} max-w-56`} type="date" max={today} value={s} onChange={(e) => onChange(e.target.value)} />;

    case "single_choice":
      return <SingleChoice options={field.options} display={field.display} allowOther={field.allow_other} value={s} onChange={onChange} lang={lang} />;

    case "multi_choice": {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const toggle = (v: string) => {
        if (v === "none") return onChange(selected.includes("none") ? [] : ["none"]);
        const rest = selected.filter((x) => x !== "none");
        onChange(rest.includes(v) ? rest.filter((x) => x !== v) : [...rest, v]);
      };
      const options = [...field.options, ...(field.none_option ? [{ value: "none", label: "None of these" }] : [])];
      return (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <Chip key={o.value} on={selected.includes(o.value)} onClick={() => toggle(o.value)}>
              {t(o.label, lang)}
            </Chip>
          ))}
        </div>
      );
    }

    case "yes_no": {
      const v = (value ?? {}) as { answer?: boolean; details?: string };
      const showDetails = (field.details_if === "yes" && v.answer === true) || (field.details_if === "no" && v.answer === false);
      return (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Chip on={v.answer === true} onClick={() => onChange({ ...v, answer: true })} wide>Yes</Chip>
            <Chip on={v.answer === false} onClick={() => onChange({ ...v, answer: false })} wide>No</Chip>
          </div>
          {showDetails && (
            <input
              className={input}
              placeholder={t(field.details_label, lang) || "Please give details"}
              value={v.details ?? ""}
              onChange={(e) => onChange({ ...v, details: e.target.value })}
            />
          )}
        </div>
      );
    }

    case "consent": {
      const accepted = (value as { accepted?: boolean } | undefined)?.accepted === true;
      return (
        <label className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 ${accepted ? "border-brand-700 bg-zinc-50" : "border-zinc-300 bg-white"}`}>
          <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0" checked={accepted} onChange={(e) => onChange({ accepted: e.target.checked })} />
          <span className="text-zinc-900">
            {t(field.statement, lang)}
            {field.required ? <span className="text-red-600"> *</span> : <span className="text-base text-zinc-500"> (optional)</span>}
          </span>
        </label>
      );
    }

    case "signature": {
      const saved = !!(value as { path?: string } | undefined)?.path;
      return (
        <SignaturePad
          saved={saved}
          onSave={async (png) => onChange({ path: await upload(field.id, png) })}
          onClear={() => onChange(undefined)}
        />
      );
    }

    case "photo": {
      const paths = ((value as { paths?: string[] } | undefined)?.paths ?? []) as string[];
      return (
        <PhotoPicker
          fieldId={field.id}
          paths={paths}
          max={field.max_files ?? 3}
          capture={field.capture}
          onChange={(p) => onChange(p.length ? { paths: p } : undefined)}
          upload={upload}
        />
      );
    }

    case "id_document": {
      const v = (value ?? {}) as { doc_type?: string; number?: string; paths?: string[] };
      const sides = field.photo?.sides ?? [];
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {field.accepted.map((d) => (
              <Chip key={d} on={v.doc_type === d} onClick={() => onChange({ ...v, doc_type: d })}>
                {ID_DOC_NAMES[d] ?? d}
              </Chip>
            ))}
          </div>
          {v.doc_type === "aadhaar_masked" && (
            <p className="text-base text-amber-800">Please show the masked Aadhaar, where only the last 4 digits are visible.</p>
          )}
          {field.capture_number !== "none" && (
            <div>
              <p className="mb-1 text-base text-zinc-700">
                {field.capture_number === "last4" ? "Last 4 characters of the ID number" : "ID number"}
              </p>
              <input
                className={`${input} max-w-56 uppercase`}
                maxLength={field.capture_number === "last4" ? 4 : 30}
                autoComplete="off"
                value={v.number ?? ""}
                onChange={(e) => onChange({ ...v, number: e.target.value })}
              />
            </div>
          )}
          {sides.length > 0 && (
            <PhotoPicker
              fieldId={field.id}
              paths={v.paths ?? []}
              max={sides.length}
              capture={field.photo?.capture}
              label={sides.length > 1 ? "Photo of the front" : "Take a photo of the ID"}
              onChange={(p) => onChange({ ...v, paths: p })}
              upload={upload}
            />
          )}
        </div>
      );
    }

    case "body_area": {
      const v = (value ?? {}) as { areas?: string[]; note?: string };
      const areas = v.areas ?? [];
      const options = field.areas ?? DEFAULT_BODY_AREAS;
      const toggle = (a: string) =>
        onChange({
          ...v,
          areas: field.multiple ? (areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a]) : areas.includes(a) ? [] : [a],
        });
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {options.map((o) => (
              <Chip key={o.value} on={areas.includes(o.value)} onClick={() => toggle(o.value)}>
                {t(o.label, lang)}
              </Chip>
            ))}
          </div>
          {field.allow_note && (
            <input className={input} placeholder="Anything more exact? (for example: inner, near the elbow)" value={v.note ?? ""} onChange={(e) => onChange({ ...v, note: e.target.value })} />
          )}
        </div>
      );
    }

    case "staff_picker":
      return (
        <select className={input} value={s} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {(staff ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      );
  }
}

function SingleChoice({
  options,
  display,
  allowOther,
  value,
  onChange,
  lang,
}: {
  options: Option[];
  display?: "radio" | "dropdown" | "buttons";
  allowOther?: boolean;
  value: string;
  onChange: (v: unknown) => void;
  lang: string;
}) {
  const isOther = value !== "" && !options.some((o) => o.value === value);
  if (display === "dropdown") {
    return (
      <select className={input} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {t(o.label, lang)}
          </option>
        ))}
      </select>
    );
  }
  return (
    <div className="space-y-2">
      <div className={display === "buttons" ? "flex flex-wrap gap-2" : "flex flex-col items-start gap-2"}>
        {options.map((o) => (
          <Chip key={o.value} on={value === o.value} onClick={() => onChange(o.value)}>
            {t(o.label, lang)}
          </Chip>
        ))}
        {allowOther && (
          <Chip on={isOther} onClick={() => onChange(isOther ? "" : " ")}>
            Other
          </Chip>
        )}
      </div>
      {allowOther && isOther && (
        <input className={input} placeholder="Please say" value={value.trimStart()} onChange={(e) => onChange(e.target.value || " ")} autoFocus />
      )}
    </div>
  );
}

function Chip({ on, onClick, children, wide }: { on: boolean; onClick: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-12 rounded-xl border-2 px-5 py-2 text-lg ${wide ? "min-w-28" : ""} ${
        on ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50"
      }`}
    >
      {on && <span aria-hidden>✓ </span>}
      {children}
    </button>
  );
}
