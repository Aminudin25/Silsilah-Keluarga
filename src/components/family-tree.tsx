"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as f3 from "family-chart";
import "family-chart/styles/family-chart.css";
import "./family-tree.css";
import { cardHtml, type TreeDatum } from "@/lib/tree-data";
import { Icon } from "./icons";
import { Avatar, btnPrimary, btnSecondary, cardClass, GenBadge, inputClass } from "./ui";

// Harus sama dengan ukuran .ft-card di family-tree.css
const CARD_W = 140;
const CARD_H = 136;

type Chart = ReturnType<typeof f3.createChart>;

/** Ringkasan orang untuk panel samping; disiapkan di server. */
export type PersonSummary = {
  id: string;
  full_name: string;
  /** nama dengan Alm./Almh. bila sudah wafat */
  title: string;
  label: string;
  sub: string;
  is_living: boolean;
  photo_url: string | null;
  gen: number;
  parents: string;
  spouses: string;
  children: number;
};

const DEPTHS = [1, 2, 3, 4, 6];

/** Library tidak membedakan garis pasangan; tandai agar bisa diwarnai. */
function markSpouseLinks(el: HTMLElement) {
  el.querySelectorAll<SVGPathElement>("path.link").forEach((p) => {
    const d = (p as SVGPathElement & { __data__?: { spouse?: boolean } }).__data__;
    p.classList.toggle("ft-spouse", !!d?.spouse);
  });
}

export function FamilyTree({
  data,
  people,
  initialId,
}: {
  data: TreeDatum[];
  people: PersonSummary[];
  initialId: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const [mainId, setMainId] = useState(initialId);
  const [up, setUp] = useState(3);
  const [down, setDown] = useState(3);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.innerHTML = "";

    const chart = f3.createChart(el, data);
    chart
      .setTransitionTime(450)
      .setCardXSpacing(CARD_W + 24)
      .setCardYSpacing(CARD_H + 48)
      .setShowSiblingsOfMain(true)
      .setSingleParentEmptyCard(false)
      // anak dan saudara mengikuti urutan "anak ke-" (lihat compareSiblings)
      .setSortChildrenFunction((a, b) => (a.data.order as number) - (b.data.order as number))
      .setAncestryDepth(3)
      .setProgenyDepth(3)
      .setLinkSpouseText((a, b) => a.data.data.spouseNotes?.[b.data.id] ?? "");

    chart
      .setCardHtml()
      .setCardDim({ w: CARD_W, h: CARD_H })
      .setCardInnerHtmlCreator((d) => cardHtml(d.data.data as TreeDatum["data"]))
      .setOnHoverPathToMain();

    chart.setAfterUpdate(() => {
      setMainId(chart.getMainDatum().id);
      markSpouseLinks(el);
    });
    chart.updateMainId(initialId);
    // "initial" selalu memaksa muat-semua (kartu jadi sangat kecil di HP).
    // Bangun dulu, lalu pusatkan di orang fokus pada skala yang terbaca.
    chart.updateTree({ initial: true, transition_time: 0 });
    chart.updateTree({
      tree_position: "main_to_middle",
      scale: el.clientWidth < 520 ? 0.8 : 1,
      transition_time: 0,
    });
    chartRef.current = chart;

    return () => {
      chartRef.current = null;
      el.innerHTML = "";
    };
  }, [data, initialId]);

  function focusOn(id: string) {
    const chart = chartRef.current;
    if (!chart) return;
    chart.updateMainId(id);
    chart.updateTree({ tree_position: "main_to_middle" });
  }

  function setDepth(kind: "up" | "down", n: number) {
    const chart = chartRef.current;
    if (kind === "up") setUp(n);
    else setDown(n);
    if (!chart) return;
    if (kind === "up") chart.setAncestryDepth(n);
    else chart.setProgenyDepth(n);
    chart.updateTree({ tree_position: "main_to_middle" });
  }

  function zoom(amount: number) {
    const svg = chartRef.current?.svg;
    if (svg) f3.handlers.manualZoom({ amount, svg, transition_time: 250 });
  }

  const focus = people.find((p) => p.id === mainId) ?? people[0];
  const selectClass = `${inputClass} py-2 text-sm`;
  const zoomBtn =
    "flex size-11 items-center justify-center text-ink transition hover:bg-surface-2";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">Fokus pada</p>
          <h1 className="truncate text-3xl font-extrabold tracking-tight">{focus?.title}</h1>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="w-full space-y-1 sm:w-64">
            <span className="text-xs font-semibold text-muted">Pindah fokus ke</span>
            <select value={mainId} onChange={(e) => focusOn(e.target.value)} className={selectClass}>
              {people.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-muted">Gen. di atas</span>
            <select value={up} onChange={(e) => setDepth("up", Number(e.target.value))} className={selectClass}>
              {DEPTHS.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-muted">Gen. di bawah</span>
            <select value={down} onChange={(e) => setDepth("down", Number(e.target.value))} className={selectClass}>
              {DEPTHS.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <div className="flex overflow-hidden rounded-xl border border-line bg-surface">
            <button type="button" aria-label="Perkecil" onClick={() => zoom(1 / 1.25)} className={zoomBtn}>
              <Icon name="minus" className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Perbesar"
              onClick={() => zoom(1.25)}
              className={`${zoomBtn} border-l border-line`}
            >
              <Icon name="plus" className="size-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => chartRef.current?.updateTree({ tree_position: "fit" })}
            className={`${btnSecondary} min-h-11`}
          >
            <Icon name="maximize" className="size-4" />
            Lihat semua
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="min-w-0 flex-[999_1_600px]" aria-label="Pohon silsilah">
          <div ref={box} className="f3 f3-cont ft-box" />
          <p className="mt-2 text-xs text-muted">
            Ketuk kartu untuk berpindah fokus. Geser untuk menjelajah, cubit atau tombol −/+ untuk zoom.
          </p>
        </section>

        <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          {focus && (
            <div className={`${cardClass} space-y-4 p-5`}>
              <div className="flex items-center gap-3">
                <Avatar person={focus} size="lg" tone={focus.gen === 1 ? "saffron" : "green"} />
                <div className="min-w-0">
                  <p className="truncate text-lg font-extrabold">{focus.title}</p>
                  {focus.sub && <p className="text-sm text-muted">{focus.sub}</p>}
                </div>
              </div>
              <GenBadge gen={focus.gen} />
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted">Orang tua</dt>
                <dd className="font-semibold">{focus.parents || "—"}</dd>
                <dt className="text-muted">Pasangan</dt>
                <dd className="font-semibold">{focus.spouses || "—"}</dd>
                <dt className="text-muted">Anak</dt>
                <dd className="font-semibold">
                  {focus.children > 0 ? `${focus.children} orang` : "—"}
                </dd>
              </dl>
              <Link href={`/orang/${focus.id}`} className={`w-full ${btnPrimary}`}>
                Buka profil
              </Link>
            </div>
          )}

          <div className={`${cardClass} space-y-2.5 p-5 text-sm`}>
            <p className="font-extrabold">Keterangan</p>
            <p className="flex items-center gap-3">
              <span className="h-0.5 w-6 bg-[var(--link-spouse)]" />
              Pernikahan
            </p>
            <p className="flex items-center gap-3">
              <span className="h-0.5 w-6 bg-[var(--link-line)]" />
              Garis keturunan
            </p>
            <p className="flex items-center gap-3">
              <span className="size-4 rounded-full bg-saffron" />
              Generasi 1 (leluhur paling atas)
            </p>
            <p className="flex items-center gap-3">
              <span className="flex size-4 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-surface">
                ?
              </span>
              Data belum dipastikan benar
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
