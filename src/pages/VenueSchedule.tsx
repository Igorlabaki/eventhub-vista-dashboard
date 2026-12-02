import { Component, useState, useEffect, useMemo, type ReactNode } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Users, CalendarDays, Clock, Trash, Pencil } from "lucide-react";
import { useDateEventStore } from "@/store/dateEventStore";
import { DateEvent, DateEventType } from "@/types/dateEvent";
import { Calendar, dateFnsLocalizer } from "react-big-calendar";
import { format } from "date-fns";
import { parse } from "date-fns";
import { startOfWeek } from "date-fns";
import { getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "@/styles/fullcalendar-google.css"; // Pode ser usado para customização extra
import {
  wallClockDateBr,
  wallClockDateIso,
  wallClockTime,
  wallClockToCalendarDate,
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
import { showSuccessToast } from "@/components/ui/success-toast";
import { useVenueStore } from "@/store/venueStore";
import { useUserStore } from "@/store/userStore";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import AccessDenied from "@/components/accessDenied";
import { PageHeader } from "@/components/PageHeader";
import { googleCalendarIntegrationService } from "@/services/google-calendar-integration.service";
import { Badge } from "@/components/ui/badge";
import { createPortal } from "react-dom";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

const eventColors = {
  [DateEventType.EVENT]: "#2563eb",
  [DateEventType.VISIT]: "#22c55e",
  [DateEventType.OTHER]: "#ef4444",
};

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

// Adicionar função utilitária para gerar horários de meia em meia hora
function generateTimeOptions() {
  const options = [];
  for (let hour = 0; hour <= 23; hour++) {
    const hourStr = hour.toString().padStart(2, "0");
    options.push(`${hourStr}:00`);
    options.push(`${hourStr}:30`);
  }
  return options;
}

class ScheduleErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <DashboardLayout title="Agenda">
        <div role="alert" className="space-y-3">
          <p>Não foi possível abrir a agenda.</p>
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
  return (
    <ScheduleErrorBoundary key={id}>
      <VenueScheduleContent />
    </ScheduleErrorBoundary>
  );
}

function VenueScheduleContent() {
  const {
    dateEvents,
    fetchDateEvents,
    isLoading,
    error: eventsError,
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
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const [googleCalendarStatus, setGoogleCalendarStatus] = useState<{
    connected: boolean;
    needsGooglePermission?: boolean;
    loading: boolean;
  }>({ connected: false, loading: false });
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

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
      proposalId: event.proposalId,
    });
  };

  const { events, hasInvalidEvents } = useMemo(() => {
    const venueEvents = dateEvents.filter((event) => event?.venueId === venueId);
    const events = venueEvents.flatMap((event) => {
      if (!event.startDate || !event.endDate) return [];
      const start = wallClockToCalendarDate(event.startDate);
      const end = wallClockToCalendarDate(event.endDate);
      if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) return [];
      return [{ id: event.id, title: event.title, start, end, allDay: false, resource: event }];
    });
    return { events, hasInvalidEvents: events.length !== venueEvents.length };
  }, [dateEvents, venueId]);

  useEffect(() => {
    void fetchDateEvents(venueId);
  }, [fetchDateEvents, venueId]);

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
            toast({
              title: "Sem permissão",
              description:
                "Você não tem permissão para acessar o calendário. Solicite ao administrador.",
              variant: "destructive",
            });
          }
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedVenue?.organizationId]);

  const hasEditPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes(
      "EDIT_VENUE_CALENDAR"
    );
  };

  // Formulário de criação de evento

  async function onSubmit(data: EventFormValues) {
    try {
      let response;

      if (isEditing && selectedEvent) {
        response = await updateOvernightEvent({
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
      showSuccessToast({ title, description: message });
      await fetchDateEvents(venueId);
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
      const { title, message } = handleBackendError(
        error,
        isEditing
          ? "Erro ao atualizar data. Tente novamente mais tarde."
          : "Erro ao criar data. Tente novamente mais tarde."
      );
      toast({ title, description: message, variant: "destructive" });
    }
  }

  function eventStyleGetter(event) {
    const color = eventColors[event.resource.type] || "#6b7280";
    return {
      style: {
        backgroundColor: color,
        borderRadius: "8px",
        color: "#fff",
        border: "none",
        display: "block",
        fontWeight: 500,
        fontSize: "0.95rem",
        boxShadow: "0 1px 4px 0 rgba(60,64,67,.10)",
      },
    };
  }

  // Formulário de criação/edição de evento
  const eventForm = (
    <FormLayout
      title={isEditing ? "Editar Data" : "Nova Data"}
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
        !selectedEvent?.proposalId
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
                showSuccessToast({ title, description: message });
                await fetchDateEvents(venueId);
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
                const { title, message } = handleBackendError(
                  error,
                  "Erro ao excluir data. Tente novamente mais tarde."
                );
                toast({ title, description: message, variant: "destructive" });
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
                <Input placeholder="Título" {...field} />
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
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o horário" />
                    </SelectTrigger>
                    <SelectContent>
                      {generateTimeOptions().map((time) => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o horário" />
                    </SelectTrigger>
                    <SelectContent>
                      {generateTimeOptions().map((time) => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
    </FormLayout>
  );

  // Calendário + detalhes
  const calendar = (
    <div className="relative">
      {selectedVenue?.organizationId && (
        <Card className="mb-4 border-0 shadow">
          <CardContent className="p-4 flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              O EventHub só cria e atualiza eventos que ele mesmo gerencia.
            </p>
            {!googleCalendarStatus.loading && (
              <>
                {googleCalendarStatus.connected && (
                  <Badge variant="secondary" className="bg-green-100 text-green-800">
                    Google Calendar Ativo
                  </Badge>
                )}
                {googleCalendarStatus.needsGooglePermission && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isConnectingGoogle}
                    onClick={async () => {
                      try {
                        setIsConnectingGoogle(true);
                        const url =
                          await googleCalendarIntegrationService.getConnectUrl(
                            selectedVenue.organizationId
                          );
                        window.location.href = url;
                      } catch (e) {
                        if ((e as { response?: { status: number } })?.response?.status === 403) {
                          toast({
                            title: "Sem permissão",
                            description:
                              "Você não tem permissão para acessar o calendário. Solicite ao administrador.",
                            variant: "destructive",
                          });
                        } else {
                          toast({
                            title: "Erro",
                            description: "Não foi possível abrir a conexão com Google Calendar.",
                            variant: "destructive",
                          });
                        }
                        setIsConnectingGoogle(false);
                      }
                    }}
                  >
                    Reconectar Google Calendar
                  </Button>
                )}
                {!googleCalendarStatus.connected &&
                  !googleCalendarStatus.needsGooglePermission &&
                  currentUserVenuePermission?.permissions.includes(
                    "EDIT_VENUE_CALENDAR"
                  ) && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isConnectingGoogle}
                      onClick={async () => {
                        try {
                          setIsConnectingGoogle(true);
                          const url =
                            await googleCalendarIntegrationService.getConnectUrl(
                              selectedVenue.organizationId
                            );
                          window.location.href = url;
                        } catch (e) {
                          if ((e as { response?: { status: number } })?.response?.status === 403) {
                            toast({
                              title: "Sem permissão",
                              description:
                                "Você não tem permissão para acessar o calendário. Solicite ao administrador.",
                              variant: "destructive",
                            });
                          } else {
                            toast({
                              title: "Erro",
                              description:
                                "Não foi possível abrir a conexão com Google Calendar.",
                              variant: "destructive",
                            });
                          }
                          setIsConnectingGoogle(false);
                        }
                      }}
                    >
                      Conectar Google Calendar
                    </Button>
                  )}
              </>
            )}
          </CardContent>
        </Card>
      )}
      {hasEditPermission() && (
        <PageHeader
          onCreateClick={() => setShowForm(true)}
          createButtonText="Nova Data"
          isFormOpen={showForm}
        />
      )}
      <Card className="shadow-lg border-0">
        <CardContent className="p-4">
          {hasInvalidEvents && !isLoading && !eventsError && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              Alguns eventos têm datas inválidas e não puderam ser exibidos.
            </p>
          )}
          {isLoading ? (
            <p role="status">Carregando agenda…</p>
          ) : eventsError ? (
            <div role="alert" className="space-y-3">
              <p>Não foi possível carregar os eventos da agenda.</p>
              <Button variant="outline" onClick={() => void fetchDateEvents(venueId)}>
                Tentar novamente
              </Button>
            </div>
          ) : (
            <Calendar
              localizer={localizer}
              culture="pt-BR"
              events={events}
              startAccessor="start"
              endAccessor="end"
              style={{ height: 600 }}
              messages={{
                next: "Próximo",
                previous: "Anterior",
                today: "Hoje",
                month: "Mês",
                week: "Semana",
                day: "Dia",
                agenda: "Agenda",
                date: "Data",
                time: "Hora",
                event: "Evento",
                noEventsInRange: "Nenhum evento neste período.",
              }}
              views={["month"]}
              onSelectEvent={(event) => setSelectedEvent(event.resource)}
              onSelectSlot={() => setSelectedEvent(null)}
              eventPropGetter={eventStyleGetter}
              popup
              toolbar={true}
              selectable={false}
              components={{
                toolbar: (props) => (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex shrink-0">
                      <button
                        type="button"
                        aria-label="Mês anterior"
                        onClick={() => props.onNavigate("PREV")}
                        className="min-h-11 min-w-11 rounded hover:bg-gray-100"
                      >
                        &#8592;
                      </button>
                      <button
                        type="button"
                        aria-label="Próximo mês"
                        onClick={() => props.onNavigate("NEXT")}
                        className="min-h-11 min-w-11 rounded hover:bg-gray-100"
                      >
                        &#8594;
                      </button>
                    </div>
                    <div className="text-base font-bold uppercase tracking-wide sm:text-lg">
                      {props.label}
                    </div>
                    <div></div>
                  </div>
                ),
              }}
            />
          )}
        </CardContent>
      </Card>
      {/* Detalhes do evento selecionado */}
      {selectedEvent && (
        <div
          className="mt-6 flex flex-col items-center"
          onClick={() => {
            if (selectedEvent.proposalId) {
              navigate(`/proposal/${selectedEvent.proposalId}`);
            }
          }}
        >
          <Card className="w-full bg-white border-0 shadow-lg">
            <CardContent className="p-6 flex flex-col items-center gap-4 relative">
              <div className="flex items-center gap-2 mb-2 ">
                <div className="text-lg font-bold">{selectedEvent.title}</div>
                {!selectedEvent.proposalId && (
                  <button
                    type="button"
                    className="absolute top-3 right-3 ml-2 text-gray-400 hover:bg-gray-100 hover:text-blue-700 z-50 h-8 w-8 rounded-full flex items-center justify-center"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsEditing(true);
                      fillFormWithEventData(selectedEvent);
                      setShowForm(true);
                    }}
                    title="Editar data"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex gap-8 text-sm mb-2">
                <div className="flex items-center gap-2  font-medium">
                  <Users className="w-5 h-5" />
                  {selectedEvent.proposal?.guestNumber || "--"}
                </div>
                <div className="flex items-center gap-2  font-medium">
                  <CalendarDays className="w-5 h-5" />
                  {selectedEvent.startDate
                    ? wallClockDateBr(selectedEvent.startDate)
                    : "--"}
                </div>
                <div className="flex items-center gap-2  font-medium">
                  <Clock className="w-5 h-5" />
                  {selectedEvent.startDate && selectedEvent.endDate ? (
                    <>
                      {wallClockTime(selectedEvent.startDate)}/
                      {wallClockTime(selectedEvent.endDate)}
                    </>
                  ) : (
                    "--"
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  return (
    <DashboardLayout title="Agenda" subtitle="Visualize e gerencie sua agenda">
      <AnimatedFormSwitcher
        showForm={showForm}
        list={calendar}
        form={eventForm}
      />
    </DashboardLayout>
  );
}
