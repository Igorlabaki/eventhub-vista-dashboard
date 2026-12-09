import { useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ExpenseHeader } from "@/components/expense/expense-header";
import { ExpenseForm } from "@/components/expense/expense-form";
import { ExpenseList } from "@/components/expense/expense-list";
import { Expense, CreateExpenseParams, ExpenseType, ExpenseCategory, CreateExpenseDTO, UpdateExpenseDTO } from "@/types/expense";
import { useExpenseStore } from "@/store/expenseStore";
import { showSuccessToast } from "@/components/ui/success-toast";
import { useToast } from "@/hooks/use-toast";
import { handleBackendSuccess, handleBackendError } from "@/lib/error-handler";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { ExpenseListSkeleton } from "@/components/expense/expense-list-skeleton";
import { useVenueStore } from "@/store/venueStore";
import { parseCurrencyStringToNumber } from "@/utils/currency";
import { ExpenseFormValues } from "@/components/expense/expense-form";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import AccessDenied from "@/components/accessDenied";

// Tipo correto para payload do backend
type ExpensePayload = {
  name: string;
  description?: string;
  amount: number;
  paymentDate?: string;
  type: ExpenseType;
  category: ExpenseCategory;
  recurring: boolean;
  venueId: string;
};

export default function VenueExpenses() {
  const { id: venueId } = useParams<{ id: string }>();
  const { selectedVenue } = useVenueStore();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("recorrentes");
  const { expenses, isLoading, fetchExpenses, createExpense, updateExpense } = useExpenseStore();
  const [isCreatingExpense, setIsCreatingExpense] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  useEffect(() => {
    if (selectedVenue.id) {
      fetchExpenses(selectedVenue.id);
    }
  }, [selectedVenue.id, fetchExpenses]);

  const [params,setParams] = useSearchParams();
  const permission = useUserVenuePermissionStore(s=>s.currentUserVenuePermission);
  const target = expenses.find(e=>e.id===params.get("expense") && e.venueId===venueId);
  useEffect(()=>{
    if(!target)return;
    setActiveTab(target.recurring?"recorrentes":"esporadicas");
    if(permission?.permissions.includes("EDIT_VENUE_EXPENSES")){
      setSelectedExpense(target);
      setParams({}, {replace:true});
    }
  },[target,permission,setParams]);

  const handleCreateExpense = () => {
    setIsCreatingExpense(true);
  };

  // Função que recebe os dados do form, converte amount e chama o backend
  const handleExpenseFormSubmit = async (payload: CreateExpenseDTO) => {
    try {
      let response;
      if (selectedExpense) {
        response = await updateExpense(selectedExpense.id, payload as UpdateExpenseDTO);
        const { title, message } = handleBackendSuccess(response, "Despesa atualizada com sucesso!");
        showSuccessToast({
          title,
          description: message
        });
      } else {
        response = await createExpense(payload);
        const { title, message } = handleBackendSuccess(response, "Despesa criada com sucesso!");
        showSuccessToast({
          title,
          description: message
        });
      }
      setSelectedExpense(null);
      setIsCreatingExpense(false);
    } catch (error: unknown) {
      const { title, message } = handleBackendError(error, "Erro ao salvar despesa. Tente novamente mais tarde.");
      toast({
        title,
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleExpenseClick = (expense: Expense) => {
    setSelectedExpense(expense);
  };

  const filteredExpenses = expenses.filter(expense => {
    if(expense.venueId!==venueId || (target && target.id!==expense.id))return false;
    if (activeTab === "recorrentes") {
      return expense.recurring;
    } else {
      return !expense.recurring;
    }
  });

  const showForm = isCreatingExpense || !!selectedExpense;

  return (
    <DashboardLayout title="Despesas" subtitle="Gerencie as despesas do seu estabelecimento">
      {selectedExpense?.task && <Link className="mb-3 block text-sm text-primary hover:underline" to={`/venue/${venueId}/tasks?task=${selectedExpense.task.id}`}>Voltar à tarefa · {selectedExpense.task.title}</Link>}
      {target&&<button className="mb-3 text-sm text-primary" onClick={()=>setParams({})}>Mostrar todas as despesas</button>}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <ExpenseHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onActionClick={handleCreateExpense}
          isFormOpen={showForm}
        />

        <div className="animate-fade-in">
          {isLoading ? (
            <ExpenseListSkeleton />
          ) : (
            <AnimatedFormSwitcher
              showForm={showForm}
              list={
                <ExpenseList
                  expenses={filteredExpenses}
                  onCreateClick={handleCreateExpense}
                  onEditClick={handleExpenseClick}
                  venueId={venueId || ""}
                />
              }
              form={
                <ExpenseForm
                  expense={selectedExpense}
                  onSubmit={handleExpenseFormSubmit}
                  onCancel={() => {
                    setSelectedExpense(null);
                    setIsCreatingExpense(false);
                  }}
                  venueId={venueId || ""}
                />
              }
            />
          )}
        </div>
      </Tabs>
    </DashboardLayout>
  );
} 