import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-100 via-[#f6f5fb] to-[#f6f5fb] px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size="lg" />
          <p className="mt-3 text-2xl font-bold tracking-tight text-brand-950">Studio Manager</p>
          <p className="text-base text-zinc-600">Consent forms, clients and WhatsApp follow-ups</p>
        </div>
        {children}
      </div>
    </main>
  );
}
