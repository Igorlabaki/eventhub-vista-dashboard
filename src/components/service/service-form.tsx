import { notifyError, notifySuccess } from "@/lib/user-feedback";
import * as React from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";
import { useServiceStore } from "@/store/serviceStore";
import { handleBackendSuccess } from "@/lib/error-handler";
import { FormLayout } from "@/components/ui/form-layout";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Service, ServiceArtwork, ServiceMenu, ServicePricingType } from "@/types/service";
import { identifyMenu, menuValidationMessage, removeUnavailableMenuPhotos, ServiceMenuEditor } from "./ServiceMenuEditor";
import { ServiceArtworkEditor } from "./ServiceArtworkEditor";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PhotoPicker, PickedVenuePhoto } from "@/components/venue-photo/PhotoPicker";
import { useVenueStore } from "@/store/venueStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUserStore } from "@/store/userStore";
import { venuePhotoService } from "@/services/venue-photo.service";
import { PublicServiceDetailDialog } from "@/components/proposal/forms/PublicServiceDetail";
import { ServiceArtworkGallery, ServiceMenuPhoto } from "./ServiceArtworkGallery";

const formSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório"),
  price: z.string().min(1, "Preço é obrigatório"),
  pricingType: z.enum(["FIXED", "PER_HOUR", "PER_PERSON"]),
  description: z.string().max(500, "A descrição passa de 500 caracteres").optional(),
  rpaRequired: z.boolean().default(false),
  warnWhenTeamMissing: z.boolean().default(false),
  rpaMinPeople: z.number().optional(),
}).refine((data) => {
  if (data.rpaRequired && (!data.rpaMinPeople || data.rpaMinPeople < 1)) {
    return false;
  }
  return true;
}, {
  message: "Número mínimo de pessoas é obrigatório quando o serviço é obrigatório",
  path: ["rpaMinPeople"],
});

type ServiceFormValues = z.infer<typeof formSchema>;

function formatCurrency(value: string | number) {
  const number = typeof value === 'number' ? value : Number(value.replace(/\D/g, "")) / 100;
  return number.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function parseCurrency(value: string) {
  return Number(value.replace(/\D/g, "")) / 100;
}

interface ServiceFormProps {
  service?: Service | null;
  copy?: boolean;
  onDuplicate?: () => void;
  onSubmit: (data: {
    name: string;
    price: number;
    pricingType: ServicePricingType;
    description?: string | null;
    menu: ServiceMenu;
    gallery: ServiceArtwork[];
    file?: File;
    photoId?: string;
    removeImage?: boolean;
    rpaRequired: boolean;
    warnWhenTeamMissing: boolean;
    rpaMinPeople?: number | null;
  }) => Promise<boolean>;
  onCancel: () => void;
}

type Draft = {
  source: string;
  values: ServiceFormValues;
  menu: ServiceMenu;
  gallery: ServiceArtwork[];
  photoId?: string;
  removeImage: boolean;
  step: number;
};

const steps = ["Dados", "Cardápio", "Mídia e prévia"];

function readDraft(key: string): Draft | undefined {
  if (!key) return;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    const draft = JSON.parse(raw) as Draft;
    if (draft.values && typeof draft.source === "string" && Array.isArray(draft.menu) && Array.isArray(draft.gallery)) return draft;
  } catch {
    return;
  }
}

export function ServiceForm({ service, copy = false, onDuplicate, onSubmit, onCancel }: ServiceFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [picked, setPicked] = useState<PickedVenuePhoto[]>([]);
  const [removeImage, setRemoveImage] = useState(false);
  const [menu, setMenu] = useState<ServiceMenu>(service?.menu ?? []);
  const [gallery, setGallery] = useState<ServiceArtwork[]>(service?.gallery ?? []);
  const [uploadingArtwork, setUploadingArtwork] = useState(false);
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [draftError, setDraftError] = useState("");
  const [savedDraft, setSavedDraft] = useState<Draft>();
  const stepRef = React.useRef<HTMLElement>(null);
  const initialContent = React.useRef("");
  const { selectedVenue } = useVenueStore();
  const userId = useUserStore((state) => state.user?.id);
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const canUploadPhotos = currentUserVenuePermission?.permissions?.includes(Permissions.EDIT_VENUE_PHOTOS) ?? false;
  const { deleteService } = useServiceStore();
  const draftKey = userId && selectedVenue?.id
    ? `eventhub:service-draft:${userId}:${selectedVenue.id}:${copy ? "copy-" : ""}${service?.id ?? "new"}` : "";
  const draftSource = service?.version ?? JSON.stringify(service ? [service.name, service.price, service.pricingType, service.description,
    service.rpaRequired, service.rpaMinPeople, service.warnWhenTeamMissing, service.photoId, service.menu, service.gallery] : "new");

  const serviceName = copy && service ? `${service.name} (cópia)` : service?.name ?? "";
  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(formSchema),
    shouldFocusError: false,
    defaultValues: {
      name: serviceName,
      price: service ? formatCurrency(service.price) : "",
      pricingType: service?.pricingType ?? "FIXED",
      description: service?.description ?? "",
      rpaRequired: service?.rpaRequired ?? false,
      warnWhenTeamMissing: !copy && (service?.warnWhenTeamMissing ?? false),
      rpaMinPeople: service?.rpaMinPeople,
    },
  });

  React.useEffect(() => {
    form.reset({
      name: serviceName,
      price: service ? formatCurrency(service.price) : "",
      pricingType: service?.pricingType ?? "FIXED",
      description: service?.description ?? "",
      rpaRequired: service?.rpaRequired ?? false,
      warnWhenTeamMissing: !copy && (service?.warnWhenTeamMissing ?? false),
      rpaMinPeople: service?.rpaMinPeople,
    });
    setPicked([]);
    setRemoveImage(false);
    const nextMenu = identifyMenu(service?.menu ?? [], copy);
    initialContent.current = JSON.stringify([nextMenu, service?.gallery ?? []]);
    setMenu(nextMenu);
    setGallery(service?.gallery ?? []);
    setStep(0);
    setMenuError("");
    setDraftError("");
    setSavedDraft(readDraft(draftKey));
  }, [service, serviceName, copy, form, draftKey]);

  function updateGallery(next: ServiceArtwork[]) {
    setGallery(next);
    setMenu((current) => removeUnavailableMenuPhotos(current, next));
  }

  function persistDraft() {
    if (!draftKey) return;
    const draft: Draft = {
      source: draftSource, values: form.getValues(), menu, gallery,
      photoId: picked[0]?.id, removeImage, step,
    };
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
      notifySuccess({ description: "Rascunho salvo nesta aba." });
      onCancel();
    } catch {
      setDraftError("Não foi possível guardar o rascunho nesta aba.");
    }
  }

  async function resumeDraft(draft: Draft) {
    if (draft.source !== draftSource) {
      setDraftError("O serviço mudou desde o rascunho. Confira a versão atual antes de substituir os dados.");
      return;
    }
    form.reset(draft.values);
    setMenu(identifyMenu(draft.menu));
    setGallery(draft.gallery);
    setRemoveImage(draft.removeImage);
    setStep(steps[draft.step] ? draft.step : 0);
    setSavedDraft(undefined);
    if (draft.photoId && selectedVenue?.id) {
      try {
        const photos = (await venuePhotoService.list(selectedVenue.id)).data;
        const cover = photos.find((photo) => photo.id === draft.photoId);
        if (cover) setPicked([{ id: cover.id, url: cover.url, description: cover.description }]);
        else setDraftError("A capa do rascunho não está mais disponível. Escolha outra foto.");
      } catch {
        setDraftError("Não foi possível recuperar a capa do rascunho.");
      }
    }
  }

  function showField(errors: FieldErrors<ServiceFormValues>) {
    setStep(0);
    const first = Object.keys(errors)[0] as keyof ServiceFormValues | undefined;
    if (first) requestAnimationFrame(() => form.setFocus(first));
  }
 
  const handleDelete = async () => {
    if (!service) return;
    setIsDeleting(true);
    try {
      const response = await deleteService(service.id);
      const { title, message } = handleBackendSuccess(response, "Serviço excluído com sucesso!");
      notifySuccess({
        title,
        description: message
      });
      onCancel();
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao excluir serviço. Tente novamente mais tarde." });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>, onChange: (value: string) => void) => {
    const rawValue = e.target.value.replace(/\D/g, "");
    const number = Number(rawValue) / 100;
    onChange(formatCurrency(number));
  };

  const handleSubmit = async (values: ServiceFormValues) => {
    if (uploadingArtwork) return;
    const error = menuValidationMessage(menu);
    if (error) {
      setStep(1);
      setMenuError(error);
      requestAnimationFrame(() => stepRef.current?.focus());
      return;
    }
    setIsSubmitting(true);

    try {
      const saved = await onSubmit({
        name: values.name,
        price: parseCurrency(values.price),
        pricingType: values.pricingType,
        description: values.description?.trim() ? values.description.trim() : null,
        menu: identifyMenu(menu),
        gallery,
        photoId: picked[0]?.id,
        removeImage,
        rpaRequired: values.rpaRequired,
        warnWhenTeamMissing: values.warnWhenTeamMissing,
        rpaMinPeople: values.rpaMinPeople ?? null,
      });
      if (saved && draftKey) {
        try { sessionStorage.removeItem(draftKey); } catch { /* gravação já concluída */ }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const values = form.watch();
  const image = picked[0]?.url ?? (removeImage ? undefined : service?.imageUrl);
  const venueId = selectedVenue?.id;
  function cancelEdit() {
    if (isSubmitting || uploadingArtwork) return;
    if (form.formState.isDirty || picked.length || removeImage || JSON.stringify([menu, gallery]) !== initialContent.current) {
      setConfirmExit(true);
    } else {
      onCancel();
    }
  }

  return (
    <FormLayout
      form={form}
      title={copy ? "Duplicar serviço" : service ? "Editar serviço" : "Novo serviço"}
      onSubmit={handleSubmit}
      onInvalid={showField}
      onCancel={cancelEdit}
      isSubmitting={isSubmitting || uploadingArtwork}
      isEditing={!!service && !copy}
      submitLabel="Salvar no catálogo"
      onDelete={handleDelete}
      archive
      footerActions={<div className="flex flex-wrap gap-2">
        {draftKey && <Button type="button" variant="ghost" disabled={isSubmitting || uploadingArtwork} onClick={persistDraft}>Salvar rascunho</Button>}
        {service && !copy && onDuplicate && <Button type="button" variant="outline" disabled={isSubmitting || uploadingArtwork} onClick={onDuplicate}>Duplicar serviço</Button>}
      </div>}
      entityName={service?.name}
      entityType="serviço"
      isDeleting={isDeleting}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Etapas do cadastro" className="flex flex-wrap gap-2">
          {steps.map((label, index) => <Button key={label} type="button" size="sm"
            variant={step === index ? "default" : "outline"} aria-current={step === index ? "step" : undefined}
            onClick={() => setStep(index)}>{index + 1}. {label}</Button>)}
        </nav>
        <Button type="button" variant="outline" onClick={() => setPreview(true)}>Ver como cliente</Button>
      </div>
      {savedDraft && <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
        <span>Há um rascunho nesta aba.</span>
        <Button type="button" size="sm" variant="outline" onClick={() => void resumeDraft(savedDraft)}>Retomar rascunho</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => {
          try { sessionStorage.removeItem(draftKey); } catch { /* armazenamento indisponível */ }
          setSavedDraft(undefined);
          setDraftError("");
        }}>Descartar rascunho</Button>
      </div>}
      {draftError && <p role="alert" className="text-sm text-destructive">{draftError}</p>}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0">
          <section hidden={step !== 0} className="space-y-4" aria-label="Dados do serviço">
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nome</FormLabel>
            <FormControl>
              <Input
                placeholder="Digite o nome do serviço"
                required
                className="mt-1"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="price"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Preço</FormLabel>
            <FormControl>
              <Input
                inputMode="numeric"
                placeholder="R$ 0,00"
                required
                className="mt-1"
                value={field.value}
                onChange={e => handleCurrencyChange(e, field.onChange)}
                maxLength={20}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="pricingType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Tipo de preço</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="FIXED">Preço fixo</SelectItem>
                <SelectItem value="PER_HOUR">Por hora</SelectItem>
                <SelectItem value="PER_PERSON">Por pessoa</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Descrição</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Texto opcional sobre o serviço"
                className="mt-1"
                maxLength={500}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="rpaRequired"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Este serviço é obrigatório?</FormLabel>
            <Select onValueChange={(value) => field.onChange(value === "true")} value={field.value ? "true" : "false"}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma opção" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="false">Não</SelectItem>
                <SelectItem value="true">Sim</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      {form.watch("rpaRequired") && (
        <FormField
          control={form.control}
          name="rpaMinPeople"
          render={({ field }) => (
            <FormItem>
              <FormLabel>A partir de quantas pessoas este serviço é obrigatório?</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="Digite o número mínimo de pessoas"
                  className="mt-1"
                  value={field.value || ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === "") {
                      field.onChange(undefined);
                    } else {
                      const numValue = Number(value);
                      if (numValue > 0) {
                        field.onChange(numValue);
                      }
                    }
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
      <FormField control={form.control} name="warnWhenTeamMissing" render={({ field }) => (
        <FormItem className="flex items-start justify-between gap-4 rounded-md border p-3">
          <div className="space-y-1">
            <FormLabel>Avisar se este serviço estiver sem equipe</FormLabel>
            <FormDescription>Mostra uma pendência no evento enquanto este serviço estiver sem equipe selecionada.</FormDescription>
          </div>
          <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
        </FormItem>
      )} />
          </section>
          <section ref={stepRef} tabIndex={-1} hidden={step !== 1} className="space-y-4" aria-label="Cardápio do serviço">
      {menu.length === 0 && <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-md border px-3 py-1 text-sm"
          onClick={() => setMenu(["Entradas", "Pratos principais", "Sobremesas"].map((name) => ({ id: crypto.randomUUID(), name, items: [] })))}>
          Usar seções de buffet
        </button>
        <button type="button" className="rounded-md border px-3 py-1 text-sm"
          onClick={() => setMenu(["Drinks", "Destilados", "Sem álcool"].map((name) => ({ id: crypto.randomUUID(), name, items: [] })))}>
          Usar seções de open bar
        </button>
      </div>}
            <ServiceMenuEditor value={menu} gallery={gallery} disabled={uploadingArtwork}
              renderPhoto={venueId ? (artworkId) => <ServiceMenuPhoto artworkId={artworkId} items={gallery} venueId={venueId}
                editor className="h-12 w-12 shrink-0 rounded-md object-cover" /> : undefined}
              onChange={(next) => { setMenu(next); setMenuError(""); }} />
            {menuError && <p role="alert" className="text-sm text-destructive">{menuError}</p>}
          </section>
          <section hidden={step !== 2} className="space-y-4" aria-label="Mídia e prévia">
      <div>
        <Label>Foto de capa</Label>
        {service?.imageUrl && !removeImage && picked.length === 0 && (
          <img src={service.imageUrl} alt="" className="mt-2 h-24 w-40 rounded object-cover" />
        )}
        {selectedVenue?.id && (
          <div className="mt-1">
            <PhotoPicker
              venueId={selectedVenue.id}
              mode="single"
              value={picked}
              onChange={(photos) => {
                setPicked(photos);
                setRemoveImage(false);
              }}
              canUpload={canUploadPhotos}
            />
          </div>
        )}
        {service?.imageUrl && (
          <button
            type="button"
            className="mt-2 text-sm text-gray-600 underline"
            onClick={() => {
              setRemoveImage((current) => !current);
              setPicked([]);
            }}
          >
            {removeImage ? "Manter a foto atual" : "Remover foto"}
          </button>
        )}
      </div>
            {venueId && <ServiceArtworkEditor venueId={venueId} value={gallery} onChange={updateGallery} onBusy={setUploadingArtwork} />}
          </section>
        </div>
        <aside aria-label="Resumo do serviço" className="h-fit space-y-2 rounded-lg border bg-muted/20 p-4">
          <h3 className="text-sm font-semibold">Resumo do serviço</h3>
          {image && <img src={image} alt="" className="aspect-video w-full rounded-md object-cover" />}
          <p className="break-words font-medium">{values.name?.trim() || "Serviço sem nome"}</p>
          <p className="text-sm text-muted-foreground">
            {values.price || "Preço a definir"}{values.pricingType === "PER_PERSON" ? " / pessoa" : values.pricingType === "PER_HOUR" ? " / hora" : ""}
          </p>
          <p className="text-sm text-muted-foreground">{menu.length} {menu.length === 1 ? "seção" : "seções"} · {menu.reduce((count, section) => count + section.items.length, 0)} itens</p>
          <p className="text-sm text-muted-foreground">{gallery.filter((art) => art.isPublic).length} arquivos públicos</p>
        </aside>
      </div>
      {step < steps.length - 1 && <Button type="button" variant="outline" onClick={() => setStep(step + 1)}>Continuar</Button>}
      <PublicServiceDetailDialog open={preview} onOpenChange={setPreview} name={values.name?.trim() || "Serviço sem nome"}
        description={values.description} imageUrl={image} menu={menu}
        surfaceStyle={selectedVenue ? { color: selectedVenue.proposalTextColor, backgroundColor: selectedVenue.proposalSecondaryColor } : undefined}
        menuImage={venueId ? (artworkId) => <ServiceMenuPhoto artworkId={artworkId} items={gallery.filter((art) => art.isPublic)}
          venueId={venueId} editor /> : undefined}
        artwork={venueId ? <ServiceArtworkGallery items={gallery} menu={menu} venueId={venueId} editor /> : undefined} />
      <Dialog open={confirmExit} onOpenChange={setConfirmExit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sair da edição?</DialogTitle>
            <DialogDescription>Você pode guardar as alterações como rascunho ou continuar editando.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:flex-wrap">
            <Button type="button" variant="outline" onClick={() => setConfirmExit(false)}>Continuar editando</Button>
            <Button type="button" variant="ghost" onClick={onCancel}>Sair sem aplicar</Button>
            {draftKey && <Button type="button" onClick={persistDraft}>Salvar rascunho e sair</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FormLayout>
  );
}
