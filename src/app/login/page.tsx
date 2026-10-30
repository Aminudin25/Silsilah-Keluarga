"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Step = "email" | "code";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function describe(err: { status?: number; code?: string; message: string }) {
    if (err.status === 429) {
      return "Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.";
    }
    return `${err.code ?? err.message}`;
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        // Hanya akun yang sudah diundang admin yang boleh masuk
        shouldCreateUser: false,
        // Cadangan bila email berisi tautan (templat bawaan Supabase):
        // tautan hanya valid di browser yang sama dengan yang meminta.
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    setLoading(false);
    if (err) {
      console.error("Gagal mengirim kode:", err);
      setError(
        `Tidak bisa mengirim kode. Pastikan email Anda sudah diundang oleh admin. (${describe(err)})`,
      );
      return;
    }
    setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const supabase = createClient();
    const { error: err } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "email",
    });

    if (err) {
      console.error("Kode ditolak:", err);
      setLoading(false);
      setError(`Kode salah atau sudah kedaluwarsa. (${describe(err)})`);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  const inputClass =
    "w-full rounded-lg border border-black/20 bg-transparent px-3 py-2 dark:border-white/25";
  const buttonClass =
    "w-full rounded-lg bg-emerald-700 px-3 py-2 font-medium text-white disabled:opacity-60";

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-black/10 p-6 shadow-sm dark:border-white/15">
        <h1 className="text-xl font-semibold">Silsilah Keluarga Besar</h1>

        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <p className="text-sm opacity-70">
              Masuk dengan email yang sudah didaftarkan admin. Kami kirimkan
              kode masuk ke email Anda, tanpa kata sandi.
            </p>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@contoh.com"
              className={inputClass}
            />
            <button type="submit" disabled={loading} className={buttonClass}>
              {loading ? "Mengirim…" : "Kirim kode masuk"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="space-y-4">
            <p className="text-sm opacity-70">
              Kami mengirim kode ke <strong>{email}</strong>. Masukkan kode itu
              di bawah. Periksa juga folder spam. Jika email hanya berisi
              tautan, klik tautan itu di browser yang sama dengan halaman ini.
            </p>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="Kode dari email"
              className={`${inputClass} text-center text-2xl tracking-[0.3em]`}
            />
            <button type="submit" disabled={loading} className={buttonClass}>
              {loading ? "Memeriksa…" : "Masuk"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setError("");
              }}
              className="w-full text-sm underline opacity-70"
            >
              Gunakan email lain
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
