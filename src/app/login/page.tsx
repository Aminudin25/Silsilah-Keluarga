"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "@/components/icons";
import { btnPrimary, inputClass } from "@/components/ui";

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
    <main className="flex min-h-screen flex-wrap">
      <section className="flex flex-[1_1_420px] flex-col justify-between gap-12 bg-deep bg-[repeating-linear-gradient(135deg,rgb(242_198_109/0.08)_0_2px,transparent_2px_22px)] p-8 text-on-deep sm:p-12">
        <div className="flex items-center gap-2.5 text-lg font-extrabold">
          <span className="flex size-10 items-center justify-center rounded-xl bg-saffron text-on-saffron">
            <Icon name="tree" className="size-[22px]" />
          </span>
          Silsilah
        </div>
        <div className="flex max-w-md flex-col gap-4">
          <p className="text-[13px] font-bold tracking-[0.12em] text-saffron uppercase">
            Keluarga Besar
          </p>
          <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-[44px]">
            Satu pohon, banyak cerita.
          </h1>
          <p className="text-[17px] text-on-deep-muted">
            Ruang pribadi keluarga untuk mencatat siapa kita dan dari mana kita berasal.
            Hanya anggota yang diundang yang bisa masuk.
          </p>
        </div>
        <p className="flex items-center gap-2 text-sm text-on-deep-muted">
          <Icon name="lock" className="size-4" />
          Data pribadi seperti tanggal lahir dan kontak hanya terlihat oleh keluarga.
        </p>
      </section>

      <section className="flex flex-[1_1_420px] items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-6">
          {step === "email" ? (
            <form onSubmit={sendCode} className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-3xl font-extrabold tracking-tight">Masuk</h2>
                <p className="text-muted">
                  Pakai email yang sudah didaftarkan admin. Kami kirim kode masuk ke email
                  Anda, tanpa kata sandi.
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-bold">
                  Email
                </label>
                <div className="relative">
                  <Icon
                    name="mail"
                    className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
                  />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className={`${inputClass} py-3 pl-11`}
                  />
                </div>
              </div>
              <button type="submit" disabled={loading} className={`${buttonClass} py-3.5`}>
                {loading ? "Mengirim…" : "Kirim kode"}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyCode} className="space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-3xl font-extrabold tracking-tight">Cek email Anda</h2>
                <p className="text-muted">
                  Masukkan kode yang kami kirim ke <strong className="text-ink">{email}</strong>.
                  Periksa juga folder spam. Jika email hanya berisi tautan, klik tautan itu di
                  browser yang sama dengan halaman ini.
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="kode" className="text-sm font-bold">
                  Kode masuk
                </label>
                <input
                  id="kode"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={10}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••••"
                  className={`${inputClass} py-3 text-center text-3xl font-bold tracking-[0.4em]`}
                />
              </div>
              <button type="submit" disabled={loading} className={`${buttonClass} py-3.5`}>
                {loading ? "Memeriksa…" : "Masuk"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setError("");
                }}
                className="min-h-11 w-full text-sm font-semibold text-primary underline-offset-2 hover:underline"
              >
                Ganti email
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

          <p className="rounded-xl bg-gold-soft px-4 py-3.5 text-sm text-gold">
            Belum punya akses? Minta admin keluarga mengundang email Anda.
          </p>
        </div>
      </section>
    </main>
  );
}
