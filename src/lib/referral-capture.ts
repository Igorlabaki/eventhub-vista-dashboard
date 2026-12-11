const ATTEMPT_PREFIX = "eh-referral-attempt:";

export interface ReferralAttempt {
    code: string;
    key: string;
    fingerprint: string;
}

export function referralCodeFromSearch(search: string): string | undefined {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const codes = params.getAll("indicacao");
    return codes.length === 1 ? canonicalReferralCode(codes[0]) : undefined;
}

export function attachReferralCode(url: string, code?: string | null): string {
    const parsed = new URL(url);
    parsed.searchParams.delete("indicacao");
    const clean = canonicalReferralCode(code);
    if (clean) parsed.searchParams.set("indicacao", clean);
    return parsed.toString();
}

export function referralFingerprint(value: unknown): string {
    const text = JSON.stringify(value);
    let hash = 5381;
    for (let index = 0; index < text.length; index += 1) {
        hash = ((hash << 5) + hash) ^ text.charCodeAt(index);
    }
    return (hash >>> 0).toString(16);
}

export function submissionKeyFor(input: {
    venueId: string;
    code: string;
    fingerprint: string;
    storage: Storage;
    random?: () => string;
}): string {
    const id = ATTEMPT_PREFIX + input.venueId;
    const current = readAttempt(input.storage, id);
    if (current && current.code === input.code && current.fingerprint === input.fingerprint) return current.key;
    const key = input.random ? input.random() : crypto.randomUUID();
    const next: ReferralAttempt = { code: input.code, key, fingerprint: input.fingerprint };
    input.storage.setItem(id, JSON.stringify(next));
    return key;
}

export function clearReferralAttempt(venueId: string, storage: Storage = browserSession()): void {
    storage.removeItem(ATTEMPT_PREFIX + venueId);
}

export function retainReferralVenue(venueId: string, storage: Storage = browserSession()): void {
    const stale: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key && key.startsWith(ATTEMPT_PREFIX) && key !== ATTEMPT_PREFIX + venueId) stale.push(key);
    }
    stale.forEach((key) => storage.removeItem(key));
}

export function referralOriginLocked(search: string): boolean {
    return referralCodeFromSearch(search) !== undefined;
}

export function withReferralPayload<T extends { trafficSource: string }>(
    venueId: string,
    data: T,
    source: { search: string; storage: Storage; random?: () => string } = browserReferralSource(),
): T & { referralCode?: string; submissionKey?: string } {
    const referralCode = referralCodeFromSearch(source.search);
    if (!referralCode) return data;
    const referred = { ...data, trafficSource: "SELLER" };
    const fingerprint = referralFingerprint({ ...referred, referralCode });
    const submissionKey = submissionKeyFor({
        venueId,
        code: referralCode,
        fingerprint,
        storage: source.storage,
        random: source.random,
    });
    return { ...referred, referralCode, submissionKey };
}

function canonicalReferralCode(value: string | null | undefined): string | undefined {
    if (!value) return undefined;
    const code = value.normalize("NFC").trim();
    if (!code || code.length > 64 || /\s/.test(code)) return undefined;
    return code;
}

function readAttempt(storage: Storage, id: string): ReferralAttempt | null {
    const raw = storage.getItem(id);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as Partial<ReferralAttempt>;
        if (!parsed.code || !parsed.key || !parsed.fingerprint) return null;
        return { code: parsed.code, key: parsed.key, fingerprint: parsed.fingerprint };
    } catch {
        return null;
    }
}

function browserSession(): Storage {
    try {
        const probe = `${ATTEMPT_PREFIX}probe`;
        window.sessionStorage.setItem(probe, "1");
        window.sessionStorage.removeItem(probe);
        return window.sessionStorage;
    } catch {
        return memoryStorage();
    }
}

const memory = new Map<string, string>();

function memoryStorage(): Storage {
    return {
        get length() { return memory.size; },
        clear() { memory.clear(); },
        getItem(key: string) { return memory.has(key) ? memory.get(key) ?? null : null; },
        key(index: number) { return [...memory.keys()][index] ?? null; },
        removeItem(key: string) { memory.delete(key); },
        setItem(key: string, value: string) { memory.set(key, value); },
    };
}

function browserReferralSource() {
    return { search: window.location.search, storage: browserSession() };
}
