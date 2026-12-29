"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { imageUrls } from "@/data/images/imageUrls";
import { SafeImage } from "@/components/client";
import { SceneGate } from "./scene-gate";

const HeroCanvas = dynamic(() => import("./hero-canvas").then((m) => m.HeroCanvas), {
  ssr: false,
  loading: () => null,
});

function HeroPoster({ priority = false }: { priority?: boolean }) {
  const alt = "Stravix Gear custom gaming PC with a tempered-glass chassis and illuminated cooling fans";
  const fallbackSrc = imageUrls.fallbacks.hero;
  return (
    <SafeImage
      src={imageUrls.banners.hero.trim() || fallbackSrc}
      alt={alt}
      priority={priority}
      sizes="(max-width: 1023px) 100vw, 50vw"
      // The hero photo is square on a white studio backdrop; contain + white keeps the
      // whole PC visible in the 4:3 frame (object-cover cropped the top and base).
      className="object-contain bg-white"
      fallback={<Image src={fallbackSrc} alt={alt} fill sizes="(max-width: 1023px) 100vw, 50vw" className="object-contain bg-white" />}
    />
  );
}

export function Hero3DShowcase({
  className = "",
  priority = true,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={`${className} pointer-events-none`}>
      <SceneGate
        className="pointer-events-auto absolute inset-0"
        label="3D showcase of a Stravix Gear gaming PC"
        optInPosition="left"
        poster={<HeroPoster priority={priority} />}
      >
        {({ paused, onReady }) => <HeroCanvas paused={paused} onReady={onReady} />}
      </SceneGate>
    </div>
  );
}
