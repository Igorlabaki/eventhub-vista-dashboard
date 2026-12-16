export const EVENTHUB_TAB_ICON = "/favicon.ico";

export const EVENTHUB_TAB_ICONS = [
  { href: "/favicon.ico", sizes: "48x48" },
  { href: "/favicon.svg", type: "image/svg+xml" },
  { href: "/favicon-96.png", type: "image/png", sizes: "96x96" },
] as const;

export function venueTabIconHref(faviconUrl?: string | null): string {
  const url = faviconUrl?.trim();
  return url ? url : EVENTHUB_TAB_ICON;
}

export function applyVenueTabIcon(faviconUrl?: string | null, doc: Document = document): () => void {
  const defaults = [...doc.head.querySelectorAll<HTMLLinkElement>('link[data-eventhub-icon="default"]')];
  const url = faviconUrl?.trim() || "";
  const existing = doc.head.querySelector<HTMLLinkElement>('link[data-eventhub-icon="venue"]');
  if (!url) {
    existing?.remove();
    for (const link of defaults) restoreDefaultIcon(link);
    return () => {};
  }
  for (const link of defaults) {
    const href = link.getAttribute("href");
    if (href) {
      link.setAttribute("data-href", href);
      link.removeAttribute("href");
    }
  }
  const venue = existing ?? doc.createElement("link");
  venue.rel = "icon";
  venue.href = url;
  venue.setAttribute("data-eventhub-icon", "venue");
  if (!existing) doc.head.appendChild(venue);
  return () => {
    venue.remove();
    for (const link of defaults) restoreDefaultIcon(link);
  };
}

function restoreDefaultIcon(link: HTMLLinkElement) {
  const hidden = link.getAttribute("data-href");
  if (hidden) link.setAttribute("href", hidden);
  link.removeAttribute("data-href");
}
