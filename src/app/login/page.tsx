"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/icons";
import { btnPrimary, cardClass, inputClass } from "@/components/ui";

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

  const buttonClass = `w-full ${btnPrimary}`;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-soft">
          <Icon name="tree" className="size-7" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Keluarga Besar</p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Silsilah Keluarga</h1>
        </div>
      </div>

      <div className={`${cardClass} w-full max-w-sm space-y-5 p-6 sm:p-7`}>
        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-semibold">Masuk</h2>
              <p className="text-sm text-muted">
                Masuk dengan email yang sudah didaftarkan admin. Kami kirimkan
                kode masuk ke email Anda, tanpa kata sandi.
              </p>
            </div>
            <div className="relative">
              <Icon
                name="mail"
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
              />
              <input
                type="email"
                required
                autoComplete="email"
                aria-label="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@contoh.com"
                className={`${inputClass} pl-11`}
              />
            </div>
            <button type="submit" disabled={loading} className={buttonClass}>
              {loading ? "Mengirim…" : "Kirim kode masuk"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="space-y-4">
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-semibold">Masukkan kode</h2>
              <p className="text-sm text-muted">
                Kami mengirim kode ke <strong className="text-ink">{email}</strong>.
                Periksa juga folder spam. Jika email hanya berisi tautan, klik
                tautan itu di browser yang sama dengan halaman ini.
              </p>
            </div>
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
              className="w-full text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Gunakan email lain
            </button>
          </form>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Icon name="lock" className="size-3.5" />
        Situs privat, hanya untuk anggota keluarga yang diundang.
      </p>
    </main>
  );
}
