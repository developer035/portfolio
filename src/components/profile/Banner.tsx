import Image from "next/image";
import type { MediaAsset } from "@/lib/types";

interface BannerProps {
  asset: MediaAsset;
  ownerName: string;
}

export function Banner({ asset, ownerName }: BannerProps) {
  const alt = asset.isPlaceholder
    ? `${ownerName} pixel-art placeholder banner`
    : `${ownerName} animated pixel-art banner`;

  return (
    <div className="relative h-[130px] w-full overflow-hidden rounded-none bg-[var(--bg-subtle)] sm:h-[150px]">
      {asset.src ? (
        <picture className="block h-full w-full">
          {asset.staticSrc ? (
            <source media="(prefers-reduced-motion: reduce)" srcSet={asset.staticSrc} />
          ) : null}
          <Image
            src={asset.src}
            alt={alt}
            width={551}
            height={132}
            unoptimized
            preload
            loading="eager"
            className="pixelated h-full w-full rounded-none object-cover object-top"
          />
        </picture>
      ) : null}
    </div>
  );
}
