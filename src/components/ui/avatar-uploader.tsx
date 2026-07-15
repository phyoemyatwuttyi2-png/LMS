"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export function AvatarUploader({ src, size = 80 }: { src?: string | null; size?: number }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads/profile", { method: "POST", body: fd });
      const json = await res.json();
      if (json?.success) {
        // reload to pick up new profilePhoto from server
        location.reload();
      } else {
        alert(json?.message || "Upload failed");
      }
    } catch (err) {
      console.error(err);
      alert("Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        className="flex cursor-pointer items-center justify-center rounded-full bg-secondary text-secondary-foreground"
        style={{ width: size, height: size }}
      >
        {src ? (
          // use next/image for local public path
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="Profile" className="h-full w-full rounded-full object-cover" />
        ) : (
          <span className="text-xl font-semibold">?</span>
        )}
      </div>

      {uploading && <p className="mt-2 text-sm text-slate-500">Uploading...</p>}
    </div>
  );
}
