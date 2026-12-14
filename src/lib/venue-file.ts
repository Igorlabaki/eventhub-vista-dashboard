import { useEffect, useState } from "react";
import { api } from "@/lib/axios";

function isProtectedFile(url: string) {
  return /^\/(?:document|payment)\/file\/[^/?#]+$/.test(url);
}

async function getFileUrl(url: string, signal?: AbortSignal) {
  if (!isProtectedFile(url)) return url;
  const response = await api.get<Blob>(url, { responseType: "blob", signal });
  return URL.createObjectURL(response.data);
}

export function useVenueFilePreview(source: string | null) {
  const [loaded, setLoaded] = useState<{ source: string; url: string } | null>(null);
  useEffect(() => {
    if (!source || !isProtectedFile(source)) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void getFileUrl(source, controller.signal).then((url) => {
      if (controller.signal.aborted) URL.revokeObjectURL(url);
      else {
        objectUrl = url;
        setLoaded({ source, url });
      }
    }).catch(() => undefined);
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source]);
  if (source && isProtectedFile(source)) return loaded?.source === source ? loaded.url : null;
  return source;
}

export async function viewVenueFile(path: string) {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Permita a abertura de uma nova aba para visualizar o arquivo.");
  tab.opener = null;
  try {
    const url = await getFileUrl(path);
    tab.location.replace(url);
    if (isProtectedFile(path)) window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab.close();
    throw error;
  }
}
