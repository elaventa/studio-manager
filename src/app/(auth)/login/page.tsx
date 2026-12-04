import { Suspense } from "react";
import { LoginForm } from "../auth-form";

export const metadata = { title: "Sign in · Studio Manager" };

export default function LoginPage() {
  // The form reads ?next= and ?error= from the URL, so it sits in Suspense.
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
