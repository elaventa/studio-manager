import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";

// Small, dependency-free building blocks. Swap for shadcn/ui later if you like.

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(30,20,60,0.04),0_4px_16px_rgba(30,20,60,0.05)] ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-brand-950 sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-base text-zinc-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const inputClass =
  "w-full min-h-12 rounded-lg border-2 border-zinc-300 bg-white px-3 py-2.5 text-lg text-zinc-900 " +
  "focus:border-brand-700 focus:outline-none focus:ring-1 focus:ring-brand-600 disabled:bg-zinc-100";

type FieldProps = {
  label: string;
  name: string;
  help?: string;
  errors?: string[];
} & ComponentProps<"input">;

export function Field({ label, name, help, errors, className = "", ...input }: FieldProps) {
  const id = input.id ?? name;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-base font-semibold text-zinc-900">
        {label}
      </label>
      <input
        id={id}
        name={name}
        className={inputClass}
        aria-invalid={errors?.length ? true : undefined}
        {...input}
      />
      {help && <p className="mt-1 text-sm text-zinc-600">{help}</p>}
      <FieldError errors={errors} />
    </div>
  );
}

type SelectProps = {
  label: string;
  name: string;
  help?: string;
  errors?: string[];
  options: readonly { value: string; label: string }[];
} & ComponentProps<"select">;

export function Select({ label, name, help, errors, options, className = "", ...select }: SelectProps) {
  const id = select.id ?? name;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-base font-semibold text-zinc-900">
        {label}
      </label>
      <select id={id} name={name} className={inputClass} {...select}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {help && <p className="mt-1 text-sm text-zinc-600">{help}</p>}
      <FieldError errors={errors} />
    </div>
  );
}

export function Checkbox({
  label,
  name,
  help,
  ...input
}: { label: string; name: string; help?: string } & ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-base text-zinc-900">
      <input type="checkbox" name={name} className="mt-0.5 h-6 w-6 shrink-0 rounded border-zinc-300" {...input} />
      <span>
        <span className="font-medium">{label}</span>
        {help && <span className="block text-sm text-zinc-600">{help}</span>}
      </span>
    </label>
  );
}

export function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-base font-medium text-red-700">⚠ {errors[0]}</p>;
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-green-200 bg-green-50 text-green-800",
    info: "border-zinc-200 bg-zinc-50 text-zinc-700",
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-base ${styles}`}>
      {children}
    </div>
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link href={href} className={buttonClass(variant)}>
      {children}
    </Link>
  );
}

export function buttonClass(variant: "primary" | "secondary" | "danger" = "primary") {
  const base =
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-base font-semibold " +
    "transition disabled:cursor-not-allowed disabled:opacity-60";
  return {
    primary: `${base} bg-brand-700 text-white shadow-sm shadow-brand-900/20 hover:bg-brand-800`,
    secondary: `${base} border-2 border-brand-200 bg-white text-brand-800 hover:border-brand-300 hover:bg-brand-50`,
    danger: `${base} bg-red-600 text-white hover:bg-red-700`,
  }[variant];
}

export function Badge({ children, tone = "zinc" }: { children: ReactNode; tone?: "zinc" | "green" | "amber" }) {
  const styles = {
    zinc: "bg-brand-50 text-brand-800",
    green: "bg-green-100 text-green-800",
    amber: "bg-amber-100 text-amber-800",
  }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${styles}`}>{children}</span>;
}
