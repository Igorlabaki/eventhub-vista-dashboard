import { ErrorFeedback } from "@/components/ui/error-feedback";
import { notifySuccess } from "@/lib/user-feedback";
import { useEffect, useId, useState } from "react";
import { useBlocker } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ProposalOptionEditorSkeleton } from "./ProposalOptionEditorSkeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { handleBackendError } from "@/lib/error-handler";
import { proposalOptionsService, type OptionEditorState, type ProposalOptionDraft } from "@/services/proposal-options.service";
import { DashboardServiceChoices, type DashboardServiceChoice } from "./DashboardServiceChoices";
import { ProposalServiceMenu } from "./ProposalServiceMenu";
import { ServiceAddOnsEditor } from "@/components/service/ServiceAddOnsEditor";
import { GuestExemptionField, HalfGuestField, guestSplitError } from "./GuestExemptionField";
import { ExtraHourCourtesyField, extraHourCourtesyError } from "./ExtraHourCourtesyField";
import { NegotiatedPriceField, negotiatedPriceCents } from "./NegotiatedPriceField";
import { optionMoney } from "@/lib/published-proposal-option";
import { useProposalQuote } from "@/hooks/proposal/queries/quote";
import { applyDiscount } from "@/lib/proposal-discount";
import { explicitStayHours, sameDayEventHours } from "@/lib/event-duration";
import { requiredServiceIds } from "@/lib/required-service-ids";
import type { ProposalType } from "@/types/proposal";

export function ProposalOptionEditor({ proposalId, venueId, pricingModel, rentalCategoryId, standardHours, type, services, onBack }: {
  proposalId: string;
  venueId: string;
  pricingModel?: string;
  rentalCategoryId?: string;
  standardHours: number;
  type: ProposalType;
  services: DashboardServiceChoice[];
  onBack: () => void;
}) {
  const [state, setState] = useState<OptionEditorState | null>(null);
  const [draft, setDraft] = useState<ProposalOptionDraft[]>([]);
  const [activeId, setActiveId] = useState("");
  const [busy, setBusy] = useState(false);
  const [artworkUploads, setArtworkUploads] = useState<Record<string, boolean>>({});
  const uploadingArtwork = Object.values(artworkUploads).some(Boolean);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [manualPriceText, setManualPriceText] = useState<string>();
  const [reopen, setReopen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [priceText, setPriceText] = useState<Record<string, string>>({});
  const fieldId = useId();

  useEffect(() => {
    let live = true;
    proposalOptionsService.editor(proposalId).then((initial) => {
      if (!live) return;
      setState(initial);
      setDraft(initial.options);
      setActiveId(initial.options[0]?.id ?? "");
    }).catch((error) => {
      if (live) setError(handleBackendError(error, "Não foi possível abrir as opções do orçamento.").message);
    });
    return () => { live = false; };
  }, [proposalId, retry]);

  const option = draft.find((entry) => entry.id === activeId);
  const isStay = option?.startDay !== undefined;
  const duration = option
    ? (isStay
      ? explicitStayHours(option.startDay ?? "", option.endDay ?? "", option.startHour, option.endHour)
      : sameDayEventHours(option.date ?? "", option.startHour, option.endHour))
    : null;
  const perPerson = pricingModel === "PER_PERSON" || pricingModel === "PER_PERSON_HOUR";
  const extraHours = perPerson && !isStay && standardHours > 0 ? Math.max(0, (duration ?? 0) - standardHours) : 0;
  const dirty = state != null && JSON.stringify(draft) !== JSON.stringify(state.options);
  const blocker = useBlocker(dirty || busy || uploadingArtwork);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const discountValid = option && (option.discountPercent ?? 0) >= 0 && (option.discountPercent ?? 0) <= 100;
  const quoteInput = option && duration !== null && option.guestNumber > 0 && discountValid && Number.isInteger(option.guestNumber)
    ? {
      guestNumber: option.guestNumber,
      serviceIds: option.serviceIds,
      serviceHours: option.serviceHours,
      serviceCourtesy: option.serviceCourtesy,
      serviceAttendance: option.serviceAttendance,
      serviceAddOns: option.serviceAddOns,
      negotiatedServicePrices: option.negotiatedServicePrices,
      extraHourPriceCents: option.extraHourPriceCents,
      exemptGuestCount: option.exemptGuestCount,
      halfGuestCount: option.halfGuestCount,
      startHour: option.startHour,
      endHour: option.endHour,
      venueId,
      rentalCategoryId,
      type,
      extraHourCourtesyQuantity: option.extraHourCourtesyQuantity ?? 0,
      ...(isStay ? { startDay: option.startDay ?? "", endDay: option.endDay ?? "" } : { date: option.date ?? "" }),
    }
    : null;
  const { quote, isUpdating, error: quoteError } = useProposalQuote(quoteInput);
  const extraPrice = option?.invalidPrices?.includes("extra") ? priceText[`${activeId}:extra`] ?? ""
    : option?.extraHourPriceCents == null ? undefined
      : priceText[`${activeId}:extra`] ?? (option.extraHourPriceCents / 100).toFixed(2).replace(".", ",");

  function update(change: Partial<ProposalOptionDraft>) {
    setDraft((current) => current.map((entry) => {
      if (entry.id !== activeId) return entry;
      const compositionChanged = Object.keys(change).some((key) => key !== "name" && key !== "discountPercent"
        && key !== "manualSubtotalCents" && key !== "manualReviewRequired");
      return {
        ...entry,
        ...(compositionChanged && entry.manualSubtotalCents !== undefined ? { manualReviewRequired: true } : {}),
        ...change,
      };
    }));
  }

  function copyOption() {
    if (!option) return;
    const copied = { ...structuredClone(option), id: crypto.randomUUID(), name: `${option.name.trim() || "Opção"} (cópia)`.slice(0, 80) };
    setDraft((current) => [...current, copied]);
    setActiveId(copied.id);
    setManualPriceText(undefined);
  }

  async function save(exit = false) {
    if (!state || busy || uploadingArtwork) return;
    setError("");
    setConflict(false);
    setBusy(true);
    try {
      const publish = !exit && (!state.selectedOptionId || reopen);
      const reviewed = await proposalOptionsService.save(proposalId, {
        revision: state.revision, options: draft, publish: false, reopen: false, review: publish,
      });
      setState(reviewed);
      setDraft(reviewed.options);
      if (publish) {
        if (!reviewed.reviewKey) {
          const issue = reviewed.issues?.[0];
          const name = reviewed.options.find((entry) => entry.id === issue?.optionId)?.name;
          setError(issue ? (name || "Opção") + ": " + issue.message : "Confira os dados antes de disponibilizar as opções ao cliente.");
          notifySuccess({ description: "Rascunho salvo." });
          return;
        }
        const published = await proposalOptionsService.save(proposalId, {
          revision: reviewed.revision, options: reviewed.options, publish: true, reopen,
          review: false, reviewKey: reviewed.reviewKey,
        });
        setState(published);
        setDraft(published.options);
        setReopen(false);
      }
      notifySuccess({ description: publish ? "Opções disponíveis no link do cliente." : "Rascunho salvo." });
      if (exit) {
        if (blocker.state === "blocked") blocker.proceed();
        else onBack();
      }
    } catch (error) {
      setError(handleBackendError(error, "Não foi possível salvar as opções. Revise os campos e tente novamente.").message);
      setConflict((error as { response?: { status?: number } })?.response?.status === 409);
    } finally {
      setBusy(false);
    }
  }

  if (!state && !error) return <ProposalOptionEditorSkeleton />;

  if (!state || !option) return (
    <div className="space-y-3 rounded-lg border p-4">
      {error ? <ErrorFeedback fallback={error} /> : <p>Nenhuma opção encontrada.</p>}
      <Button type="button" variant="outline" onClick={onBack}>Voltar ao orçamento</Button>
      <Button type="button" onClick={() => { setState(null); setError(""); setRetry((attempt) => attempt + 1); }}>Tentar novamente</Button>
    </div>
  );

  const periodStart = isStay ? option.startDay : option.date;
  const guestError = guestSplitError(String(option.exemptGuestCount ?? 0), String(option.halfGuestCount ?? 0), option.guestNumber);
  const extraError = extraHourCourtesyError(String(option.extraHourCourtesyQuantity ?? 0), extraHours);
  const activeIndex = draft.findIndex((entry) => entry.id === activeId);
  const selected = state.options.find((entry) => entry.id === state.selectedOptionId);
  const currencyPerHour = quote?.automaticExtraHourPrice == null ? undefined : `${optionMoney(quote.automaticExtraHourPrice)}/h`;
  const invalidPrices = option.invalidPrices ?? [];

  function moveOption(offset: -1 | 1) {
    const targetIndex = activeIndex + offset;
    if (targetIndex < 0 || targetIndex >= draft.length) return;
    const ordered = [...draft];
    [ordered[activeIndex], ordered[targetIndex]] = [ordered[targetIndex], ordered[activeIndex]];
    setDraft(ordered);
  }

  return (
    <div className="space-y-5 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Opções do orçamento</h2>
          {state.selectedOptionId && <p className="text-sm font-medium">Escolhida pelo cliente: {selected?.name ?? "opção da versão publicada"}</p>}
        </div>
        <Button type="button" variant="outline" disabled={busy} onClick={() => dirty ? setLeaving(true) : onBack()}>Voltar ao orçamento</Button>
      </div>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" role="group" aria-label="Opções do orçamento">
          {draft.map((entry, index) => {
            const unchanged = JSON.stringify(state.options.find((saved) => saved.id === entry.id)) === JSON.stringify(entry);
            const reviewedTotal = unchanged ? state.preview?.find((preview) => preview.id === entry.id)?.totalAmount : undefined;
            const liveSubtotal = entry.manualSubtotalCents !== undefined && !entry.manualReviewRequired
              ? entry.manualSubtotalCents / 100
              : entry.id === activeId && !isUpdating && !quoteError ? quote?.totalAmount : undefined;
            const total = reviewedTotal ?? (liveSubtotal === undefined ? undefined
              : applyDiscount(liveSubtotal, entry.discountPercent ?? 0).totalAmount);
            const issue = unchanged ? state.issues?.find((item) => item.optionId === entry.id) : undefined;
            return <button type="button" key={entry.id} aria-pressed={activeId === entry.id}
              className="rounded-md border p-3 text-left focus-visible:outline focus-visible:outline-2 aria-pressed:border-primary aria-pressed:bg-muted"
              onClick={() => { setActiveId(entry.id); setManualPriceText(undefined); }}>
              <span className="block break-words font-medium">{entry.name.trim() || `Opção ${index + 1}`}</span>
              <span className="block text-sm">{entry.date || entry.startDay || "Sem data"}{entry.endDay ? ` a ${entry.endDay}` : ""} · {entry.guestNumber} convidados</span>
              <span className="block text-sm text-muted-foreground">{issue?.message ?? (total === undefined ? "Cotação pendente" : optionMoney(total))}</span>
            </button>;
          })}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Button type="button" onClick={copyOption}>Duplicar opção</Button>
          {draft.length > 1 && (
            <Button type="button" variant="outline" onClick={() => {
              const rest = draft.filter((entry) => entry.id !== activeId);
              setDraft(rest); setActiveId(rest[0].id); setManualPriceText(undefined);
            }}>Remover opção</Button>
          )}
        </div>
        {draft.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={activeIndex <= 0}
              onClick={() => moveOption(-1)}>Mover para cima</Button>
            <Button type="button" variant="ghost" size="sm" disabled={activeIndex >= draft.length - 1}
              onClick={() => moveOption(1)}>Mover para baixo</Button>
          </div>
        )}
        <div id={`${fieldId}-fields`} tabIndex={-1} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
          <div className="min-w-0 space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${fieldId}-name`}>Nome da opção</Label>
              <Input id={`${fieldId}-name`} value={option.name} maxLength={80} onChange={(event) => update({ name: event.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`${fieldId}-start`}>{isStay ? "Data de check-in" : "Data do evento"}</Label>
                <Input id={`${fieldId}-start`} type="date" value={periodStart ?? ""}
                  onChange={(event) => update(isStay ? { startDay: event.target.value } : { date: event.target.value })} />
              </div>
              {isStay && <div className="space-y-2">
                <Label htmlFor={`${fieldId}-end`}>Data de checkout</Label>
                <Input id={`${fieldId}-end`} type="date" value={option.endDay ?? ""} onChange={(event) => update({ endDay: event.target.value })} />
              </div>}
              <div className="space-y-2">
                <Label htmlFor={`${fieldId}-start-hour`}>Horário de início</Label>
                <Input id={`${fieldId}-start-hour`} type="time" value={option.startHour} onChange={(event) => update({ startHour: event.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${fieldId}-end-hour`}>Horário de fim</Label>
                <Input id={`${fieldId}-end-hour`} type="time" value={option.endHour} onChange={(event) => update({ endHour: event.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${fieldId}-guests`}>Convidados</Label>
                <Input id={`${fieldId}-guests`} type="number" min={1} step={1} value={option.guestNumber} onChange={(event) => {
                  const guestNumber = Number(event.target.value);
                  update({ guestNumber, serviceIds: [...new Set([...option.serviceIds, ...requiredServiceIds(services, guestNumber)])] });
                }} />
              </div>
              {perPerson && <GuestExemptionField value={String(option.exemptGuestCount ?? 0)} guests={option.guestNumber} half={option.halfGuestCount ?? 0}
                onChange={(value) => update({ exemptGuestCount: Number(value) })} />}
              {perPerson && <HalfGuestField value={String(option.halfGuestCount ?? 0)} exempt={String(option.exemptGuestCount ?? 0)} guests={option.guestNumber}
                onChange={(value) => update({ halfGuestCount: Number(value) })} />}
            </div>
            <div>
              <h3 className="font-medium">Serviços</h3>
              <DashboardServiceChoices
                key={activeId} services={services} guestNumber={option.guestNumber} selectedIds={option.serviceIds}
                hoursInput={Object.fromEntries(option.serviceHours.map((line) => [line.serviceId, String(line.hours)]))}
                courtesyInput={Object.fromEntries((option.serviceCourtesy ?? []).map((line) => [line.serviceId, String(line.quantity)]))}
                priceInputs={Object.fromEntries([
                  ...(option.negotiatedServicePrices ?? []).map((line) =>
                    [line.serviceId, priceText[`${activeId}:${line.serviceId}`] ?? (line.unitPriceCents / 100).toFixed(2).replace(".", ",")]),
                  ...invalidPrices.filter((key) => key !== "extra").map((key) => [key, priceText[`${activeId}:${key}`] ?? ""]),
                ])}
                hourErrors={{}}
                onToggle={(serviceId, checked) => update({
                  serviceIds: checked ? [...option.serviceIds, serviceId] : option.serviceIds.filter((id) => id !== serviceId),
                  serviceHours: option.serviceHours.filter((line) => line.serviceId !== serviceId),
                  serviceCourtesy: (option.serviceCourtesy ?? []).filter((line) => line.serviceId !== serviceId),
                  serviceAttendance: option.serviceAttendance?.filter((line) => line.serviceId !== serviceId),
                  serviceAddOns: Object.fromEntries(Object.entries(option.serviceAddOns ?? {}).filter(([id]) => id !== serviceId)),
                  serviceMenus: checked ? { ...option.serviceMenus, [serviceId]: services.find((service) => service.id === serviceId)?.menu ?? [] }
                    : Object.fromEntries(Object.entries(option.serviceMenus ?? {}).filter(([id]) => id !== serviceId)),
                  serviceGalleries: checked ? { ...option.serviceGalleries, [serviceId]: services.find((service) => service.id === serviceId)?.gallery ?? [] }
                    : Object.fromEntries(Object.entries(option.serviceGalleries ?? {}).filter(([id]) => id !== serviceId)),
                  negotiatedServicePrices: (option.negotiatedServicePrices ?? []).filter((line) => line.serviceId !== serviceId),
                  invalidPrices: invalidPrices.filter((key) => key !== serviceId),
                })}
                onHoursChange={(serviceId, value) => update({ serviceHours: [
                  ...option.serviceHours.filter((line) => line.serviceId !== serviceId), { serviceId, hours: Number(value) },
                ] })}
                onCourtesyChange={(serviceId, value) => update({ serviceCourtesy: [
                  ...(option.serviceCourtesy ?? []).filter((line) => line.serviceId !== serviceId), { serviceId, quantity: Number(value) },
                ] })}
                onPriceChange={(serviceId, value) => {
                  setPriceText((current) => ({ ...current, [`${activeId}:${serviceId}`]: value ?? "" }));
                  const pricingType = services.find((service) => service.id === serviceId)?.pricingType ?? "FIXED";
                  const next = (option.negotiatedServicePrices ?? []).filter((line) => line.serviceId !== serviceId);
                  const cents = value === undefined ? undefined : negotiatedPriceCents(value);
                  if (cents !== undefined && (pricingType === "FIXED" || pricingType === "PER_HOUR" || pricingType === "PER_PERSON")) {
                    next.push({ serviceId, pricingType, unitPriceCents: cents });
                  }
                  const remaining = invalidPrices.filter((key) => key !== serviceId);
                  if (value !== undefined && cents === undefined) remaining.push(serviceId);
                  update({ negotiatedServicePrices: next, invalidPrices: remaining });
                }}
              />
              {services.filter((service) => service.pricingType === "PER_PERSON" && option.serviceIds.includes(service.id)).map((service) => {
                const attendance = option.serviceAttendance?.find((line) => line.serviceId === service.id);
                const updateAttendance = (attended: number | undefined, half: number) => update({
                  serviceAttendance: [
                    ...(option.serviceAttendance ?? []).filter((line) => line.serviceId !== service.id),
                    ...(attended !== undefined || half > 0 ? [{ serviceId: service.id, attended, half }] : []),
                  ],
                });
                return (
                  <fieldset key={service.id} className="grid gap-2 sm:grid-cols-2">
                    <legend className="text-sm font-medium">Atendimento de {service.name}</legend>
                    <label className="text-sm">Pessoas atendidas
                      <Input type="number" min={0} max={option.guestNumber} step={1} placeholder={String(option.guestNumber)}
                        value={attendance?.attended ?? ""}
                        onChange={(event) => updateAttendance(event.target.value === "" ? undefined : Number(event.target.value), attendance?.half ?? 0)} />
                    </label>
                    <label className="text-sm">Meias
                      <Input type="number" min={0} max={attendance?.attended ?? option.guestNumber} step={1}
                        value={attendance?.half ?? 0}
                        onChange={(event) => updateAttendance(attendance?.attended, Number(event.target.value))} />
                    </label>
                  </fieldset>
                );
              })}
              {services.filter((service) => option.serviceIds.includes(service.id)).map((service) => (
                <article key={service.id} className="space-y-3 rounded-lg border p-3">
                  <h4 className="text-sm font-semibold">{service.name}</h4>
                  <ProposalServiceMenu serviceName={service.name} optionName={option.name || "em edição"}
                      venueId={venueId} proposalId={proposalId}
                      value={{ menu: option.serviceMenus?.[service.id] ?? service.menu ?? [],
                        gallery: option.serviceGalleries?.[service.id] ?? service.gallery ?? [] }}
                      catalog={{ menu: service.menu ?? [], gallery: service.gallery ?? [] }}
                      onApply={({ menu, gallery }) => update({
                        serviceMenus: { ...option.serviceMenus, [service.id]: menu },
                        serviceGalleries: { ...option.serviceGalleries, [service.id]: gallery },
                      })}
                      onBusy={(active) => setArtworkUploads((current) => ({ ...current, [`${activeId}:${service.id}`]: active }))} />
                  <details>
                    <summary className="cursor-pointer text-sm text-muted-foreground">Adicionais</summary>
                  <div className="mt-3">
                    <ServiceAddOnsEditor guestCount={option.guestNumber}
                      value={option.serviceAddOns?.[service.id] ?? []}
                      onChange={(items) => update({ serviceAddOns: { ...option.serviceAddOns, [service.id]: items } })} />
                  </div>
                  </details>
                </article>
              ))}
            </div>
          </div>
          <aside className="space-y-4 rounded-lg border bg-muted/25 p-4 lg:self-start">
            <h3 className="font-semibold">Valores desta opção</h3>
            <div aria-live="polite" className="space-y-1">
              {option.manualSubtotalCents !== undefined
                ? <p className="text-lg font-semibold">{optionMoney(applyDiscount(option.manualSubtotalCents / 100, option.discountPercent ?? 0).totalAmount)}</p>
                : isUpdating ? <p>Atualizando cotação…</p> : quoteError
                ? <p className="text-sm text-destructive">{handleBackendError(quoteError, "Não foi possível calcular a opção.").message}</p>
                : quote ? <>
                  <p className="text-sm">Locação: {optionMoney(quote.basePrice)}</p>
                  {quote.extraHoursQty > 0 && <p className="text-sm">Extras: {optionMoney(quote.extraHoursQty * quote.extraHourPrice)}</p>}
                  <p className="text-sm">Serviços: {optionMoney(quote.totalAmountService)}</p>
                  <p className="text-lg font-semibold">{optionMoney(applyDiscount(quote.totalAmount, option.discountPercent ?? 0).totalAmount)}</p>
                  {quote.minimumApplied && <p className="text-sm">Preço mínimo do espaço aplicado.</p>}
                </> : <p className="text-sm text-muted-foreground">Preencha data, horários e convidados para cotar.</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${fieldId}-manualSubtotalCents`}>Subtotal negociado antes do desconto (R$)</Label>
              <Input id={`${fieldId}-manualSubtotalCents`} inputMode="decimal"
                placeholder="Preço automático"
                value={manualPriceText ?? (option.manualSubtotalCents === undefined ? "" : (option.manualSubtotalCents / 100).toFixed(2).replace(".", ","))}
                onChange={(event) => {
                  const value = event.target.value;
                  setManualPriceText(value);
                  const cents = negotiatedPriceCents(value);
                  if (cents !== null && cents !== undefined) update({ manualSubtotalCents: cents, manualReviewRequired: false });
                  else update({ manualReviewRequired: true });
                }} />
              {option.manualReviewRequired && <p className="text-sm text-destructive">Confira o subtotal após alterar a composição.</p>}
              {option.manualSubtotalCents !== undefined && <div className="flex flex-wrap gap-2">
                {option.manualReviewRequired && <Button type="button" variant="outline" size="sm" onClick={() => {
                  setManualPriceText(undefined); update({ manualReviewRequired: false });
                }}>Manter subtotal</Button>}
                <Button type="button" variant="outline" size="sm" onClick={() => {
                  setManualPriceText(undefined); update({ manualSubtotalCents: undefined, manualReviewRequired: false });
                }}>Usar preço automático</Button>
              </div>}
              {option.manualSubtotalCents === undefined && option.manualReviewRequired &&
                <Button type="button" variant="outline" size="sm" onClick={() => {
                  setManualPriceText(undefined); update({ manualReviewRequired: false });
                }}>Usar preço automático</Button>}
            </div>
            {(guestError || extraError) && <p role="alert" className="text-sm text-destructive">{guestError || extraError}</p>}
            {(extraHours > 0 || (option.extraHourCourtesyQuantity ?? 0) > 0) && (
              <ExtraHourCourtesyField value={String(option.extraHourCourtesyQuantity ?? 0)} available={extraHours}
                onChange={(value) => update({ extraHourCourtesyQuantity: Number(value) })} />
            )}
            {(extraHours > 0 || extraPrice !== undefined) && <NegotiatedPriceField key={activeId} item="Hora extra"
              reference={currencyPerHour} value={extraPrice}
              onChange={(value) => {
                setPriceText((current) => ({ ...current, [`${activeId}:extra`]: value ?? "" }));
                const cents = value === undefined ? undefined : negotiatedPriceCents(value);
                const remaining = invalidPrices.filter((key) => key !== "extra");
                if (value !== undefined && cents === undefined) remaining.push("extra");
                update({ extraHourPriceCents: cents ?? null, invalidPrices: remaining });
              }} />}
            <div className="space-y-2">
              <Label htmlFor={`${fieldId}-discount`}>Desconto (%)</Label>
              <Input id={`${fieldId}-discount`} type="number" min={0} max={100} step="0.01"
                value={option.discountPercent ?? 0} onChange={(event) => update({ discountPercent: Number(event.target.value) })} />
            </div>
          </aside>
        </div>
        {state.selectedOptionId && <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={reopen} onChange={(event) => setReopen(event.target.checked)} />
          Ao republicar, reabrir a escolha para o cliente.
        </label>}
        <Button type="button" onClick={() => void save()}>{busy ? "Salvando…" : "Salvar"}</Button>
      </fieldset>
      {error && <ErrorFeedback fallback={error} />}
      {conflict && <Button type="button" variant="outline" disabled={busy} onClick={() => setLeaving(true)}>Recarregar versão gravada</Button>}
      <Dialog open={leaving || blocker.state === "blocked"} onOpenChange={(open) => {
        if (busy) return;
        setLeaving(open);
        if (!open && blocker.state === "blocked") blocker.reset();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{conflict && blocker.state !== "blocked" ? "Recarregar a versão gravada?" : "Salvar alterações antes de sair?"}</DialogTitle>
            <DialogDescription>As alterações ainda estão nesta tela.</DialogDescription>
          </DialogHeader>
          {error && <ErrorFeedback fallback={error} />}
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => {
              setLeaving(false);
              if (blocker.state === "blocked") blocker.reset();
            }}>Continuar editando</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => {
              if (blocker.state === "blocked") blocker.proceed();
              else if (conflict) {
                setError(""); setConflict(false); setLeaving(false); setState(null);
                setManualPriceText(undefined); setPriceText({}); setRetry(retry + 1);
              } else onBack();
            }}>Descartar alterações</Button>
            {!conflict && <Button type="button" disabled={busy} onClick={() => void save(true)}>Salvar rascunho e sair</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
