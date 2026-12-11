import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MonthYearNavigator } from "@/components/proposal/MonthYearNavigator";

interface ReportsHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  selectedYear: string;
  selectedMonth: number | null;
  onYearChange: (year: string) => void;
  onMonthChange: (month: number) => void;
  onSelectAnnual: () => void;
}

const tabs = [
  { value: "orcamentos", label: "ORÇAMENTOS" },
  { value: "evento", label: "EVENTO" },
  { value: "balanco", label: "FINANCEIRO" },
];

const shortMonthNames = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export function ReportsHeader({
  activeTab,
  onTabChange,
  selectedYear,
  selectedMonth,
  onYearChange,
  onMonthChange,
  onSelectAnnual,
}: ReportsHeaderProps) {
  return (
    <div className="mb-6 space-y-4">
      <Tabs value={activeTab} onValueChange={onTabChange}>
        <TabsList className="bg-white/80 shadow-sm rounded-lg flex gap-1 w-fit">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={`px-4 py-2 w-full text-sm font-semibold transition-all duration-200 ${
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
      <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
        <MonthYearNavigator
          selectedYear={Number(selectedYear)}
          selectedMonth={selectedMonth === null ? -1 : selectedMonth - 1}
          monthNames={shortMonthNames}
          onYearChange={(year) => onYearChange(String(year))}
          onMonthChange={(monthIndex) => onMonthChange(monthIndex + 1)}
          onSelectAll={onSelectAnnual}
          allSelected={selectedMonth === null}
          className="mb-0"
        />
      </div>
    </div>
  );
}
