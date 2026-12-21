import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { Document } from "@/types/document";
import { DocumentList } from "./document-list";
import { DocumentListSkeleton } from "./document-list-skeleton";
import { DocumentForm } from "./document-form";
import { useDocumentStore } from "@/store/documentStore";
import { useToast } from "@/hooks/use-toast";
import { handleBackendSuccess, handleBackendError } from "@/lib/error-handler";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { useEffect } from "react";
import { CreateDocumentDTO } from "@/types/document";
import { useArchiveOffer } from "@/components/documentation/useArchiveOffer";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

interface DocumentSectionProps {
  proposalId: string;
  isCreating: boolean;
  selectedDocument: Document | null | undefined;
  setSelectedDocument: (document: Document | null | undefined) => void;
  onCreateClick: () => void;
  onCancelCreate: () => void;
}

export function DocumentSection({
  proposalId,
  isCreating,
  selectedDocument,
  setSelectedDocument,
  onCreateClick,
  onCancelCreate,
}: DocumentSectionProps) {
  const {
    createDocument,
    updateDocument,
    deleteDocument,
    documents,
    isLoading,
    fetchDocuments,
  } = useDocumentStore();
  const { toast } = useToast();
  const venue = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const archive = useArchiveOffer(venue?.venueId ?? undefined);
  function offerDocument(document: Document) {
    archive.show({
      origin: "Documento salvo no orçamento.",
      sources: [{ kind: "PROPOSAL_DOCUMENT", id: document.id, version: document.documentationVersion, restricted: !!document.paymentId }],
    });
  }
  const listError = useDocumentStore((state) => state.error);

  // Carregar documentos quando o componente montar ou proposalId mudar
  useEffect(() => {
    fetchDocuments({ proposalId });
  }, [proposalId, fetchDocuments]);

  const handleSubmit = async (data: CreateDocumentDTO) => {
    try {
      let response;
      if (selectedDocument) {
        response = await updateDocument({
          documentId: selectedDocument.id,
          title: data.title,
          imageUrl: data.imageUrl || "",
          file: data.file,
          fileType: data.fileType,
        });
      } else {
        response = await createDocument(data);
      }

      const { title, message } = handleBackendSuccess(
        response,
        "Documento salvo com sucesso!"
      );
      notifySuccess({ title, description: message });
      if (data.file && response.data?.imageUrl) offerDocument(response.data);

      await fetchDocuments({ proposalId });
      setSelectedDocument(undefined);
      onCancelCreate();
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao salvar documento." });
    }
  };

  const handleUpdate = async (
    data: CreateDocumentDTO & { documentId: string }
  ) => {
    try {
      const response = await updateDocument({
        documentId: data.documentId,
        title: data.title,
        imageUrl: data.imageUrl || "",
        file: data.file,
        fileType: data.fileType,
      });

      const { title, message } = handleBackendSuccess(
        response,
        "Documento atualizado com sucesso!"
      );
      notifySuccess({ title, description: message });
      if (data.file && response.data?.imageUrl) offerDocument(response.data);

      await fetchDocuments({ proposalId });
      setSelectedDocument(undefined);
      onCancelCreate();
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao atualizar documento." });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDocument(id);
      await fetchDocuments({ proposalId });
      setSelectedDocument(undefined);
      onCancelCreate();
      notifySuccess({
        title: "Sucesso",
        description: "Documento excluído com sucesso!",
      });
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao excluir documento. Tente novamente mais tarde." });
    }
  };

  const showForm = isCreating || !!selectedDocument;

  return (
    <div className="animate-fade-in">
      {listError && !showForm && <div role="status" className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span>Arquivo salvo. Não foi possível atualizar a lista.</span>
        <button className="text-primary underline" type="button" onClick={() => void fetchDocuments({ proposalId })}>Atualizar lista</button>
      </div>}
      {isLoading ? (
        <DocumentListSkeleton />
      ) : (
        <AnimatedFormSwitcher
          showForm={showForm}
          list={
            <DocumentList
              documents={documents}
              onCreateClick={onCreateClick}
              onEditClick={setSelectedDocument}
              onDeleteDocument={(document) => handleDelete(document.id)}
              onArchive={archive.canArchive ? offerDocument : undefined}
            />
          }
          form={
            <DocumentForm
              document={selectedDocument}
              proposalId={proposalId}
              onSubmit={handleSubmit}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              onCancel={onCancelCreate}
            />
          }
        />
      )}
      {archive.dialog}
    </div>
  );
}
