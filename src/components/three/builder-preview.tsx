"use client";

import dynamic from "next/dynamic";
import { Box } from "lucide-react";
import { SceneGate } from "./scene-gate";
import type { PreviewPart, PreviewStatus } from "./builder-canvas";

const BuilderCanvas = dynamic(() => import("./builder-canvas").then((m) => m.BuilderCanvas), {
  ssr: false,
  loading: () => null,
});

function BuilderPoster() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#eef4ff] via-[#f8fafc] to-[#e2e8f0]">
      <div className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:18px_18px]" />
      <div className="relative text-center px-6">
        <span className="mx-auto grid place-items-center w-14 h-14 rounded-2xl bg-surface border border-line shadow-sm text-accent">
          <Box size={26} />
        </span>
        <p className="mt-3 text-sm font-semibold text-ink">Live 3D build preview</p>
        <p className="text-xs text-mute mt-1 max-w-xs">
          Selected parts are highlighted as you build your PC.
        </p>
      </div>
    </div>
  );
}

export function BuilderPreview({
  parts,
  status,
  className = "",
}: {
  parts: Record<string, PreviewPart>;
  status: PreviewStatus;
  className?: string;
}) {
  return (
    <SceneGate
      className={className}
      label="3D preview of your PC build"
      poster={<BuilderPoster />}
    >
      {({ paused, onReady }) => (
        <BuilderCanvas parts={parts} status={status} paused={paused} onReady={onReady} />
      )}
    </SceneGate>
  );
}
