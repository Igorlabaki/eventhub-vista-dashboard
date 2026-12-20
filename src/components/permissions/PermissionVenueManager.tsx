import { notifyError, notifySuccess } from "@/lib/user-feedback";
import * as React from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PermissionFunctionSelect } from "@/components/permissions/PermissionFunctionSelect";
import { permissionFunctionService } from "@/services/permission-function.service";
import { TeamAccessChoice } from "@/components/permissions/TeamAccessChoice";
import type { TeamChoice } from "@/services/venue-access.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCreateUserPermissionMutations } from "@/hooks/permissions/mutation/create";
import { useUpdateUserPermissionMutations } from "@/hooks/permissions/mutation/update";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useDeleteUserPermissionMutations } from "@/hooks/permissions/mutation/delete";
import { useUserOrganizationPermissionStore } from "@/store/userOrganizationPermissionStore";
import {
  generalPermissions,
  proposalEditPermissions,
  proposalViewPermissions,
  venueEditPermissions,
  venueViewPermissions,
} from "@/types/permissions";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

// Interface que define a estrutura de uma permissão
interface Permission {
  enum: string; // Identificador único da permissão
  display: string; // Nome amigável para exibição da permissão
}

// Props do componente PermissionManager
interface PermissionManagerProps {
  userId: string; // ID do usuário que está sendo gerenciado
  userName: string; // Nome do usuário para exibição
  venueId: string; // ID do local (venue) onde as permissões serão aplicadas
  venueName: string; // Nome do local para exibição
  userVenuePermissionId: string; // Nome do local para exibição
  onGoBack: () => void; // Função chamada ao clicar no botão de voltar
  // Remover role de onSavePermissions
  onSavePermissions: (permissions: string[]) => void; // Função para salvar as permissões // ID da permissão do usuário (opcional)
  organizationId?: string; // ID da organização (opcional)
  userOrganizationId?: string; // ID da relação usuário-organização (opcional)
  initialPermissions?: string[];
  initialRole?: string | null;
}

export function PermissionVenueManager({
  userId,
  userName,
  venueId,
  venueName,
  onGoBack,
  onSavePermissions,
  organizationId,
  userOrganizationId,
  userVenuePermissionId,
  initialPermissions = [],
  initialRole = "user",
}: PermissionManagerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { currentUserOrganizationPermission } = useUserOrganizationPermissionStore(); 
  const {
    createUserVenuePermission,
    updateUserVenuePermission,
    deleteUserVenuePermission,
    isLoading,
  } = useUserVenuePermissionStore();

  // Remover o useMemo problemático

  // Estado que controla o papel do usuário (admin/user)
  const [role, setRole] = React.useState<string | null>(initialRole);
  const [functionChoice, setFunctionChoice] = React.useState("custom");
  const [team, setTeam] = React.useState<TeamChoice>();
  const granting = !userVenuePermissionId;
  const functionsQuery = useQuery({
    queryKey: ["permission-function", organizationId],
    queryFn: () => permissionFunctionService.list(organizationId || ""),
    enabled: Boolean(organizationId),
  });
  const functions = functionsQuery.data ?? [];

  // Estado para armazenar as permissões temporárias
  const [tempPermissions, setTempPermissions] =
    React.useState<string[]>(initialPermissions);

  // Atualizar tempPermissions se initialPermissions mudar
  React.useEffect(() => {
    setTempPermissions(initialPermissions);
  }, [initialPermissions]);

  // Estado para controlar o dialog de confirmação de deleção
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletePending, setDeletePending] = React.useState(false);

  // Função que verifica se o usuário possui uma permissão específica
  const hasPermission = (permissionKey: string): boolean => {
    return tempPermissions.some((permissions) => permissions.split(",").some((permission) => permission.trim() === permissionKey));
  };

  // Função que gerencia a mudança de papel do usuário
  const chooseFunction = (next: string) => {
    setFunctionChoice(next);
    if (next === "custom") return;
    const picked = functions.find((item) => item.id === next);
    setRole(picked?.name ?? role);
    setTempPermissions(picked?.permissions ?? []);
  };

  // Função que alterna uma permissão específica
  const togglePermission = (permissionKey: string) => {
    // Cria uma cópia do array atual de permissões
    const currentPermissions = [...tempPermissions];

    // Verifica se a permissão já existe
    const permissionIndex = currentPermissions.indexOf(permissionKey);

    if (permissionIndex === -1) {
      // Se não existe, adiciona a permissão
      currentPermissions.push(permissionKey);
    } else {
      // Se existe, remove a permissão
      currentPermissions.splice(permissionIndex, 1);
    }

    // Atualiza apenas o estado temporário
    setTempPermissions(currentPermissions);
  };  

  const hasEditPermission = () => {
    if (!currentUserOrganizationPermission || !currentUserOrganizationPermission.permissions) return false;
    return currentUserOrganizationPermission.permissions.includes(
      "EDIT_ORG_PERMISSIONS"
    );
  };

  // Função que renderiza uma seção de permissões
  const renderPermissionSection = (
    mode: "VIEW" | "EDIT",
    permissionsList: Permission[]
  ) => (
    <div className="space-y-4 mt-2">
      <Table className="bg-white rounded-md shadow-lg  border-[1px]  border-gray-900 border-rounded-md">
        <TableHeader className="bg-eventhub-primary">
          <TableRow>
            <TableHead className="text-white">
              {mode === "VIEW" ? "Visualização" : "Edição"}
            </TableHead>
            <TableHead className="w-[100px] text-center text-white">
              Status
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {permissionsList.map((permission) => {
            const isEnabled = hasPermission(permission.enum);

            return (
              <TableRow key={permission.enum} className="cursor-pointer">
                <TableCell className="font-medium">
                  {permission.display}
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex justify-center">
                    <Switch
                      checked={isEnabled}
                      disabled={functionChoice !== "custom" || !hasEditPermission()}
                      onCheckedChange={() => functionChoice === "custom" && hasEditPermission() && togglePermission(permission.enum)}
                      className="data-[state=checked]:bg-primary"
                    />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );

  const handleSave = async () => {
    if (granting && !team) return;
    try {
      if (functionChoice !== "custom") {
        await permissionFunctionService.apply(venueId, userId, functionChoice, "organization", undefined, granting ? team : undefined);
        await queryClient.invalidateQueries({ queryKey: ["venue-access", venueId] });
        notifySuccess({ title: "Função concedida!", description: "As permissões da função foram gravadas no vínculo." });
        onGoBack();
        return;
      }
      const flatPermissions = tempPermissions;
      const label = typeof role === "string" && role.trim() ? role.trim() : undefined;

      if (userVenuePermissionId && userVenuePermissionId !== "") {
        // UPDATE
        const updateData = {
          userVenuePermissionId: userVenuePermissionId,
          venueId,
          permissions: flatPermissions,
          ...(label ? { role: label } : {}),
        };
        await updateUserVenuePermission(updateData, organizationId || "");
        notifySuccess({
          title: "Permissão atualizada!",
          description:
            "As permissões do usuário foram atualizadas com sucesso.",
        });
      } else {
        // CREATE
        const createData = {
          ...(label ? { role: label } : {}),
          venueId,
          userOrganizationId: userOrganizationId || "",
          userId: userId,
          organizationId: organizationId || "",
          permissions: flatPermissions,
          team,
        };
        await createUserVenuePermission(createData);
        notifySuccess({
          title: "Permissão criada!",
          description: "As permissões do usuário foram criadas com sucesso.",
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["venue-access", venueId] });
      onGoBack();
    } catch (error) {
      notifyError(error, { title: "Erro", fallback: "Ocorreu um erro ao salvar as permissões." });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteUserVenuePermission(
        userVenuePermissionId,
        organizationId || ""
      );
      await queryClient.invalidateQueries({ queryKey: ["venue-access", venueId] });
      notifySuccess({
        title: "Permissão removida!",
        description: "As permissões do usuário foram removidas com sucesso.",
      });
      onGoBack();
    } catch (error) {
      notifyError(error, { title: "Erro", fallback: "Ocorreu um erro ao remover as permissões." });
    }
  };

  return (
    <>
      <div className="bg-white px-2 py-4 rounded-md shadow-lg">
        <div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onGoBack}
              className="hover:bg-gray-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h2 className=" text-lg md:text-xl font-semibold text-gray-800">
              Permissões: {venueName}
            </h2>
          </div>

          <p className="text-sm text-gray-500 md:ml-11 md:w-full text-center md:text-left">
            Gerenciar permissões de {userName}
          </p>

          {hasEditPermission() && userVenuePermissionId && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2 hover:bg-red-100 rounded-full"
              onClick={() => setDeleteDialogOpen(true)}
              title="Deletar permissão do usuário"
            >
              <Trash2 className="h-5 w-5 text-gray-500 md:hover:text-red-600" />
            </Button>
          )}
        </div>

        <div className="mt-4 w-full mx-auto flex justify-center md:justify-start">
          <div className="flex items-center gap-4">
            {hasEditPermission() ? (
              <PermissionFunctionSelect functions={functions} value={functionChoice} onChange={chooseFunction} />
            ) : (
              <p className="text-sm font-medium">{role}</p>
            )}
            
          </div>
        </div>

        <div className="space-y-8">
          {granting && hasEditPermission() && (
            <TeamAccessChoice key={`${venueId}:${userId}`} venueId={venueId} userId={userId} mode="organization" value={team} onChange={setTeam} />
          )}
          {/* View Permissions Section */}
          <div>
            <h2 className="text-lg font-bold text-gray-800 mt-10">Espaço</h2>
            {renderPermissionSection("VIEW", venueViewPermissions)}
            {renderPermissionSection("EDIT", venueEditPermissions)}
          </div>

          {/* Edit Permissions Section */}

          {/* Proposal Permissions Section */}
          <div>
            <h2 className="text-lg font-bold text-gray-800">Orçamentos</h2>
            {renderPermissionSection("VIEW", proposalViewPermissions)}
            {renderPermissionSection("EDIT", proposalEditPermissions)}
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-800">Geral</h2>
            {renderPermissionSection("VIEW", generalPermissions)}
          </div>

          <div className="mt-8">
            <Button
              disabled={!hasEditPermission() || isLoading || (granting && !team)}
              className="w-full"
              onClick={() => {
                handleSave();
              }}
            >
              {isLoading ? "Salvando..." : "Atualizar"}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        entityName={userName}
        entityType="permissão do usuário"
        isPending={isLoading}
      />
    </>
  );
}
