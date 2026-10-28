import Image from "next/image";

/** The app icon (two tea glasses on a tray), shown big on the welcome and sign-in pages. */
export function BrandMark({ size = 84 }: { size?: number }) {
  return <Image src="/icons/icon-192.png" alt="" width={size} height={size} priority unoptimized className="shadow-card rounded-[28%]" />;
}
