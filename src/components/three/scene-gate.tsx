"use client";

import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Box as BoxIcon, Loader2, Play } from "lucide-react";

export type SceneRenderArgs = {
  paused: boolean;
  onReady: () => void;
};

type Capabilities = {
  webgl: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  lowPower: boolean;
  wide: boolean;
};

class SceneBoundary extends Component<
  { fallback: ReactNode; onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("3D scene could not be displayed; using static fallback.", error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function detectCapabilities(minAutoWidth: number): Capabilities {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  let webgl = false;
  try {
    const canvas = document.createElement("canvas");
    webgl = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webgl = false;
  }
  const connection = nav.connection;
  return {
    webgl,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType ?? ""),
    lowPower: (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4,
    wide: window.innerWidth >= minAutoWidth,
  };
}

/**
 * Loads a WebGL scene only when it is safe and useful to do so:
 * - desktop + capable device: lazy-loads when the scene approaches the viewport
 * - mobile / data-saver / low-power: keeps the static poster and offers an explicit "View in 3D" button
 * - reduced motion or no WebGL: poster only
 * - off-screen scenes pause their render loop
 */
export function SceneGate({
  children,
  poster,
  label,
  className = "",
  autoLoad = true,
  minAutoWidth = 1024,
  allowOptIn = true,
  optInPosition = "right",
  idleDelay = 350,
}: {
  children: (args: SceneRenderArgs) => ReactNode;
  poster: ReactNode;
  label: string;
  className?: string;
  autoLoad?: boolean;
  minAutoWidth?: number;
  allowOptIn?: boolean;
  optInPosition?: "left" | "right";
  idleDelay?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const [active, setActive] = useState(false);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setCaps(detectCapabilities(minAutoWidth)));
    return () => cancelAnimationFrame(raf);
  }, [minAutoWidth]);

  const autoPossible = Boolean(
    caps && autoLoad && caps.webgl && !caps.reducedMotion && !caps.saveData && !caps.lowPower && caps.wide,
  );

  useEffect(() => {
    if (!caps || active || !autoPossible) return;
    const el = hostRef.current;
    if (!el) return;

    let cancelled = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;
    let io: IntersectionObserver | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const start = () => {
      if (!cancelled) setActive(true);
    };
    const schedule = () => {
      if (typeof win.requestIdleCallback === "function") {
        idleId = win.requestIdleCallback(start, { timeout: 1600 });
      } else {
        timeoutId = window.setTimeout(start, idleDelay);
      }
    };

    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            io?.disconnect();
            io = null;
            schedule();
          }
        },
        { rootMargin: "240px 0px" },
      );
      io.observe(el);
    } else {
      schedule();
    }

    return () => {
      cancelled = true;
      io?.disconnect();
      if (idleId !== null && typeof win.cancelIdleCallback === "function") win.cancelIdleCallback(idleId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [caps, active, autoPossible, idleDelay]);

  useEffect(() => {
    if (!active) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setVisible(entry.isIntersecting);
      },
      { threshold: 0.02 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [active]);

  const handleReady = useCallback(() => setReady(true), []);
  const handleFailed = useCallback(() => {
    setFailed(true);
    setReady(true);
  }, []);

  const canOptIn = Boolean(caps && caps.webgl && !caps.reducedMotion && !active && !failed && allowOptIn && !autoPossible);
  const showScene = Boolean(active && caps && !failed);
  const hasPosition = /\b(absolute|fixed|relative|sticky)\b/.test(className);

  return (
    <div ref={hostRef} className={`${hasPosition ? "" : "relative"} isolate ${className}`} aria-label={label}>
      {showScene ? (
        <SceneBoundary fallback={poster} onError={handleFailed}>
          {children({ paused: !visible, onReady: handleReady })}
        </SceneBoundary>
      ) : (
        poster
      )}

      {showScene && !ready && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3.5 py-1.5 text-xs font-medium text-mute shadow-sm backdrop-blur">
            <Loader2 size={14} className="animate-spin text-accent" />
            Preparing 3D view…
          </span>
        </div>
      )}

      {canOptIn && (
        <button
          type="button"
          onClick={() => setActive(true)}
          className={`absolute bottom-3 ${optInPosition === "left" ? "left-3" : "right-3"} z-20 inline-flex items-center gap-2 rounded-full border border-line bg-surface/95 px-3.5 py-2 text-xs font-semibold text-ink shadow-md backdrop-blur transition hover:border-accent/50 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
          aria-label={`${label} — load interactive 3D`}
        >
          <span className="grid place-items-center w-5 h-5 rounded-full bg-accent text-white">
            <Play size={11} fill="currentColor" />
          </span>
          View in 3D
        </button>
      )}

      {showScene && ready && (
        <span className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/85 px-2.5 py-1 text-[11px] font-medium text-mute backdrop-blur">
          <BoxIcon size={12} className="text-accent" />
          Interactive 3D
        </span>
      )}
    </div>
  );
}
