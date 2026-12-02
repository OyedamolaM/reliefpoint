export const SITE_ORIGIN = "https://www.reliefpointpharmacy.com";
export function canonicalUrl(pathname: string) {
  const url = new URL(pathname, SITE_ORIGIN);
  return `${SITE_ORIGIN}${url.pathname === "/" ? "/" : url.pathname.replace(/\/+$/, "")}`;
}

function withinLimit(value: string, limit: number) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  const shortened = text.slice(0, limit - 1);
  const lastSpace = shortened.lastIndexOf(" ");
  return `${shortened.slice(0, lastSpace > limit * 0.65 ? lastSpace : shortened.length).trimEnd()}…`;
}

export function pageMeta(title: string, description: string, pathname: string, imagePath?: string) {
  const origin = SITE_ORIGIN;
  title = withinLimit(title, 60);
  description = withinLimit(description, 155);
  const image = new URL(imagePath ?? "/reliefpoint-social-v3.png", origin).href;
  return [
    { title },
    { name: "description", content: description },
    { name: "robots", content: "index,follow,max-image-preview:large" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "ReliefPoint Pharmacy" },
    { property: "og:locale", content: "en_NG" },
    { property: "og:url", content: canonicalUrl(pathname) },
    { property: "og:image", content: image },
    ...(!imagePath
      ? [
          { property: "og:image:type", content: "image/png" },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
        ]
      : []),
    {
      property: "og:image:alt",
      content: imagePath
        ? title
        : "ReliefPoint Pharmacy — everyday health, extraordinary care. Royal blue and electric lime pharmacy cross logo.",
    },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    {
      name: "twitter:image:alt",
      content: imagePath ? title : "ReliefPoint Pharmacy — everyday health, extraordinary care.",
    },
  ];
}
