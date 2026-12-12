import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "با هم بریم",
    short_name: "با هم بریم",
    description: "جاهایی که می‌خوایم با هم بریم، دیگه یادمون نمی‌ره",
    lang: "fa",
    dir: "rtl",
    start_url: "/",
    share_target: {
      action: "/share/receive",
      method: "POST",
      enctype: "application/x-www-form-urlencoded",
      params: { title: "title", text: "text", url: "url" },
    },
    display: "standalone",
    background_color: "#fdfcfd",
    theme_color: "#fdfcfd",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
