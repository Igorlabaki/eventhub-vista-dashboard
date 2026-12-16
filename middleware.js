import { classifySharePath, loadVenuePreview, applySharePreview } from "./share-preview.mjs";

export const config = {
  matcher: ["/espaco/:path*", "/venue/:path*", "/links"],
};

export default async function middleware(request) {
  const url = new URL(request.url);
  const classified = classifySharePath(url.pathname, url.hostname);
  if (classified.kind !== "venue") return;
  const indexResponse = await fetch(new URL("/index.html", url.origin));
  if (!indexResponse.ok) return;
  const html = await indexResponse.text();
  const preview = await loadVenuePreview({
    apiBase: process.env.VITE_API_URL || "",
    venueKey: classified.venueKey,
    host: classified.hostShort ? url.hostname : "",
    pageUrl: `${url.origin}${url.pathname}`,
  });
  return new Response(applySharePreview(html, preview), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}
