import { useEffect } from "react";

const selector = ".hero, .showcase-card, [data-magnetic]";

export function usePortfolioMotion(surface, preview) {
  useEffect(() => {
    const root = surface.current;
    if (preview || !root || !window.matchMedia) return;
    const pointer = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    const active = new Set();
    let frame = 0;
    let point;

    const reset = (element) => {
      delete element.dataset.tracking;
      active.delete(element);
    };
    const paint = () => {
      frame = 0;
      const { x, y, target } = point;
      for (const element of active) {
        if (!element.contains(target)) reset(element);
      }
      for (
        let element = target.closest(selector);
        element && root.contains(element);
        element = element.parentElement.closest(selector)
      ) {
        const bounds = element.getBoundingClientRect();
        const rx = Math.min(1, Math.max(0, (x - bounds.left) / bounds.width));
        const ry = Math.min(1, Math.max(0, (y - bounds.top) / bounds.height));
        element.style.setProperty("--pointer-x", rx * 100 + "%");
        element.style.setProperty("--pointer-y", ry * 100 + "%");
        element.style.setProperty("--offset-x", rx - 0.5);
        element.style.setProperty("--offset-y", ry - 0.5);
        element.dataset.tracking = "";
        active.add(element);
      }
    };
    const move = (event) => {
      if (!pointer.matches || event.pointerType !== "mouse") return;
      point = { x: event.clientX, y: event.clientY, target: event.target };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const clear = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const element of active) reset(element);
    };
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", clear);
    pointer.addEventListener("change", clear);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", clear);
      pointer.removeEventListener("change", clear);
      clear();
    };
  }, [surface, preview]);
}
