"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Açık pencerelerin (`.modal-overlay`) en üstteki: z-index'i en büyük olan,
 * eşitse belgede en son gelen. Pencereler iç içe ya da kardeş çizilebiliyor
 * (onay 110, üstte açılan ayrıntı 105, ayrıntı 100); belge sırası tek başına
 * yetmiyor.
 */
export function enUstPencere(): Element | null {
  let enUst: Element | null = null;
  let enZ = -Infinity;
  document.querySelectorAll(".modal-overlay").forEach((el) => {
    const z = Number.parseInt(getComputedStyle(el).zIndex, 10);
    const deger = Number.isNaN(z) ? 0 : z;
    if (deger >= enZ) {
      enZ = deger;
      enUst = el;
    }
  });
  return enUst;
}

/**
 * Escape bu pencereyi kapatır — ama yalnız EN ÜSTTEKİ pencere bu ise. Üstünde
 * onay penceresi açıkken Escape önce onu kapatır; altındaki ayrıntı açık kalır
 * (tek tuşla iki pencere birden kapanıp yazılan gerekçe kaybolmasın).
 *
 * Dönen ref pencerenin `.modal-overlay` öğesine verilir.
 */
export function useEscIleKapat<T extends HTMLElement = HTMLDivElement>(onKapat: () => void) {
  const ref = useRef<T>(null);
  const kapat = useEffectEvent(() => onKapat());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const ben = ref.current;
      if (!ben || enUstPencere() !== ben) return;
      e.preventDefault();
      kapat();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return ref;
}
