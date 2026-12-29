"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Cpu, X } from "lucide-react";

const SESSION_KEY = "stravix:cinematic-intro-seen";
const INTRO_DURATION_MS = 5000;

export function CinematicIntro() {
  const [visible, setVisible] = useState(false);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    if (sessionStorage.getItem(SESSION_KEY) === "1") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const showTimer = window.requestAnimationFrame(() => {
      setVisible(true);
      closeTimer.current = window.setTimeout(
        () => dismiss(),
        reducedMotion ? 700 : INTRO_DURATION_MS,
      );
    });

    return () => {
      window.cancelAnimationFrame(showTimer);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible]);

  function dismiss() {
    sessionStorage.setItem(SESSION_KEY, "1");
    setVisible(false);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }

  if (!visible) return null;

  return (
    <div className="cinematic-intro" role="dialog" aria-modal="true" aria-label="Stravix Gear introduction">
      <div className="cinematic-grid" aria-hidden="true" />
      <div className="cinematic-beam" aria-hidden="true" />
      <div className="cinematic-particles" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => (
          <span key={index} style={{ "--particle": index } as CSSProperties} />
        ))}
      </div>

      <button type="button" className="cinematic-skip" onClick={dismiss} aria-label="Skip introduction">
        <span>Skip intro</span>
        <X size={15} aria-hidden="true" />
      </button>

      <div className="cinematic-stage" aria-label="Gaming PC assembly and Stravix Gear brand reveal">
        <div className="cinematic-pc" aria-hidden="true">
          <div className="cinematic-panel cinematic-panel-back" />
          <div className="cinematic-motherboard">
            <span className="motherboard-circuit circuit-a" />
            <span className="motherboard-circuit circuit-b" />
            <div className="motherboard-chip" />
          </div>
          <div className="cinematic-cpu">
            <Cpu size={22} strokeWidth={1.4} />
          </div>
          <div className="cinematic-gpu">
            <span className="gpu-fan gpu-fan-a" />
            <span className="gpu-fan gpu-fan-b" />
          </div>
          <div className="cinematic-ram ram-a"><i /><i /><i /><i /></div>
          <div className="cinematic-ram ram-b"><i /><i /><i /><i /></div>
          <div className="cinematic-cooler cooler-a"><span /></div>
          <div className="cinematic-cooler cooler-b"><span /></div>
          <div className="cinematic-cooler cooler-c"><span /></div>
          <div className="cinematic-frame" />
          <div className="cinematic-glass" />
          <div className="cinematic-energy" />
        </div>

        <div className="cinematic-brand" aria-label="Stravix Gear">
          <div className="cinematic-logo-mark" aria-hidden="true">
            <Cpu size={28} strokeWidth={1.8} />
          </div>
          <div className="cinematic-wordmark">
            <span>STRAVIX</span>
            <strong>GEAR</strong>
          </div>
        </div>
      </div>

      <div className="cinematic-progress" aria-hidden="true"><span /></div>
    </div>
  );
}
