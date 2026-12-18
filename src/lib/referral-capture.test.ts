import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
    clearReferralAttempt,
    referralCodeFromSearch,
    referralOriginLocked,
    retainReferralVenue,
    submissionKeyFor,
    withReferralPayload,
} from "@/lib/referral-capture";

function memory(): Storage {
    const data = new Map<string, string>();
    return {
        get length() { return data.size; },
        clear() { data.clear(); },
        getItem(key: string) { return data.has(key) ? data.get(key) ?? null : null; },
        key(index: number) { return [...data.keys()][index] ?? null; },
        removeItem(key: string) { data.delete(key); },
        setItem(key: string, value: string) { data.set(key, value); },
    };
}

const draft = {
    venueId: "Y",
    type: "EVENT" as const,
    trafficSource: "INSTAGRAM",
    totalAmountInput: "150",
    completeClientName: "Ana",
};

describe("codigo no formulario", () => {
    it("C06 mantem um codigo na casa padrao, no host proprio e nas duas modalidades", () => {
        const storage = memory();
        let seq = 0;
        const source = { search: "?indicacao=casa-y&categoria=festa", storage, random: () => `k${++seq}` };
        const person = withReferralPayload("Y", { ...draft, type: "EVENT" as const }, source);
        const day = withReferralPayload("Y", { ...draft, type: "OVERNIGHT" as const }, source);
        const production = withReferralPayload("Y", { ...draft, type: "PRODUCTION" as const }, source);
        expect(person).toMatchObject({ referralCode: "casa-y", submissionKey: "k1", trafficSource: "SELLER", totalAmountInput: "150" });
        expect(day.referralCode).toBe("casa-y");
        expect(production.referralCode).toBe("casa-y");
        expect(day.trafficSource).toBe("SELLER");
        expect(referralOriginLocked("?indicacao=casa-y")).toBe(true);
        expect(referralOriginLocked("?indicacao=casa-a&indicacao=casa-b")).toBe(false);
        expect(referralOriginLocked("")).toBe(false);
        expect(readFileSync("src/App.tsx", "utf8")).toContain('path="/venue/:id/form"');
        for (const form of ["ClientPerDayProposalForm.tsx", "ClientPerPersonProposalForm.tsx"]) {
            const source = readFileSync(`src/components/proposal/forms/${form}`, "utf8");
            expect(source).toContain("withReferralPayload");
            expect(source).toContain("useLinkTreeReferral");
            expect(source).toContain("disabled={originLocked}");
            expect(source).toContain("LOCKED_REFERRAL_OPTION");
            expect(source).not.toContain("Vendedor");
        }
        const options = readFileSync("src/components/proposal/forms/constants.ts", "utf8");
        expect(options).toContain('{ label: "ChatGPT", value: "CHATGPT" }');
        expect(options).toContain('{ label: "Vendedor", value: "SELLER" }');
        expect(options.indexOf("PANEL_TRAFFIC_SOURCE_OPTIONS")).toBeGreaterThan(options.indexOf("ChatGPT"));
        expect(readFileSync("src/pages/ProposalDetails.tsx", "utf8")).toContain("trafficSourceLabel");
        expect(readFileSync("src/components/proposal/forms/PerPersonProposalForm.tsx", "utf8")).toContain("PANEL_TRAFFIC_SOURCE_OPTIONS");
        for (const form of ["PerDayProposalForm.tsx", "PerPersonProposalForm.tsx"]) {
            expect(readFileSync(`src/components/proposal/forms/${form}`, "utf8")).not.toContain("referralOriginLocked");
        }
    });

    it("C07 query ambigua nao atribui, o reload reusa a chave e outro espaco nao herda", () => {
        expect(referralCodeFromSearch("?indicacao=casa-a&indicacao=casa-b")).toBeUndefined();
        expect(referralCodeFromSearch("?indicacao=casa-y&indicacao=casa-y")).toBeUndefined();
        expect(referralCodeFromSearch("")).toBeUndefined();
        const firstTab = memory();
        const secondTab = memory();
        const again = withReferralPayload("Y", draft, { search: "?indicacao=casa-y", storage: firstTab, random: () => "chave-1" });
        const reload = withReferralPayload("Y", draft, { search: "?indicacao=casa-y", storage: firstTab, random: () => "chave-2" });
        expect(again.submissionKey).toBe("chave-1");
        expect(reload.submissionKey).toBe("chave-1");
        const edited = withReferralPayload("Y", { ...draft, totalAmountInput: "200" }, {
            search: "?indicacao=casa-y",
            storage: firstTab,
            random: () => "chave-3",
        });
        expect(edited.submissionKey).toBe("chave-3");
        const otherTab = withReferralPayload("Y", draft, { search: "", storage: secondTab, random: () => "chave-4" });
        expect(otherTab).not.toHaveProperty("referralCode");
        retainReferralVenue("Z", firstTab);
        expect(submissionKeyFor({
            venueId: "Y",
            code: "casa-y",
            fingerprint: "novo",
            storage: firstTab,
            random: () => "chave-5",
        })).toBe("chave-5");
        clearReferralAttempt("Z", firstTab);
        const common = withReferralPayload("Z", draft, { search: "", storage: firstTab, random: () => "chave-6" });
        expect(common).toEqual(draft);
    });

    it("envia o código do Linktree com uma chave própria e descarta parâmetros conflitantes", () => {
        const storage = memory();
        const code = "Abcdefghijklmnopqrstu1";
        const search = `?indicacaoLinktree=${code}`;
        const build = (query: string, key: string) =>
            withReferralPayload("Y", draft, { search: query, storage, random: () => key });
        expect(build(search, "link-tree")).toEqual({
            ...draft, trafficSource: "SELLER", linkTreeReferralCode: code, submissionKey: "link-tree",
        });
        expect(build(search, "retry").submissionKey).toBe("link-tree");
        expect(build(`?indicacao=${code}`, "direto").submissionKey).toBe("direto");
        expect(build(`${search}&indicacao=${code}`, "ambiguo")).toEqual(draft);
        expect(build(`${search}&indicacaoLinktree=${code}`, "duplicado")).toEqual(draft);
    });
});
