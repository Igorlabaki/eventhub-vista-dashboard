import { ExpenseCategory } from "@/types/expense";

export const expenseCategoryOptions = [
  { value: ExpenseCategory.TAX, display: "Imposto" },
  { value: ExpenseCategory.INVESTMENT, display: "Investimento" },
  { value: ExpenseCategory.MAINTENANCE, display: "Manutenção" },
  { value: ExpenseCategory.ADVERTISING, display: "Publicidade" },
];
