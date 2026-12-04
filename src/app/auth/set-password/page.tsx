import { SetPasswordForm } from "./form";

export const metadata = { title: "Set password · Studio Manager" };

// Reached from an invite or password-reset email, after /auth/confirm has
// signed the user in. The action fails cleanly if there is no session.
export default function SetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <SetPasswordForm />
      </div>
    </main>
  );
}
