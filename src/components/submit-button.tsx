"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui";

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "primary",
  wide = false,
  ...button
}: {
  children: React.ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger";
  /** Full width, for the main button of a short form. */
  wide?: boolean;
} & Omit<ComponentProps<"button">, "type" | "className">) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant) + (wide ? " w-full" : "")} {...button}>
      {pending ? pendingText : children}
    </button>
  );
}
