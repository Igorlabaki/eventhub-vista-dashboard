import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { Component, useState, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { Plus, CalendarDays } from "lucide-react";
import { useDateEventStore } from "@/store/dateEventStore";
import { DateEvent, DateEventType, type CreateDateEventDTO } from "@/types/dateEvent";
import { dateFnsLocalizer } from "react-big-calendar";
import { format } from "date-fns";
import { parse } from "date-fns";
import { startOfWeek } from "date-fns";
import { getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { VenueScheduleView } from "@/components/dateEvent/VenueScheduleView";
import { scheduleEditLabel, toScheduleEvent, type OpportunitySelection } from "@/lib/venue-schedule";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  wallClockDateIso,
  wallClockTime,
} from "@/lib/wall-clock-datetime";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormLayout } from "@/components/ui/form-layout";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  Form,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { handleBackendError, handleBackendSuccess } from "@/lib/error-handler";
import { useVenueStore } from "@/store/venueStore";
import { useUserStore } from "@/store/userStore";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { scheduleOpportunityRevision, subscribeToScheduleOpportunities } from "@/lib/query-client";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { googleCalendarIntegrationService } from "@/services/google-calendar-integration.service";
import { Permissions } from "@/types/permissions";
import { dateEventService } from "@/services/dateEvent.service";

const locales = {
  "pt-BR": ptBR,
};
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 0 }),
  getDay,
  locales,
});

const eventFormSchema = z
  .object({
    title: z.string().min(1, "Título obrigatório"),
    startDay: z.string().min(1, "Data inicial obrigatória"),
    startHour: z.string().min(1, "Hora inicial obrigatória"),
    endDay: z.string().min(1, "Data final obrigatória"),
    endHour: z.string().min(1, "Hora final obrigatória"),
    venueId: z.string(),
    proposalId: z.string().optional(),
    userId: z.string(),
    username: z.string(),
  })
  .refine((data) => new Date(data.startDay) <= new Date(data.endDay), {
    message: "A data final deve ser igual ou posterior à data inicial",
    path: ["endDay"],
  });
type EventFormValues = z.infer<typeof eventFormSchema>;

class ScheduleErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <DashboardLayout title="Agenda">
        <div className="space-y-3">
          <ErrorFeedback fallback="Não foi possível abrir a agenda." />
          <Button variant="outline" onClick={() => this.setState({ failed: false })}>
            Tentar novamente
          </Button>
        </div>
      </DashboardLayout>
    );
  }
}

export default function VenueSchedule() {
  const { id } = useParams();
  const userId = useUserStore((state) => state.user?.id);
  return (
    <ScheduleErrorBoundary key={`${id}:${userId}`}>
      <VenueScheduleContent />
    </ScheduleErrorBoundary>
  );
}

function VenueScheduleContent() {
  const { id: routeVenueId } = useParams();
  const {
    isLoading,
    createOvernightEvent,
    updateOvernightEvent,
    deleteDateEvent,
  } = useDateEventStore();
  const [selectedEvent, setSelectedEvent] = useState<DateEvent | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const { selectedVenue } = useVenueStore();
  const venueId = selectedVenue.id;
  const { user } = useUserStore();
  const schedule = useQuery({
    queryKey: ["venue-agenda", user?.id, venueId],
    enabled: Boolean(user?.id && venueId && venueId === routeVenueId),
    queryFn: async ({ signal }) => (await dateEventService.getAllDateEvents(venueId, undefined, true, signal)).data.dateEventList,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    retry: false,
  });
  const scheduleData = schedule.isError || venueId !== routeVenueId ? undefined : schedule.data;
  const eventsError = schedule.isError
    ? (isAxiosError<{ message?: string }>(schedule.error) && schedule.error.response?.data?.message) || "Não foi possível carregar os eventos."
    : null;
  const fetchSchedule = schedule.refetch;
  const [isDeleting, setIsDeleting] = useState(false);
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const [googleCalendarStatus, setGoogleCalendarStatus] = useState<{
    connected: boolean;
    needsGooglePermission?: boolean;
    loading: boolean;
  }>({ connected: false, loading: false });
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const rankingRevision = useSyncExternalStore(subscribeToScheduleOpportunities, scheduleOpportunityRevision);
  const savedRanking = location.state?.scheduleOpportunity as {
    venueId: string; userId: string; selection: OpportunitySelection;
  } | undefined;

  useEffect(() => {
    if (searchParams.get("google_calendar") === "connected" && selectedVenue?.organizationId) {
      setGoogleCalendarStatus({ connected: true, loading: false });
    }
  }, [searchParams, selectedVenue?.organizationId]);

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: "",
      startDay: "",
      startHour: "",
      endDay: "",
      endHour: "",
      userId: user?.id,
      username: user?.username,
      venueId: selectedVenue.id,
    },
  });

  // Função para preencher o formulário com dados da data selecionada
  const fillFormWithEventData = (event: DateEvent) => {
    form.reset({
      title: event.title,
      startDay: wallClockDateIso(event.startDate),
      endDay: wallClockDateIso(event.endDate),
      startHour: wallClockTime(event.startDate),
      endHour: wallClockTime(event.endDate),
      userId: user?.id,
      username: user?.username,
      venueId: selectedVenue.id,
      proposalId: event.proposalId ?? undefined,
    });
  };

  const { events, hasInvalidEvents } = useMemo(() => {
    const venueEvents = (scheduleData ?? []).filter((event) => event?.venueId === venueId);
    const events = venueEvents.flatMap((event) => toScheduleEvent(event) ?? []);
    return { events, hasInvalidEvents: events.length !== venueEvents.length };
  }, [scheduleData, venueId]);

  useEffect(() => {
    if (!selectedVenue?.organizationId) return;
    let cancelled = false;
    setGoogleCalendarStatus((s) => ({ ...s, loading: true }));
    googleCalendarIntegrationService
      .getAutoStatus(selectedVenue.organizationId)
      .then((data) => {
        if (!cancelled) {
          setGoogleCalendarStatus({
            connected: data.connected,
            needsGooglePermission: data.needsGooglePermission ?? false,
            loading: false,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setGoogleCalendarStatus({ connected: false, loading: false });
          if (err.response?.status === 403) {
            notifyError(undefined, { title: "Sem permissão", fallback: "Você não tem permissão para acessar o calendário. Solicite ao administrador." });
          }
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedVenue?.organizationId]);

  // Formulário de criação de evento

  async function onSubmit(data: EventFormValues) {
    try {
      let response;

      if (isEditing && selectedEvent) {
        const update: CreateDateEventDTO & { dateEventId: string } = {
          dateEventId: selectedEvent.id,
          userId: data.userId,
          username: data.username,
          venueId: data.venueId,
          proposalId: data.proposalId || undefined,
          data: {
            title: data.title,
            startDay: data.startDay,
            endDay: data.endDay,
            startHour: data.startHour,
            endHour: data.endHour,
            type: selectedEvent.type === DateEventType.PROPOSAL ? DateEventType.OTHER : selectedEvent.type,
          },
        };
        response = await updateOvernightEvent(update);
      } else {
        response = await createOvernightEvent({
          userId: data.userId,
          username: data.username,
          venueId: data.venueId,
          proposalId: data.proposalId || undefined,
          data: {
            title: data.title,
            startDay: data.startDay,
            endDay: data.endDay,
            startHour: data.startHour,
            endHour: data.endHour,
            type: DateEventType.OTHER,
          },
        });
      }

      const { title, message } = handleBackendSuccess(
        response,
        isEditing ? "Data atualizada com sucesso!" : "Data criada com sucesso!"
      );
      notifySuccess({ title, description: message });
      await fetchSchedule();
      setShowForm(false);
      setIsEditing(false);
      setSelectedEvent(null);
      form.reset({
        title: "",
        startDay: "",
        startHour: "",
        endDay: "",
        endHour: "",
        userId: user?.id,
        username: user?.username,
        venueId: selectedVenue.id,
      });
    } catch (error: unknown) {
      notifyError(error, { fallback: isEditing
          ? "Erro ao atualizar data. Tente novamente mais tarde."
          : "Erro ao criar data. Tente novamente mais tarde." });
    }
  }

  // Formulário de criação/edição de evento
  const eventForm = (
    <FormLayout
      title={isEditing && selectedEvent ? scheduleEditLabel(selectedEvent) : "Nova Data"}
      onSubmit={onSubmit}
      onCancel={() => {
        setShowForm(false);
        setIsEditing(false);
        setSelectedEvent(null);
        form.reset({
          title: "",
          startDay: "",
          startHour: "",
          endDay: "",
          endHour: "",
          userId: user?.id,
          username: user?.username,
          venueId: selectedVenue.id,
        });
      }}
      onDelete={
        isEditing && selectedEvent && !selectedEvent.proposalId
          ? async () => {
              setIsDeleting(true);
              try {
                await deleteDateEvent(selectedEvent.id);
                const { title, message } = handleBackendSuccess(
                  {
                    success: true,
                    message: "Data excluída com sucesso",
                    data: undefined,
                  },
                  "Data excluída com sucesso!"
                );
                notifySuccess({ title, description: message });
                await fetchSchedule();
                setSelectedEvent(null);
                setShowForm(false);
                setIsEditing(false);
                form.reset({
                  title: "",
                  startDay: "",
                  startHour: "",
                  endDay: "",
                  endHour: "",
                  userId: user?.id,
                  username: user?.username,
                  venueId: selectedVenue.id,
                });
              } catch (error: unknown) {
                notifyError(error, { fallback: "Erro ao excluir data. Tente novamente mais tarde." });
              } finally {
                setIsDeleting(false);
              }
            }
          : undefined
      }
      isEditing={isEditing}
      isDeleting={isDeleting}
      isSubmitting={form.formState.isSubmitting}
      entityName={selectedEvent?.title}
      entityType="data"
      form={form}
    >
      <div className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Título</FormLabel>
              <FormControl>
                <Input placeholder="Título" readOnly={Boolean(selectedEvent?.proposalId)} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-col md:flex-row gap-2">
          <FormField
            control={form.control}
            name="startDay"
            render={({ field }) => (
              <FormItem className="w-full md:w-1/2">
                <FormLabel>Data Inicial</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="startHour"
            render={({ field }) => (
              <FormItem className="w-full md:w-1/2">
                <FormLabel>Hora Inicial</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex flex-col md:flex-row gap-2">
          <FormField
            control={form.control}
            name="endDay"
            render={({ field }) => (
              <FormItem className="w-full md:w-1/2">
                <FormLabel>Data Final</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endHour"
            render={({ field }) => (
              <FormItem className="w-full md:w-1/2">
                <FormLabel>Hora Final</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
    </FormLayout>
  );

  const permissions = currentUserVenuePermission?.venueId === venueId
    ? currentUserVenuePermission.permissions.split(",").map((permission) => permission.trim())
    : [];
  const canEdit = permissions.includes(Permissions.EDIT_VENUE_CALENDAR);
  const organizationId = selectedVenue?.organizationId;

  async function connectGoogle() {
    if (!organizationId) return;
    try {
      setIsConnectingGoogle(true);
      const url = await googleCalendarIntegrationService.getConnectUrl(organizationId);
      window.location.href = url;
    } catch (error) {
      notifyError(error, { fallback: "Não foi possível abrir a conexão com Google Calendar." });
      setIsConnectingGoogle(false);
    }
  }

  const canConnectGoogle = googleCalendarStatus.needsGooglePermission ||
    (!googleCalendarStatus.connected && canEdit);
  const googleLabel = googleCalendarStatus.needsGooglePermission
      ? "Reconectar Google Calendar"
      : googleCalendarStatus.connected
        ? "Google Calendar ativo"
        : canEdit ? "Conectar Google Calendar" : "Google Calendar";

  const actions = (organizationId || canEdit) && (
    <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label="Ações da agenda">
      {organizationId && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-auto min-h-10 whitespace-normal">
              <CalendarDays aria-hidden className="size-4" />
              {googleCalendarStatus.loading ? <span role="status" aria-busy="true"><span className="sr-only">Consultando Google Calendar…</span><span aria-hidden="true" className="block h-4 w-32 animate-pulse rounded-md bg-muted motion-reduce:animate-none" /></span> : googleLabel}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="max-w-[calc(100vw-2rem)] space-y-3">
            <p className="text-sm text-muted-foreground">
              O EventHub só cria e atualiza eventos que ele mesmo gerencia.
            </p>
            {googleCalendarStatus.loading ? <ContentSkeleton label="Consultando Google Calendar…" blocks={["h-4 w-3/4","h-8 w-28"]} /> :
              canConnectGoogle && (
                <Button variant="outline" size="sm" disabled={isConnectingGoogle} onClick={connectGoogle}>
                  {isConnectingGoogle ? "Abrindo conexão…" : googleCalendarStatus.needsGooglePermission ? "Reconectar" : "Conectar"}
                </Button>
              )}
          </PopoverContent>
        </Popover>
      )}
      {canEdit && (
        <Button onClick={() => setShowForm(true)}>
          <Plus aria-hidden className="size-4" /> Nova data
        </Button>
      )}
    </div>
  );

  const canRank = !!permissions && [
    Permissions.VIEW_VENUE_CALENDAR, Permissions.VIEW_VENUE_PROPOSALS, Permissions.VIEW_PROPOSAL_INFO,
  ].every((permission) => permissions.includes(permission));
  const calendar = (
    <VenueScheduleView
      key={venueId}
      venueId={venueId}
      localizer={localizer}
      events={events}
      loading={isLoading || schedule.isPending || venueId !== routeVenueId}
      error={eventsError}
      hasInvalidEvents={hasInvalidEvents}
      onRetry={() => void fetchSchedule()}
      permissions={permissions}
      opportunities={canRank && user?.id ? {
        userId: user.id,
        venueId,
        selection: savedRanking?.userId === user.id && savedRanking.venueId === venueId ? savedRanking.selection : undefined,
        revision: rankingRevision,
        onChange: (selection) => navigate(location.pathname + location.search, {
          replace: true,
          preventScrollReset: true,
          state: {
            ...location.state,
            scheduleOpportunity: selection ? { userId: user.id, venueId, selection } : undefined,
          },
        }),
      } : undefined}
      onEdit={(event) => {
        setSelectedEvent(event);
        fillFormWithEventData(event);
        setIsEditing(true);
        setShowForm(true);
      }}
    />
  );

  return (
    <DashboardLayout title="Agenda" subtitle="Visualize e gerencie sua agenda" headerActions={!showForm && actions}>
      <AnimatedFormSwitcher
        showForm={showForm}
        list={calendar}
        form={<>
          {isEditing && selectedEvent && (permissions.includes(Permissions.VIEW_VENUE_TASKS) || permissions.includes(Permissions.EDIT_VENUE_TASKS)) && (
            <Button variant="outline" className="mb-3" onClick={() => navigate(`/venue/${venueId}/tasks?view=all&event=${selectedEvent.id}`)}>
              Tarefas deste evento
            </Button>
          )}
          {eventForm}
        </>}
      />
    </DashboardLayout>
  );
}
