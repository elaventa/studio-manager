"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { DEFAULT_PREFS, TEXT_SIZES, applyPrefs, readPrefs, type DisplayPrefs } from "@/lib/display-prefs";

export function DisplaySettings() {
  const [prefs, setPrefs] = useState<DisplayPrefs>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);

  // localStorage only exists in the browser, so read it after mounting.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from this device's storage
    setPrefs(readPrefs());
    setReady(true);
  }, []);

  const change = (patch: Partial<DisplayPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    applyPrefs(next); // takes effect at once, everywhere in the app
  };

  const option = (on: boolean) =>
    `flex min-h-14 items-center justify-center rounded-xl border-2 px-3 text-center font-semibold transition ${
      on ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-200 bg-white text-zinc-800 hover:border-brand-300"
    }`;

  return (
    <div className={`space-y-6 ${ready ? "" : "opacity-60"}`}>
      <Card>
        <h2 className="text-lg font-semibold">Text size</h2>
        <p className="mb-4 text-base text-zinc-600">Changes the size of all words and buttons.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Text size">
          {TEXT_SIZES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={prefs.text === t.value}
              onClick={() => change({ text: t.value })}
              className={option(prefs.text === t.value)}
            >
              <span style={{ fontSize: t.sample }}>{t.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 rounded-xl bg-brand-50 px-4 py-3 text-base text-brand-950">
          Preview: <strong>Anita Fernandes</strong> · last visit yesterday · 3 visits
        </p>
      </Card>

      <Card>
        <Toggle
          label="Stronger contrast"
          help="Darker text and borders, white background. Easier in bright light or for weaker eyesight."
          on={prefs.contrast === "high"}
          onChange={(on) => change({ contrast: on ? "high" : "normal" })}
        />
      </Card>

      <Card>
        <Toggle
          label="Less movement"
          help="Turns off animations, such as the shimmer while pages load."
          on={prefs.motion === "reduce"}
          onChange={(on) => change({ motion: on ? "reduce" : "normal" })}
        />
      </Card>

      <button
        type="button"
        onClick={() => change(DEFAULT_PREFS)}
        className="min-h-12 rounded-xl px-3 text-base font-medium text-brand-700 underline hover:bg-brand-50"
      >
        Reset to normal
      </button>
    </div>
  );
}

function Toggle({ label, help, on, onChange }: { label: string; help: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-4 text-left">
      <span className="flex-1">
        <span className="block text-lg font-semibold">{label}</span>
        <span className="block text-base text-zinc-600">{help}</span>
      </span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? "bg-brand-600" : "bg-zinc-300"}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
      </span>
    </button>
  );
}
