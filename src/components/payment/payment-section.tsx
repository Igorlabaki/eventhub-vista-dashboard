import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useArchiveOffer } from "@/components/documentation/useArchiveOffer";
import { Payment, PaymentMethod } from "@/types/payment";
import { PaymentList } from "./payment-list";
import { PaymentListSkeleton } from "./payment-list-skeleton";
import { PaymentForm } from "./payment-form";
import { usePaymentStore } from "@/store/paymentStore";
import { useProposalStore } from "@/store/proposalStore";
import { useToast } from "@/hooks/use-toast";
import { handleBackendSuccess, handleBackendError } from "@/lib/error-handler";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { useUser } from "@/hooks/user/queries/byId";
import { CreatePaymentWithFileDTO } from "@/services/payment.service";
import { useEffect } from "react";

interface PaymentSectionProps {
  proposalId: string;
  venueId: string;
  isCreating: boolean;
  selectedPayment: Payment | null | undefined;
  setSelectedPayment: (payment: Payment | null | undefined) => void;
  onCreateClick: () => void;
  onCancelCreate: () => void;
  totalAmount: number;
}

export function PaymentSection({
  proposalId,
  venueId,
  isCreating,
  selectedPayment,
  setSelectedPayment,
  onCreateClick,
  onCancelCreate,
  totalAmount,
}: PaymentSectionProps) {
  const {
    createPayment,
    updatePayment,
    deletePayment,
    payments,
    isLoading,
    fetchPayments,
  } = usePaymentStore();
  const { toast } = useToast();
  const { data: user, isLoading: isUserLoading } = useUser();

  // Carregar pagamentos quando o componente montar ou proposalId mudar
  useEffect(() => {
    fetchPayments({ proposalId, venueId });
  }, [proposalId, venueId, fetchPayments]);

  // Calcular total já pago
  const totalPaid = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const archive = useArchiveOffer(venueId);
  const listError = usePaymentStore((state) => state.error);
  function offerReceipt(payment: Payment) {
    archive.show({
      origin: "Comprovante salvo no pagamento.",
      sources: [{ kind: "PAYMENT_RECEIPT", id: payment.id, version: payment.documentationVersion, restricted: true }],
    });
  }

  if (!user || isUserLoading) {
    return <PaymentListSkeleton />;
  }

  const handleSubmit = async (data: CreatePaymentWithFileDTO) => {
    try {
      let response;
      if (selectedPayment) {
        response = await updatePayment({
          userId: user.id,
          username: user.username,
          paymentId: selectedPayment.id,
          proposalId,
          amount: data.amount,
          paymentDate: data.paymentDate,
          paymentMethod: data.paymentMethod,
          file: data.file,
        });
      } else {
        response = await createPayment(data);
      }

      const { title, message } = handleBackendSuccess(
        response,
        "Pagamento salvo com sucesso!"
      );
      notifySuccess({ title, description: message });
      if (response.data?.documentationMirrorPending) {
        notifySuccess({ title: "Pagamento salvo.", description: "O comprovante ficou no pagamento. A cópia em Documentos ainda não foi confirmada." });
      }
      if (data.file && response.data?.imageUrl) offerReceipt(response.data);

      await fetchPayments({ proposalId, venueId });
      setSelectedPayment(undefined);
      onCancelCreate();
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao salvar pagamento." });
    }
  };

  const handleUpdate = async (
    data: CreatePaymentWithFileDTO & { paymentId: string }
  ) => {
    try {
      const response = await updatePayment({
        userId: user.id,
        username: user.username,
        paymentId: data.paymentId,
        proposalId,
        amount: data.amount,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        file: data.file,
      });

      const { title, message } = handleBackendSuccess(
        response,
        "Pagamento atualizado com sucesso!"
      );
      notifySuccess({ title, description: message });
      if (response.data?.documentationMirrorPending) {
        notifySuccess({ title: "Pagamento salvo.", description: "O comprovante ficou no pagamento. A cópia em Documentos ainda não foi confirmada." });
      }
      if (data.file && response.data?.imageUrl) offerReceipt(response.data);

      await fetchPayments({ proposalId, venueId });
      setSelectedPayment(undefined);
      onCancelCreate();
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao atualizar pagamento." });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePayment(id);
      await fetchPayments({ proposalId, venueId });
      setSelectedPayment(undefined);
      onCancelCreate();
      notifySuccess({
        title: "Sucesso",
        description: "Pagamento excluído com sucesso!",
      });
    } catch (error: unknown) {
      notifyError(error, { fallback: "Erro ao excluir pagamento. Tente novamente mais tarde." });
    }
  };

  const showForm = isCreating || !!selectedPayment;

  return (
    <div className="animate-fade-in">
      {listError && !showForm && <div role="status" className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span>Arquivo salvo. Não foi possível atualizar a lista.</span>
        <button className="text-primary underline" type="button" onClick={() => void fetchPayments({ proposalId, venueId })}>Atualizar lista</button>
      </div>}
      {isLoading ? (
        <PaymentListSkeleton />
      ) : (
        <AnimatedFormSwitcher
          showForm={showForm}
          list={
            <PaymentList
              payments={payments}
              onCreateClick={onCreateClick}
              onEditClick={setSelectedPayment}
              onDeletePayment={(payment) => handleDelete(payment.id)}
              onArchive={archive.canArchive ? offerReceipt : undefined}
            />
          }
          form={
            <PaymentForm
              payment={selectedPayment}
              proposalId={proposalId}
              venueId={venueId}
              userId={user.id}
              username={user.username}
              onSubmit={handleSubmit}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              onCancel={onCancelCreate}
              totalPaid={totalPaid}
              totalAmount={totalAmount}
            />
          }
        />
      )}
      {archive.dialog}
    </div>
  );
}
