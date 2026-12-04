"use client";

import { useState } from "react";
import { shrinkImage, type Uploader } from "@/components/intake/uploads";

/**
 * Take or choose photos. Each one uploads as soon as it is picked, and the
 * answer keeps only the storage paths. Thumbnails stay in this browser.
 */
export function PhotoPicker({
  fieldId,
  paths,
  max,
  capture,
  label = "Take a photo",
  onChange,
  upload,
}: {
  fieldId: string;
  paths: string[];
  max: number;
  capture?: "camera" | "any";
  label?: string;
  onChange: (paths: string[]) => void;
  upload: Uploader;
}) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await shrinkImage(file);
      const path = await upload(fieldId, blob);
      setThumbs((t) => ({ ...t, [path]: URL.createObjectURL(blob) }));
      onChange([...paths, path]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = (path: string) => {
    if (thumbs[path]) URL.revokeObjectURL(thumbs[path]);
    onChange(paths.filter((p) => p !== path));
  };

  return (
    <div>
      {paths.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {paths.map((p) => (
            <div key={p} className="relative">
              {thumbs[p] ? (
                // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                <img src={thumbs[p]} alt="" className="h-24 w-24 rounded-lg border border-zinc-200 object-cover" />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-xs text-zinc-500">
                  Photo
                </div>
              )}
              <button
                type="button"
                onClick={() => remove(p)}
                className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-zinc-900 text-sm text-white"
                aria-label="Remove photo"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {paths.length < max && (
        <label className={`inline-flex cursor-pointer items-center rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium ${busy ? "opacity-60" : ""}`}>
          {busy ? "Uploading…" : paths.length ? "Add another photo" : label}
          <input
            type="file"
            accept="image/*"
            capture={capture === "camera" ? "environment" : undefined}
            className="sr-only"
            disabled={busy}
            onChange={add}
          />
        </label>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
