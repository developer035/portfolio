import Image from "next/image";
import type { MediaAsset } from "@/lib/types";

interface BannerProps {
  asset: MediaAsset;
  ownerName: string;
}

export function Banner({ asset, ownerName }: BannerProps) {
  return (
    <div className="relative aspect-[3/1] w-full overflow-hidden rounded-none bg-[var(--bg-subtle)]">
      {asset.src ? (
        <Image
          src={asset.src}
          alt={
            asset.isPlaceholder
              ? `${ownerName} pixel-art placeholder banner`
              : `${ownerName} banner`
          }
          width={1152}
          height={384}
          unoptimized
          preload
          loading="eager"
          className="pixelated h-full w-full rounded-none object-cover"
        />
      ) : null}
    </div>
  );
}
