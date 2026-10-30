"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        // Hanya akun yang sudah diundang admin yang boleh masuk
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      console.error("Login gagal:", error);
      setStatus("error");
      if (error.status === 429) {
        setMessage(
          "Terlalu banyak permintaan tautan. Tunggu beberapa menit lalu coba lagi.",
        );
      } else {
        const detail = error.code ?? error.message;
        setMessage(
          `Tidak bisa mengirim tautan. Pastikan email Anda sudah diundang oleh admin. (kode: ${detail})`,
        );
      }
      return;
    }
    setStatus("sent");
    setMessage("Tautan masuk sudah dikirim. Periksa kotak masuk email Anda.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl border border-black/10 p-6 shadow-sm dark:border-white/15"
      >
        <h1 className="text-xl font-semibold">Silsilah Keluarga Besar</h1>
        <p className="text-sm opacity-70">
          Masuk dengan email yang sudah didaftarkan admin. Kami kirimkan
          tautan masuk, tanpa kata sandi.
        </p>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@contoh.com"
          className="w-full rounded-lg border border-black/20 bg-transparent px-3 py-2 dark:border-white/25"
        />
        <button
          type="submit"
          disabled={status === "loading" || status === "sent"}
          className="w-full rounded-lg bg-emerald-700 px-3 py-2 font-medium text-white disabled:opacity-60"
        >
          {status === "loading" ? "Mengirim…" : "Kirim tautan masuk"}
        </button>
        {message && (
          <p
            role="status"
            className={
              status === "error" ? "text-sm text-red-600" : "text-sm text-emerald-700"
            }
          >
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
