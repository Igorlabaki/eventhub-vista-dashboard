import type { ReactNode } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { Form } from "@/components/ui/form";
import type { PublicListSurface } from "@/components/proposal/PublicVenueListShell";
import {
  publicActionClass,
  publicCardClass,
  publicColumnClass,
  publicDividerClass,
  publicEyebrowClass,
  publicLeadClass,
  publicTitleClass,
} from "@/components/proposal/public-list-pattern";

export function PublicContractFormCard<T extends FieldValues>({
  surface,
  title,
  lead,
  form,
  onSubmit,
  submitDisabled,
  submitting = false,
  children,
}: {
  surface: PublicListSurface;
  title: string;
  lead: string;
  form: UseFormReturn<T>;
  onSubmit: (values: T) => void | Promise<void>;
  submitDisabled: boolean;
  submitting?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={publicColumnClass}>
      <section className={publicCardClass} style={surface.cardStyle}>
        <p className={publicEyebrowClass}>Contrato</p>
        <h2 className={`${publicTitleClass} mt-2`}>{title}</h2>
        <p className={publicLeadClass}>{lead}</p>
        <div className={publicDividerClass} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>
            <div className="mt-5 flex justify-end border-t border-current/15 pt-5">
              <button type="submit" disabled={submitDisabled || submitting} className={publicActionClass}>
                {submitting ? "Salvando" : "Salvar Alterações"}
              </button>
            </div>
          </form>
        </Form>
      </section>
    </div>
  );
}
