export const INSTITUTIONAL_ORIGIN = "https://event-hub-dashboard.vercel.app";
export const SOCIAL_IMAGE_PATH = "/brand/eventhub-social-20261215.jpg";
export const ORGANIZATION_LOGO_PATH = "/brand/eventhub-organization.png";
export const INSTITUTIONAL_TITLE = "EventHub - Gestão de Casas de Festas e Eventos";
export const INSTITUTIONAL_DESCRIPTION = "Seu hub central para gestão de eventos";

const START = "<!-- eventhub-share:start -->";
const END = "<!-- eventhub-share:end -->";

export function isCustomShareHost(hostname) {
  const host = String(hostname || "").trim().toLowerCase().replace(/\.$/, "").replace(/:\d+$/, "");
  if (!host || host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return false;
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return false;
  return true;
}

export function classifySharePath(pathname, hostname = "") {
  let path = "/";
  try {
    path = decodeURIComponent(String(pathname || "/").split("?")[0]);
  } catch {
    return { kind: "institutional" };
  }
  path = path.replace(/\/+$/, "") || "/";
  const named = path.match(/^\/(?:espaco|venue)\/([^/]+)\/(apresentacao|links)$/);
  if (named) return { kind: "venue", venueKey: named[1] };
  if (path === "/links" && isCustomShareHost(hostname)) return { kind: "venue", hostShort: true };
  return { kind: "institutional" };
}

function escapeText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function absoluteImage(image, origin) {
  if (!image || !/^https:\/\//i.test(image)) return `${origin}${SOCIAL_IMAGE_PATH}`;
  return image;
}

export function institutionalPreview(pageUrl = `${INSTITUTIONAL_ORIGIN}/`) {
  const url = new URL(pageUrl, INSTITUTIONAL_ORIGIN);
  const canonical = `${INSTITUTIONAL_ORIGIN}${url.pathname === "/" ? "/" : url.pathname}`;
  return {
    title: INSTITUTIONAL_TITLE,
    description: INSTITUTIONAL_DESCRIPTION,
    canonical,
    image: `${INSTITUTIONAL_ORIGIN}${SOCIAL_IMAGE_PATH}`,
    imageAlt: "EventHub, seu hub central para gestão de eventos",
    schema: {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "EventHub",
      url: `${INSTITUTIONAL_ORIGIN}/`,
      logo: `${INSTITUTIONAL_ORIGIN}${ORGANIZATION_LOGO_PATH}`,
      description: INSTITUTIONAL_DESCRIPTION,
    },
  };
}

export function venuePreviewFromPublic(data, pageUrl) {
  const name = String(data?.name || "").trim();
  if (!name) return institutionalPreview(pageUrl);
  const slogan = String(data?.slogan || "").replace(/\s+/g, " ").trim();
  const description = slogan || `Página pública de ${name}`;
  const image = Array.isArray(data?.images)
    ? data.images.map((item) => item?.imageUrl).find((item) => /^https:\/\//i.test(String(item || "")))
    : "";
  const canonical = new URL(pageUrl, INSTITUTIONAL_ORIGIN);
  canonical.search = "";
  canonical.hash = "";
  return {
    title: `${name} · EventHub`,
    description: description.slice(0, 200),
    canonical: canonical.toString(),
    image: absoluteImage(image, INSTITUTIONAL_ORIGIN),
    imageAlt: `Foto pública de ${name}`,
    schema: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name,
      description: description.slice(0, 200),
      url: canonical.toString(),
      image: absoluteImage(image, INSTITUTIONAL_ORIGIN),
    },
  };
}

function imageType(image) {
  const clean = image.split("?")[0].toLowerCase();
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function block(preview) {
  const schema = JSON.stringify(preview.schema).replace(/</g, "\\u003c");
  const institutional = preview.image.endsWith(SOCIAL_IMAGE_PATH);
  const size = institutional
    ? `\n    <meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />`
    : "";
  return `${START}
    <title>${escapeText(preview.title)}</title>
    <meta name="description" content="${escapeText(preview.description)}" />
    <link rel="canonical" href="${escapeText(preview.canonical)}" />
    <link rel="icon" href="/favicon.ico" sizes="48x48" data-eventhub-icon="default" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" data-eventhub-icon="default" />
    <link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96" data-eventhub-icon="default" />
    <meta property="og:title" content="${escapeText(preview.title)}" />
    <meta property="og:description" content="${escapeText(preview.description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapeText(preview.canonical)}" />
    <meta property="og:site_name" content="EventHub" />
    <meta property="og:image" content="${escapeText(preview.image)}" />
    <meta property="og:image:secure_url" content="${escapeText(preview.image)}" />
    <meta property="og:image:type" content="${imageType(preview.image)}" />${size}
    <meta property="og:image:alt" content="${escapeText(preview.imageAlt)}" />
    <script type="application/ld+json" id="eventhub-share-schema">${schema}</script>
    ${END}`;
}

export function applySharePreview(html, preview) {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start < 0 || end < start) return html;
  return `${html.slice(0, start)}${block(preview)}${html.slice(end + END.length)}`;
}

export async function loadVenuePreview({ apiBase, venueKey, host, pageUrl, fetchImpl = fetch }) {
  const fallback = institutionalPreview(pageUrl);
  const base = String(apiBase || "").replace(/\/$/, "");
  if (!base) return fallback;
  try {
    let key = venueKey;
    if (!key && host) {
      const resolved = await fetchImpl(`${base}/venue/domain/resolve?host=${encodeURIComponent(host)}`);
      if (!resolved.ok) return fallback;
      const body = await resolved.json();
      key = body?.name || body?.venueId;
    }
    if (!key) return fallback;
    const response = await fetchImpl(`${base}/venue/presentation/${encodeURIComponent(key)}`);
    if (!response.ok) return fallback;
    const payload = await response.json();
    return venuePreviewFromPublic(payload?.data ?? payload, pageUrl);
  } catch {
    return fallback;
  }
}
