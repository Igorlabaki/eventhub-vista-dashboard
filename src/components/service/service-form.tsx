import { notifyError, notifySuccess } from "@/lib/user-feedback";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";
import { useServiceStore } from "@/store/serviceStore";
import { useToast } from "@/hooks/use-toast";
import { handleBackendSuccess, handleBackendError } from "@/lib/error-handler";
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
import { ServiceMenuEditor } from "./ServiceMenuEditor";
import { ServiceArtworkEditor } from "./ServiceArtworkEditor";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PhotoPicker, PickedVenuePhoto } from "@/components/venue-photo/PhotoPicker";
import { useVenueStore } from "@/store/venueStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";

const formSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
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
  }) => Promise<void>;
  onCancel: () => void;
}

export function ServiceForm({ service, copy = false, onDuplicate, onSubmit, onCancel }: ServiceFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [picked, setPicked] = useState<PickedVenuePhoto[]>([]);
  const [removeImage, setRemoveImage] = useState(false);
  const [menu, setMenu] = useState<ServiceMenu>(service?.menu ?? []);
  const [gallery, setGallery] = useState<ServiceArtwork[]>(service?.gallery ?? []);
  const [uploadingArtwork, setUploadingArtwork] = useState(false);
  const { selectedVenue } = useVenueStore();
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const canUploadPhotos = currentUserVenuePermission?.permissions?.includes(Permissions.EDIT_VENUE_PHOTOS) ?? false;
  const { deleteService } = useServiceStore();
  const { toast } = useToast();

  const serviceName = copy && service ? `${service.name} (cópia)` : service?.name ?? "";
  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(formSchema),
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
    setMenu(service?.menu ?? []);
    setGallery(service?.gallery ?? []);
  }, [service, serviceName, copy, form]);
 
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
    setIsSubmitting(true);

    try {
      await onSubmit({
        name: values.name,
        price: parseCurrency(values.price),
        pricingType: values.pricingType,
        description: values.description?.trim() ? values.description.trim() : null,
        menu,
        gallery,
        photoId: picked[0]?.id,
        removeImage,
        rpaRequired: values.rpaRequired,
        warnWhenTeamMissing: values.warnWhenTeamMissing,
        rpaMinPeople: values.rpaMinPeople ?? null,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormLayout
      form={form}
      title={copy ? "Duplicar serviço" : service ? "Editar serviço" : "Novo serviço"}
      onSubmit={handleSubmit}
      onCancel={onCancel}
      isSubmitting={isSubmitting || uploadingArtwork}
      isEditing={!!service && !copy}
      onDelete={handleDelete}
      archive
      footerActions={service && !copy && onDuplicate ? <button type="button" onClick={onDuplicate}
        className="rounded-md border px-3 text-sm">Duplicar serviço</button> : undefined}
      entityName={service?.name}
      entityType="serviço"
      isDeleting={isDeleting}
    >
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
      <div>
        <Label>Foto</Label>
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
      {menu.length === 0 && <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-md border px-3 py-1 text-sm"
          onClick={() => setMenu(["Entradas", "Pratos principais", "Sobremesas"].map((name) => ({ name, items: [] })))}>
          Usar seções de buffet
        </button>
        <button type="button" className="rounded-md border px-3 py-1 text-sm"
          onClick={() => setMenu(["Drinks", "Destilados", "Sem álcool"].map((name) => ({ name, items: [] })))}>
          Usar seções de open bar
        </button>
      </div>}
      <ServiceMenuEditor value={menu} onChange={setMenu} />
      {selectedVenue?.id && <ServiceArtworkEditor venueId={selectedVenue.id} value={gallery}
        onChange={setGallery} onBusy={setUploadingArtwork} />}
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
    </FormLayout>
  );
}
