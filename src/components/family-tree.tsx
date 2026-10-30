"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as f3 from "family-chart";
import "family-chart/styles/family-chart.css";
import "./family-tree.css";
import { cardHtml, type TreeDatum } from "@/lib/tree-data";
import { Icon } from "./icons";
import { btnPrimary, btnSecondary, cardClass, inputClass } from "./ui";

// Harus sama dengan ukuran .ft-card di family-tree.css
const CARD_W = 190;
const CARD_H = 84;

type Chart = ReturnType<typeof f3.createChart>;
type Option = { id: string; label: string };

const DEPTHS = [1, 2, 3, 4, 6];

export function FamilyTree({
  data,
  options,
  initialId,
}: {
  data: TreeDatum[];
  options: Option[];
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
      .setCardXSpacing(CARD_W + 56)
      .setCardYSpacing(CARD_H + 60)
      .setShowSiblingsOfMain(true)
      .setSingleParentEmptyCard(false)
      .setAncestryDepth(3)
      .setProgenyDepth(3)
      .setLinkSpouseText((a, b) => a.data.data.spouseNotes?.[b.data.id] ?? "");

    const card = chart
      .setCardHtml()
      .setCardDim({ w: CARD_W, h: CARD_H })
      .setCardInnerHtmlCreator((d) => cardHtml(d.data.data as TreeDatum["data"], d.data.id))
      .setOnHoverPathToMain();
    card.setOnCardClick((e: MouseEvent, d: Parameters<typeof card.onCardClickDefault>[1]) => {
      // Tombol "Profil" di kartu berpindah halaman; selain itu pindah fokus.
      if ((e.target as HTMLElement).closest("a[data-profile]")) return;
      card.onCardClickDefault(e, d);
    });

    chart.setAfterUpdate(() => setMainId(chart.getMainDatum().id));
    chart.updateMainId(initialId);
    // "initial" selalu memaksa muat-semua (kartu jadi sangat kecil di HP).
    // Bangun dulu, lalu pusatkan di orang fokus pada skala yang terbaca.
    chart.updateTree({ initial: true, transition_time: 0 });
    chart.updateTree({
      tree_position: "main_to_middle",
      scale: el.clientWidth < 520 ? 0.85 : 1,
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

  const selectClass = `${inputClass} py-2 text-sm`;

  return (
    <div className="space-y-3">
      <div className={`${cardClass} grid grid-cols-2 gap-3 p-4 sm:grid-cols-4`}>
        <label className="col-span-2 space-y-1">
          <span className="text-xs font-medium text-muted">Fokus ke</span>
          <select
            value={mainId}
            onChange={(e) => focusOn(e.target.value)}
            className={selectClass}
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted">Generasi di atas</span>
          <select value={up} onChange={(e) => setDepth("up", Number(e.target.value))} className={selectClass}>
            {DEPTHS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted">Generasi di bawah</span>
          <select value={down} onChange={(e) => setDepth("down", Number(e.target.value))} className={selectClass}>
            {DEPTHS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Link href={`/orang/${mainId}`} className={btnPrimary}>
          <Icon name="users" className="size-4" />
          Buka profil
        </Link>
        <button
          type="button"
          onClick={() => chartRef.current?.updateTree({ tree_position: "fit" })}
          className={btnSecondary}
        >
          <Icon name="maximize" className="size-4" />
          Lihat semua
        </button>
        <span className="text-xs text-muted sm:ml-auto">
          Ketuk kartu untuk berpindah fokus. Geser dan cubit untuk zoom.
        </span>
      </div>

      <div ref={box} className="f3 f3-cont ft-box" aria-label="Pohon silsilah" />
    </div>
  );
}
