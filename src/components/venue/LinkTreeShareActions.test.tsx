import { Children, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { showSuccessToast } from "@/components/ui/success-toast";
import { toast } from "@/hooks/use-toast";
import { LinkTreeQr, VenueLinkShareActions } from "./LinkTreeShareActions";

vi.mock("@/components/ui/success-toast", () => ({ showSuccessToast: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

const destinations = [
    { label: "Instagram", url: "https://instagram.com/ar756_" },
    { label: "Facebook", url: "https://facebook.com/ar756" },
];

describe("compartilhamento de um link do espaço", () => {
    it.each(destinations)("usa o destino de $label para copiar e gerar o QR code", async ({ label, url }) => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        const actions = VenueLinkShareActions({ label, url });
        const [copyButton, dialog] = Children.toArray(actions.props.children) as ReactElement[];
        const [, content] = Children.toArray(dialog.props.children) as ReactElement[];
        const qr = Children.toArray(content.props.children).find((child) => (child as ReactElement).type === LinkTreeQr) as ReactElement;
        const stopPropagation = vi.fn();

        actions.props.onClick({ stopPropagation });
        await copyButton.props.onClick();

        expect(stopPropagation).toHaveBeenCalledOnce();
        expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
        expect(showSuccessToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Link copiado" }));
        expect(qr.props.url).toBe(url);
        expect(renderToStaticMarkup(qr)).toContain(`data-link="${url}"`);

        const markup = renderToStaticMarkup(actions);
        expect(markup.match(/<button\b/g)).toHaveLength(2);
        expect(markup.match(/type="button"/g)).toHaveLength(2);
        expect(markup).toContain('aria-haspopup="dialog"');
    });

    it("mostra erro quando a área de transferência rejeita a cópia", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("Permissão negada")) } });
        const actions = VenueLinkShareActions(destinations[0]);
        const [copyButton] = Children.toArray(actions.props.children) as ReactElement[];

        await copyButton.props.onClick();

        expect(showSuccessToast).not.toHaveBeenCalled();
        expect(toast).toHaveBeenCalledWith(expect.objectContaining({
            description: "Permissão negada",
            variant: "destructive",
        }));
    });
});
