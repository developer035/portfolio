import Image from "next/image";
import type { MediaAsset } from "@/lib/types";

interface AvatarProps {
  asset: MediaAsset;
  ownerName: string;
}

export function Avatar({ asset, ownerName }: AvatarProps) {
  return (
    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-[var(--bg)] bg-[var(--bg)] sm:h-28 sm:w-28">
      {asset.src ? (
        <Image
          src={asset.src}
          alt={
            asset.isPlaceholder
              ? `${ownerName} pixel-art placeholder avatar`
              : `${ownerName} avatar`
          }
          width={128}
          height={128}
          unoptimized
          loading="eager"
          className="pixelated h-full w-full rounded-full object-cover"
        />
      ) : null}
    </div>
  );
}
