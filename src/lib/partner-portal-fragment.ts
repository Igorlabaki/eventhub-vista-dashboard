type FragmentLocation = { pathname: string; search: string; hash: string };
type FragmentHistory = { replaceState: (data: null, unused: string, url?: string | null) => void };

let pending: string | null = null;
let captured = false;

export function isPrivatePortalPath(pathname: string): boolean {
    return /\/painel-(?:parceiro|vendedor)\/?$/.test(pathname);
}

export function takePortalFragment(location: FragmentLocation, history: FragmentHistory): string | null {
    if (!isPrivatePortalPath(location.pathname)) return null;
    const secret = new URLSearchParams(location.hash.replace(/^#/, "")).get("k");
    if (location.hash) history.replaceState(null, "", `${location.pathname}${location.search}`);
    return secret;
}

export function capturePortalSecretBeforeAnalytics(
    location: FragmentLocation = window.location,
    history: FragmentHistory = window.history,
): void {
    if (captured) return;
    captured = true;
    pending = takePortalFragment(location, history);
}

export function consumePortalSecret(): string | null {
    const secret = pending;
    pending = null;
    return secret;
}

export function resetPortalFragmentForTests(): void {
    pending = null;
    captured = false;
}

if (typeof window !== "undefined" && isPrivatePortalPath(window.location.pathname)) {
    capturePortalSecretBeforeAnalytics();
}
