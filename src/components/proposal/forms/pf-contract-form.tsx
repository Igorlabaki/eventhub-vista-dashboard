import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { SelectTrigger } from '@/components/ui/select'
import { FormMessage } from '@/components/ui/form'
import { FormControl } from '@/components/ui/form'
import { FormField, FormLabel } from '@/components/ui/form'
import { FormItem } from '@/components/ui/form'
import { FormLayout } from '@/components/ui/form-layout'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { useContractStore } from '@/store/contractStore'
import { useOwnerStore } from '@/store/ownerStore'
import { useProposalStore } from '@/store/proposalStore'
import { useVenueStore } from '@/store/venueStore'
import React, { useState } from 'react'
import { handleBackendSuccess, handleBackendError } from "@/lib/error-handler";
import { useForm } from 'react-hook-form'
import { Select } from '@/components/ui/select'
import InputMask from 'react-input-mask';
import { AddressFields } from '@/components/address/AddressFields';
import { cepDigits, normalizeUf } from '@/lib/cep-lookup';
import { generateContractPdf } from './ContractPdfGenerator'
import { useContractArchive } from "@/components/documentation/useContractArchive";
import { requiredProposalEmail } from './required-proposal-email'
import { ownerDisplayName } from '@/lib/owner-document'

function formatCurrencyInput(value: string): string {
  const numbers = value.replace(/\D/g, '');
  if (!numbers) return '';
  const amount = Number(numbers) / 100;
  return `R$ ${amount.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function PFContractForm() {
    const { ownersByVenueId, fetchOwnersByVenueId, isLoading: isLoadingOwners } = useOwnerStore();
    const { venueContracts, fetchVenueContracts, isLoading: isLoadingContracts } = useContractStore();
    const { toast } = useToast();
    const { currentProposal, updateProposalPersonalInfo } = useProposalStore();
    const { selectedVenue } = useVenueStore();
    const archive = useContractArchive(selectedVenue?.id, currentProposal?.id, "PF");

    const onSubmit = async (values) => {
        const emailResult = requiredProposalEmail(values.email);
        if (emailResult.ok === false) {
          form.setError("email", { type: "manual", message: emailResult.message });
          return;
        }
        try {
          const dataToUpdate = {
            proposalId: currentProposal?.id,
            data: {
              email: emailResult.email,
              completeClientName: values.completeClientName,
              cpf: values.cpf,
              rg: values.rg,
              street: values.street,
              streetNumber: values.streetNumber,
              neighborhood: values.neighborhood,
              adressComplement: values.adressComplement,
              cep: cepDigits(values.cep),
              city: values.city,
              state: normalizeUf(values.state)
            }
          };
    
          const response = await updateProposalPersonalInfo(dataToUpdate);
          const { title, message } = handleBackendSuccess(response, "Dados pessoais atualizados com sucesso!");
          notifySuccess({
            title,
            description: message
          });
        } catch (error: unknown) {
          notifyError(error, { fallback: "Erro ao atualizar dados pessoais. Tente novamente mais tarde." });
        }
      };

      const isFormUnchanged = () => {
        if (!currentProposal) return false;
    
        const formValues = form.getValues();
        return (
          formValues.completeClientName === currentProposal.completeClientName &&
          formValues.cpf === currentProposal.cpf &&
          formValues.rg === currentProposal.rg &&
          formValues.street === currentProposal.street &&
          formValues.streetNumber === currentProposal.streetNumber &&
          formValues.adressComplement === currentProposal.adressComplement &&
          formValues.neighborhood === currentProposal.neighborhood &&
          formValues.cep === currentProposal.cep &&
          formValues.city === currentProposal.city &&
          formValues.state === currentProposal.state &&
          formValues.email === (currentProposal.email || "")
        );
      };

      const form = useForm({
        defaultValues: {
          completeClientName: currentProposal?.completeClientName || "",
          cpf: currentProposal?.cpf || "",
          rg: currentProposal?.rg || "",
          street: currentProposal?.street || "",
          streetNumber: currentProposal?.streetNumber || "",
          neighborhood: currentProposal?.neighborhood || "",
          adressComplement: currentProposal?.adressComplement || "",
          cep: currentProposal?.cep || "",
          city: currentProposal?.city || "São Paulo",
          state: currentProposal?.state || "SP",
          email: currentProposal?.email || "",
          paymentMethod: "vista",
          paymentInfo: {
            signalAmount: currentProposal?.totalAmount
              ? String(Math.round((currentProposal.totalAmount / 2) * 100) / 100)
              : "",
            numberPayments: "2",
            dueDate: "5",
          },
          ownerId: "",
          contractId: "",
        },
      });
    
    // Atualiza o valor do sinal automaticamente ao mudar o número de parcelas
    React.useEffect(() => {
      const numberPayments = Number(form.watch('paymentInfo.numberPayments'));
      const total = Number(currentProposal?.totalAmount) || 0;
      if (numberPayments && total) {
        const newSignal = total / numberPayments;
        form.setValue('paymentInfo.signalAmount', String(Math.round(newSignal * 100) / 100));
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.watch('paymentInfo.numberPayments')]);
    
    const isFormComplete = () => {
        const values = form.getValues();
        return (
          values.completeClientName &&
          requiredProposalEmail(values.email).ok &&
          values.cpf &&
          values.street &&
          values.streetNumber &&
          values.neighborhood &&
          values.cep &&
          values.city &&
          values.state &&
          values.paymentMethod &&
          values.ownerId &&
          values.contractId &&
          (values.paymentMethod === "vista" || 
            (values.paymentMethod === "parcelado" && 
             values.paymentInfo.signalAmount &&
             values.paymentInfo.numberPayments &&
             values.paymentInfo.dueDate))
        );
      };
   
  return (
    <FormLayout
            title="Pessoa Física"
            onSubmit={onSubmit}
            form={form}
            submitLabel="Salvar Alterações"
            customSubmitButton={
              <div className="flex gap-4">
                <button
                  type="submit"
                  disabled={isFormUnchanged()}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
                >
                  Salvar Alterações
                </button>
                <button
                  type="button"
                  onClick={() => generateContractPdf({
                    contract: venueContracts.find(contract => contract.id === form.getValues().contractId),
                    owner: ownersByVenueId.find(owner => owner.id === form.getValues().ownerId),
                    currentProposal,
                    selectedVenue,
                    onGenerated: archive.onGenerated,
                    formValues: form.getValues(),
                    toast: (args) => {
                      const description = typeof args.description === "string" ? args.description : undefined;
                      if (args.variant === "destructive") {
                        notifyError(undefined, { title: typeof args.title === "string" ? args.title : undefined, fallback: description ?? "Não foi possível gerar o contrato. Tente novamente." });
                        return;
                      }
                      notifySuccess({ title: typeof args.title === "string" ? args.title : undefined, description: description ?? "Contrato gerado." });
                    },
                    paymentInfo: {
                      amount: currentProposal?.totalAmount || 0,
                      dueDate: form.getValues().paymentInfo.dueDate,
                      paymentMethod: form.getValues().paymentMethod,
                      paymentValue: String(Math.round((currentProposal?.totalAmount / Number(form.getValues().paymentInfo.numberPayments)) * 100) / 100),
                      numberPayments: form.getValues().paymentInfo.numberPayments,
                      signalAmount: form.getValues().paymentInfo.signalAmount,
                      perPersonPrice: String(Math.round((currentProposal?.totalAmount / currentProposal?.guestNumber) * 100) / 100),
                    }
                  })}
                  disabled={!isFormComplete()}
                  className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-green-600 text-white hover:bg-green-700 h-10 px-4 py-2"
                >
                  Gerar Contrato
                </button>
              </div>
            }
          >
            <FormField
              control={form.control}
              name="completeClientName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Completo</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="email@cliente.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="cpf"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>CPF</FormLabel>
                  <FormControl>
                    <InputMask  
                      mask="999.999.999-99"
                      placeholder="Digite o CPF"
                      value={field.value}
                      onChange={field.onChange}
                    >
                      {(inputProps) => <Input {...inputProps} />}
                    </InputMask>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="rg"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>RG</FormLabel>
                  <FormControl>
                    <InputMask
                      mask="99.999.999-9"
                      placeholder="Digite o RG"
                      value={field.value}
                      onChange={field.onChange}
                    >
                      {(inputProps) => <Input {...inputProps} />}
                    </InputMask>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <AddressFields
              variant="panel"
              names={{
                cep: "cep",
                street: "street",
                streetNumber: "streetNumber",
                complement: "adressComplement",
                neighborhood: "neighborhood",
                city: "city",
                state: "state",
              }}
            />

            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Método de Pagamento</FormLabel>
                  <div className="flex gap-4 mt-2">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        checked={field.value === "vista"}
                        onChange={() => field.onChange("vista")}
                        className="mr-2"
                      />
                      <span>A vista</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        checked={field.value === "parcelado"}
                        onChange={() => field.onChange("parcelado")}
                        className="mr-2"
                      />
                      <span>Parcelado</span>
                    </label>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.watch("paymentMethod") === "parcelado" && (
              <>
                <FormField
                  control={form.control}
                  name="paymentInfo.signalAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor do Sinal</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="paymentInfo.numberPayments"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número de Parcelas</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="paymentInfo.dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dia do Limite para Pagamento</FormLabel>
                      <FormControl>
                        <Input {...field} maxLength={2} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}

            <FormField
              control={form.control}
              name="ownerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Proprietário</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={isLoadingOwners}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um proprietário" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent  >
                      {ownersByVenueId?.map((owner) => (
                        <SelectItem key={owner.id} value={owner.id}>
                          {ownerDisplayName(owner)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="contractId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contrato</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={isLoadingContracts}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um contrato" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {venueContracts?.map((contract) => (
                        <SelectItem key={contract.id} value={contract.id}>
                          {contract.name || `Contrato ${contract.id}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {archive.canReopen && <div className="space-y-1">
              <button type="button" className="text-sm text-primary hover:underline" onClick={archive.reopen}>
                Adicionar à Documentação
              </button>
              <p className="text-xs text-muted-foreground">{archive.leaveHint}</p>
            </div>}
            {archive.dialog}
          </FormLayout>
  )
}
