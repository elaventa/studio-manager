"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui";

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "primary",
  ...button
}: {
  children: React.ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger";
} & Omit<ComponentProps<"button">, "type" | "className">) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant)} {...button}>
      {pending ? pendingText : children}
    </button>
  );
}
