import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useEffect, useState } from "react";
import { Service } from "@/types/service";
import { ServiceList } from "./service-list";
import { ServiceForm } from "./service-form";
import { useServiceStore } from "@/store/serviceStore";
import { useToast } from "@/hooks/use-toast";
import { handleBackendSuccess, handleBackendError } from "@/lib/error-handler";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";

interface ServiceSectionProps {
  venueId: string;
  canEdit: boolean;
}

export function ServiceSection({ venueId, canEdit }: ServiceSectionProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [selectedService, setSelectedService] = useState<Service>();
  const { catalog, services, fetchServices, createService, updateService } = useServiceStore();
  const { toast } = useToast();

  useEffect(() => {
    void fetchServices(venueId);
  }, [venueId, fetchServices]);

  const handleSubmit = async (data: Partial<Service> & { file?: File; photoId?: string; removeImage?: boolean }) => {
    if (!canEdit) return false;

    try {
      let response;
      if (selectedService && !isCreating) {
        response = await updateService({
          serviceId: selectedService.id,
          expectedVersion: selectedService.version,
          file: data.file,
          data: {
            name: data.name,
            price: data.price,
            pricingType: data.pricingType,
            description: data.description,
            removeImage: data.removeImage,
            photoId: data.photoId,
            menu: data.menu ?? undefined,
            gallery: data.gallery ?? undefined,
            rpaRequired: data.rpaRequired,
            warnWhenTeamMissing: data.warnWhenTeamMissing,
            rpaMinPeople: data.rpaMinPeople,
          },
        });
        const { title, message } = handleBackendSuccess(response, "Serviço atualizado com sucesso!");
        notifySuccess({
          title,
          description: message
        });
      } else {
        response = await createService({
          name: data.name,
          price: data.price,
          venueId,
          pricingType: data.pricingType,
          description: data.description,
          file: data.file,
          photoId: data.photoId,
          menu: data.menu ?? undefined,
          gallery: data.gallery ?? undefined,
          rpaRequired: data.rpaRequired,
          warnWhenTeamMissing: data.warnWhenTeamMissing,
          rpaMinPeople: data.rpaMinPeople,
        });
        const { title, message } = handleBackendSuccess(response, "Serviço criado com sucesso!");
        notifySuccess({
          title,
          description: message
        });
      }
      setSelectedService(undefined);
      setIsCreating(false);
      return true;
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao salvar serviço. Tente novamente mais tarde." });
      return false;
    }
  };

  const showForm = canEdit && (isCreating || !!selectedService);
  const currentCatalog = catalog?.venueId === venueId ? catalog : null;

  return (
    <div className="animate-fade-in">
      <AnimatedFormSwitcher
        showForm={showForm}
        list={
          <ServiceList
            services={currentCatalog?.status === "ready" ? services : []}
            status={currentCatalog?.status ?? "loading"}
            error={currentCatalog?.error}
            onRetry={() => void fetchServices(venueId)}
            canEdit={canEdit}
            onCreateClick={() => setIsCreating(true)}
            onEditClick={setSelectedService}
          />
        }
        form={
          showForm && (
            <ServiceForm
              service={selectedService}
              copy={Boolean(selectedService && isCreating)}
              onDuplicate={() => setIsCreating(true)}
              onSubmit={handleSubmit}
              onCancel={() => {
                setSelectedService(undefined);
                setIsCreating(false);
              }}
            />
          )
        }
      />
    </div>
  );
}
