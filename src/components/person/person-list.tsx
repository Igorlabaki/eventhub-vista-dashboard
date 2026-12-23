import * as React from "react";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";
import { Check, CircleCheck, CircleDashed, Pencil, Search, Trash2, Users, X } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PersonListSkeleton } from "./person-list-skeleton";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Person, PersonType } from "@/types/person";
import { useVenueStore } from "@/store/venueStore";
import { usePersonStore } from "@/store/personStore";
import { Input } from "@/components/ui/input";
import { useListFilterState } from "@/hooks/useListFilterState";
import {
  attendanceCountLabel,
  attendanceFilterOf,
  attendanceListId,
  attendanceSummary,
  attendanceView,
} from "@/lib/attendance-list";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { useProposalStore } from "@/store/proposalStore";
import { proposalClientUrl } from "@/lib/proposal-public-url";
import { useVenueShareHost } from "@/lib/use-venue-share-host";
import { SeriesToggle } from "@/components/reports/SlidingSelection";

const attendanceOptions = [
  { value: "all", label: "Todas" },
  { value: "confirmed", label: "Confirmadas" },
  { value: "pending", label: "Pendentes" },
] as const;

interface PersonListProps {
  persons: Person[];
  onDeletePerson?: (person: Person) => void;
  emptyMessage?: string;
  className?: string;
  selectedPersonIds?: string[];
  isLoading?: boolean;
  isDeleting?: boolean;
  onCreateClick: () => void;
  onEditClick: (person: Person) => void;
  proposalId: string;
  type: PersonType;
  whatsapp?: string;
}

export function PersonList({
  persons,
  onDeletePerson,
  emptyMessage = "Nenhuma pessoa encontrada",
  className,
  selectedPersonIds = [],
  isLoading = false,
  isDeleting = false,
  onCreateClick,
  onEditClick,
  proposalId,
  type,
  whatsapp,
}: PersonListProps) {
  const [personToDelete, setPersonToDelete] = React.useState<Person | null>(
    null
  );
  const { updatePerson } = usePersonStore();
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const { currentProposal } = useProposalStore();
  const { selectedVenue } = useVenueStore();
  const shareHost = useVenueShareHost(selectedVenue?.name);
  const [filter, setFilter] = useListFilterState(attendanceListId(type), { q: "", attendance: "all" });
  const attendance = attendanceFilterOf(filter.attendance);
  const query = filter.q ?? "";
  const summary = attendanceSummary(persons);
  const shown = attendanceView(persons, query, attendance);
  const summaryCards = [
    { key: "total" as const, label: "Total", icon: Users, iconClass: "bg-violet-100 text-violet-600" },
    { key: "confirmed" as const, label: "Confirmadas", icon: CircleCheck, iconClass: "bg-emerald-100 text-emerald-600" },
    { key: "pending" as const, label: "Pendentes", icon: CircleDashed, iconClass: "bg-gray-100 text-gray-500" },
  ];

  // Função para alternar o attendance
  const handleToggleAttendance = async (person: Person) => {
    try {
      await updatePerson({
        personId: person.id,
        proposalId,
        data: {
          attendance: !person.attendance,
        },
      });
    } catch (error) {
      console.error("Erro ao atualizar attendance:", error);
    }
  };

  // Link correto conforme o tipo
  const isGuest = type === PersonType.GUEST;
  const link = proposalClientUrl(
    {
      proposalId,
      venueName: selectedVenue?.name,
      clientName: currentProposal?.id === proposalId ? currentProposal.completeClientName : undefined,
      publicCode: currentProposal?.id === proposalId ? currentProposal.publicCode : undefined,
    },
    isGuest ? "convidados" : "colaboradores",
    undefined,
    shareHost,
  );
  const whatsappMsg = encodeURIComponent(
    isGuest
      ? `Segue o link para registrar os convidados do seu evento: ${link}`
      : `Segue o link para registrar os colaboradores do seu evento: ${link}`
  );

  // Tratamento do número de WhatsApp usando libphonenumber-js
  const numeroOriginal = whatsapp || "";
  const numeroLimpo = numeroOriginal.replace(/\D/g, "");
  const numeroComPlus = numeroOriginal.startsWith("+")
    ? numeroOriginal
    : `+${numeroLimpo}`;
  const phoneNumber = parsePhoneNumberFromString(numeroComPlus);

  const numeroFinal =
    phoneNumber && phoneNumber.isValid()
      ? phoneNumber.number.replace("+", "") // remove "+"
      : `55${numeroLimpo}`; // fallback to Brazil

  const whatsappUrl = whatsapp
    ? `https://wa.me/${numeroFinal}?text=${whatsappMsg}`
    : `https://wa.me/?text=${whatsappMsg}`;

  const hasConfirmPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes(
      "CONFIRM_PROPOSAL_ATTENDANCE_LIST"
    );
  };

  const hasEditPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes(
      "EDIT_PROPOSAL_ATTENDANCE_LIST"
    );
  };

  const hasSendLinksPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes(
      "SEND_PROPOSAL_LINKS"
    );
  };

  if (isLoading) {
    return <PersonListSkeleton />;
  }

  const emptyList = !persons || persons.length === 0;
  const clientLink = hasSendLinksPermission() ? (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-10 shrink-0 items-center rounded-full border bg-white px-4 text-sm text-foreground"
    >
      Enviar link para o cliente
    </a>
  ) : null;

  return (
    <div className={cn("space-y-4", className)}>
      <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setFilter((current) => ({ ...current, q: event.target.value }))}
              placeholder="Buscar pessoa..."
              aria-label="Buscar pessoa"
              className="h-10 rounded-full bg-white pl-9"
            />
          </div>
          <SeriesToggle
            label="Presença"
            value={attendance}
            options={attendanceOptions}
            onChange={(value) => setFilter((current) => ({ ...current, attendance: value }))}
          />
          {clientLink}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {summaryCards.map((card) => (
          <div key={card.label} className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconClass}`}>
              <card.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{summary[card.key]}</p>
            </div>
          </div>
        ))}
      </div>

      {emptyList ? (
        <EmptyState
          hasEditPermission={hasEditPermission()}
          title={emptyMessage}
          actionText="Nova Pessoa"
          onAction={onCreateClick}
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{attendanceCountLabel(shown.length)}</p>
          {shown.length === 0 ? (
            <p className="rounded-md border bg-white px-4 py-6 text-sm text-muted-foreground">
              Nenhuma pessoa encontrada. Ajuste a busca ou a presença.
            </p>
          ) : (
          <Table className="bg-white rounded-md shadow-lg">
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Presença</TableHead>
                {(hasEditPermission() || hasConfirmPermission()) && (
                  <TableHead className="w-[100px] text-center">Ações</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((person) => (
                <TableRow
                  key={person.id}
                  className={cn(
                    "hover:bg-gray-50",
                    selectedPersonIds.includes(person.id) && "bg-violet-100"
                  )}
                >
                  <TableCell className="font-medium">{person.name}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                        ${
                          person.attendance
                            ? "bg-green-100 text-green-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                    >
                      {person.attendance ? "Confirmada" : "Pendente"}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      {hasConfirmPermission() && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleAttendance(person);
                          }}
                          className={cn(
                            "p-2 rounded-full transition-colors",
                            person.attendance
                              ? "text-red-500 hover:text-red-700 hover:bg-red-50"
                              : "text-green-500 hover:text-green-700 hover:bg-green-50"
                          )}
                          title={
                            person.attendance
                              ? "Cancelar presença"
                              : "Confirmar presença"
                          }
                        >
                          {person.attendance ? (
                            <X className="h-4 w-4" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                        </button>
                      )}
                      {hasEditPermission() && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditClick(person);
                            }}
                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setPersonToDelete(person);
                            }}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          )}
        </>
      )}
      <ConfirmDeleteDialog
        open={!!personToDelete}
        onOpenChange={(open) => !open && setPersonToDelete(null)}
        onConfirm={async () => {
          if (personToDelete && onDeletePerson) {
            onDeletePerson(personToDelete);
          }
        }}
        entityName={personToDelete ? `Pessoa ${personToDelete.name}` : ""}
        entityType="pessoa"
        isPending={isDeleting}
      />
    </div>
  );
}

export default PersonList;
