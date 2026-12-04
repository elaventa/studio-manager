"use client";

import { createClient } from "@/lib/supabase/client";

/** Uploads one file for a field and returns its storage path. */
export type Uploader = (fieldId: string, file: Blob) => Promise<string>;

const MAX_SIDE = 1600;

/**
 * Phone photos are often 4-10 MB. Shrink them to at most 1600 px on the long
 * side as JPEG, which is plenty for consent records and uploads fast on
 * studio Wi-Fi. If the browser can't decode the file (some HEIC), send it as is.
 */
export async function shrinkImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (blob) return blob;
  } catch {
    // fall through
  }
  return file;
}

/** Real uploads for a form link: ask our server for a signed URL, then send the bytes to Storage. */
export function linkUploader(token: string): Uploader {
  return async (fieldId, file) => {
    const res = await fetch(`/api/intake/${token}/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field_id: fieldId, mime_type: file.type, size: file.size }),
    });
    const body = (await res.json().catch(() => ({}))) as { path?: string; token?: string; error?: string };
    if (!res.ok || !body.path || !body.token) throw new Error(body.error ?? "Upload failed. Try again.");

    const { error } = await createClient()
      .storage.from("client-files")
      .uploadToSignedUrl(body.path, body.token, file, { contentType: file.type });
    if (error) throw new Error("Upload failed. Check the connection and try again.");
    return body.path;
  };
}

/** Preview mode: nothing leaves the browser. */
export const previewUploader: Uploader = async () => `preview/${crypto.randomUUID()}`;
