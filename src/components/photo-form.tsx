"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { PHOTO_SIZE } from "@/lib/photos";
import { Icon } from "./icons";
import { btnPrimary, btnSecondary } from "./ui";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/**
 * Potong bagian tengah menjadi persegi lalu kecilkan ke PHOTO_SIZE (WebP,
 * atau JPEG bila browser tidak bisa membuat WebP). Foto HP belasan MB jadi
 * sekitar 100 KB, jadi pohon tetap ringan dibuka.
 */
async function squareThumb(file: File): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(PHOTO_SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas tidak tersedia");
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  bmp.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.85));
  let blob = await toBlob("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  if (!blob) throw new Error("gagal mengompres");
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `foto.${ext}`, { type: blob.type });
}

export function PhotoForm({
  upload,
  remove,
  hasPhoto,
}: {
  upload: Action;
  remove: Action;
  hasPhoto: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [upState, uploadAction, uploading] = useActionState(
    async (prev: ActionState, fd: FormData) => {
      const result = await upload(prev, fd);
      // Setelah berhasil, kosongkan pilihan agar form siap dipakai lagi.
      if (result?.ok) {
        setFile(null);
        setPreview(null);
        if (input.current) input.current.value = "";
      }
      return result;
    },
    null,
  );
  const [rmState, removeAction, removing] = useActionState(remove, null);
  // Aksi terakhir yang dijalankan; hanya pesan dari aksi itu yang tampil.
  const [last, setLast] = useState<"upload" | "remove" | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    setLocalError("");
    setLast(null); // pilihan baru: pesan hasil sebelumnya tidak relevan lagi
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    try {
      const small = await squareThumb(chosen);
      setFile(small);
      setPreview(URL.createObjectURL(small));
    } catch {
      // Browser tidak bisa membaca berkas ini (misalnya HEIC): kirim apa adanya,
      // server yang menolak bila formatnya tidak didukung.
      setFile(chosen);
      setPreview(null);
      setLocalError("Pratinjau tidak tersedia untuk berkas ini; foto dikirim apa adanya.");
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.set("photo", file);
    setLast("upload");
    startTransition(() => uploadAction(fd));
  }

  function submitRemove(e: React.FormEvent) {
    e.preventDefault();
    setLast("remove");
    startTransition(() => removeAction(new FormData()));
  }

  // Selama aksi berjalan, sembunyikan pesan lamanya (bisa dari percobaan sebelumnya).
  const state =
    last === "upload" && !uploading ? upState : last === "remove" && !removing ? rmState : null;

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-line px-4 py-6 text-center transition hover:border-primary/50 hover:bg-surface-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Pratinjau foto" className="size-28 rounded-full object-cover" />
          ) : (
            <span className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Icon name="camera" className="size-6" />
            </span>
          )}
          <span className="text-sm">
            <span className="font-semibold text-primary">
              {file ? "Ganti pilihan" : hasPhoto ? "Pilih foto baru" : "Pilih foto"}
            </span>
            <span className="block text-xs text-muted">
              Bagian tengah dipotong persegi dan dikecilkan otomatis.
            </span>
          </span>
          <input
            ref={input}
            type="file"
            accept="image/*"
            onChange={pick}
            className="sr-only"
          />
        </label>
        <button type="submit" disabled={!file || uploading} className={`w-full ${btnPrimary}`}>
          {uploading ? "Mengunggah…" : "Simpan foto"}
        </button>
      </form>

      {hasPhoto && (
        <form onSubmit={submitRemove}>
          <button type="submit" disabled={removing} className={`w-full ${btnSecondary}`}>
            <Icon name="trash" className="size-4" />
            {removing ? "Menghapus…" : "Hapus foto"}
          </button>
        </form>
      )}

      {localError && <p className="text-xs text-muted">{localError}</p>}
      {state?.error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary-soft px-3 py-2 text-sm text-primary">
          <Icon name="check" className="size-4" />
          {state.ok}
        </p>
      )}
    </div>
  );
}
