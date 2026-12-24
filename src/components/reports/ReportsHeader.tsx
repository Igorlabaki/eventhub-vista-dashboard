import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MonthYearNavigator } from "@/components/proposal/MonthYearNavigator";
import type { ReactNode } from "react";

interface ReportsHeaderProps<T extends string> {
  activeTab: T;
  onTabChange: (tab: T) => void;
  selectedYear: string;
  selectedMonth: number | null;
  onYearChange: (year: string) => void;
  onMonthChange: (month: number) => void;
  onSelectAnnual: () => void;
  options?: readonly { value: T; label: string }[];
  showTeam?: boolean;
  minimumYear?: number;
  maximumYear?: number;
  minimumMonth?: number;
  periodNote?: ReactNode;
  panelId?: string;
  tabId?: (tab: T) => string;
  exportAction?: ReactNode;
}

const spaceTabs = [
  { value: "orcamentos", label: "ORÇAMENTOS" },
  { value: "evento", label: "EVENTO" },
  { value: "analise-comercial", label: "ANÁLISE COMERCIAL" },
  { value: "balanco", label: "FINANCEIRO" },
  { value: "simuladores", label: "SIMULADORES" },
];

const shortMonthNames = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export function ReportsHeader<T extends string = string>({
  activeTab,
  onTabChange,
  selectedYear,
  selectedMonth,
  onYearChange,
  onMonthChange,
  onSelectAnnual,
  options,
  showTeam,
  minimumYear,
  maximumYear,
  minimumMonth,
  periodNote,
  panelId,
  tabId,
  exportAction,
}: ReportsHeaderProps<T>) {
  const tabs = options ?? (showTeam ? [...spaceTabs, { value: "equipe", label: "EQUIPE" }] : spaceTabs) as { value: T; label: string }[];
  const compactTabs = Boolean(options) || tabs.length > 3;
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs value={activeTab} onValueChange={(value) => {
        const next = tabs.find((tab) => tab.value === value);
        if (next) onTabChange(next.value);
      }}>
        <TabsList className={`bg-white/80 shadow-sm rounded-lg flex gap-1 w-fit ${compactTabs ? "max-w-full" : ""}`}>
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              {...(tabId ? { id: tabId(tab.value), "aria-controls": panelId } : {})}
              className={`${options ? "px-2 text-xs sm:px-4 sm:text-sm" : compactTabs ? "px-1.5 text-[10px] sm:px-4 sm:text-sm" : "px-4 text-sm"} py-2 w-full font-semibold transition-all duration-200 ${
                activeTab === tab.value
                  ? "scale-105 bg-violet-100 text-violet-700 shadow border-b-4 border-violet-500"
                  : "border-b-4 border-transparent"
              }`}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {exportAction}
      </div>
      <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
        <MonthYearNavigator
          selectedYear={Number(selectedYear)}
          selectedMonth={selectedMonth === null ? -1 : selectedMonth - 1}
          monthNames={shortMonthNames}
          onYearChange={(year) => onYearChange(String(year))}
          onMonthChange={(monthIndex) => onMonthChange(monthIndex + 1)}
          onSelectAll={onSelectAnnual}
          allSelected={selectedMonth === null}
          minimumYear={minimumYear}
          maximumYear={maximumYear}
          minimumMonth={minimumMonth}
          className="mb-0"
        />
        {periodNote}
      </div>
    </div>
  );
}
