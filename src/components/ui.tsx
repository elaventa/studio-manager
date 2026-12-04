import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";

// Small, dependency-free building blocks. Swap for shadcn/ui later if you like.

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-zinc-200 bg-white p-5 shadow-sm ${className}`}>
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
        <h1 className="text-2xl font-semibold text-zinc-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 shadow-sm " +
  "focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 disabled:bg-zinc-100";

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
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-zinc-800">
        {label}
      </label>
      <input
        id={id}
        name={name}
        className={inputClass}
        aria-invalid={errors?.length ? true : undefined}
        {...input}
      />
      {help && <p className="mt-1 text-xs text-zinc-500">{help}</p>}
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
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-zinc-800">
        {label}
      </label>
      <select id={id} name={name} className={inputClass} {...select}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {help && <p className="mt-1 text-xs text-zinc-500">{help}</p>}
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
    <label className="flex items-start gap-3 text-sm text-zinc-800">
      <input type="checkbox" name={name} className="mt-0.5 h-5 w-5 rounded border-zinc-300" {...input} />
      <span>
        <span className="font-medium">{label}</span>
        {help && <span className="block text-xs text-zinc-500">{help}</span>}
      </span>
    </label>
  );
}

export function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="mt-1 text-sm text-red-600">{errors[0]}</p>;
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-green-200 bg-green-50 text-green-800",
    info: "border-zinc-200 bg-zinc-50 text-zinc-700",
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>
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
    "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium " +
    "transition disabled:cursor-not-allowed disabled:opacity-60";
  return {
    primary: `${base} bg-zinc-900 text-white hover:bg-zinc-700`,
    secondary: `${base} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50`,
    danger: `${base} bg-red-600 text-white hover:bg-red-700`,
  }[variant];
}

export function Badge({ children, tone = "zinc" }: { children: ReactNode; tone?: "zinc" | "green" | "amber" }) {
  const styles = {
    zinc: "bg-zinc-100 text-zinc-700",
    green: "bg-green-100 text-green-800",
    amber: "bg-amber-100 text-amber-800",
  }[tone];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles}`}>{children}</span>;
}
