"use client";

import { useState } from "react";
import { normalizePhone } from "@/lib/phone";
import { Icon } from "@/components/icons";

/** Send the form link to the client's WhatsApp, or copy it. */
export function SendLink({ url, business }: { url: string; business: string }) {
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const normal = normalizePhone(phone);
  const valid = !!normal && normal !== "invalid";
  const text = `Hi! Please fill in your consent form for ${business} before your tattoo. It takes about 3 minutes: ${url}`;
  const wa = `https://wa.me/${valid ? normal!.replace(/[^\d]/g, "") : ""}?text=${encodeURIComponent(text)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* old browsers: the link is shown below to copy by hand */
    }
  };

  return (
    <div className="space-y-3">
      <label htmlFor="send-phone" className="block text-lg font-semibold">
        Send it to their WhatsApp
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="send-phone"
          type="tel"
          inputMode="tel"
          placeholder="Their mobile number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="min-h-14 flex-1 rounded-xl border-2 border-zinc-300 px-4 text-lg focus:border-brand-600 focus:outline-none"
        />
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!valid}
          onClick={(e) => !valid && e.preventDefault()}
          className={`flex min-h-14 items-center justify-center gap-2 rounded-xl px-5 text-lg font-bold text-white ${
            valid ? "bg-emerald-600 hover:bg-emerald-700" : "pointer-events-none bg-zinc-300"
          }`}
        >
          <Icon name="whatsapp" className="h-6 w-6" />
          Send
        </a>
      </div>
      {phone && !valid && <p className="text-base text-amber-800">Type a 10-digit mobile number, or + and the country code.</p>}
      <button type="button" onClick={copy} className="min-h-10 text-base font-medium text-brand-700 underline">
        {copied ? "Link copied ✓" : "Copy the link instead"}
      </button>
    </div>
  );
}
