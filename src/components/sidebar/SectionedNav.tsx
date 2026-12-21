import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { notificationBadgeLabel } from "./notification-nav-badge";
import { compareNavLabels } from "./nav-label-width";
import {
  itemsWhenCollapsed,
  type CollapsedNavMode,
  type PresentedNavItem,
  type SidebarDialog,
} from "./sidebar-nav-model";

export interface SectionedNavSection {
  id: string;
  title: string;
  alwaysOpen: boolean;
  items: PresentedNavItem[];
}

interface SectionedNavProps {
  heading?: string;
  sections: SectionedNavSection[];
  settings?: PresentedNavItem | null;
  isCollapsed: boolean;
  collapsedMode: CollapsedNavMode;
  isActive: (href: string) => boolean;
  onNavigate: () => void;
  onDialog?: (dialog: SidebarDialog) => void;
}

export function SectionedNav({
  heading,
  sections,
  settings,
  isCollapsed,
  collapsedMode,
  isActive,
  onNavigate,
  onDialog,
}: SectionedNavProps) {
  const orderedSections = sections.map((section) => {
    const items = [...section.items].sort((left, right) =>
      Number(Boolean(left.pinToEnd)) - Number(Boolean(right.pinToEnd)) || compareNavLabels(left.title, right.title),
    );
    for (const item of section.items) {
      if (!item.afterTitle || !items.some(({ title }) => title === item.afterTitle)) continue;
      items.splice(items.indexOf(item), 1);
      const anchor = items.findIndex(({ title }) => title === item.afterTitle);
      items.splice(anchor + 1, 0, item);
    }
    return { ...section, items };
  });
  const collapsedItems = itemsWhenCollapsed(orderedSections, collapsedMode);

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-3">
      {heading && !isCollapsed && (
        <div
          data-nav-heading="true"
          className="px-3 pb-2 text-sm font-semibold normal-case tracking-normal text-gray-900"
        >
          {heading}
        </div>
      )}

      <div
        data-nav-scroll="true"
        className={cn(
          "scrollbar-eventhub min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain",
          !isCollapsed && "[scrollbar-gutter:stable]",
        )}
      >
        {isCollapsed
          ? collapsedItems.map((item) => (
              <NavItemLink
                key={item.href}
                item={item}
                active={item.external || item.dialog ? false : isActive(item.href)}
                isCollapsed
                onNavigate={onNavigate}
                onDialog={onDialog}
              />
            ))
          : orderedSections.map((section) => (
              <div key={section.id} data-nav-section={section.id} data-state="open">
                <div className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {section.title}
                </div>
                {section.items.map((item) => (
                  <NavItemLink
                    key={item.href}
                    item={item}
                    active={item.external || item.dialog ? false : isActive(item.href)}
                    isCollapsed={false}
                    onNavigate={onNavigate}
                    onDialog={onDialog}
                  />
                ))}
              </div>
            ))}
      </div>

      {settings && (
        <div className="mt-1 shrink-0 border-t pt-1" data-nav-settings="true">
          <NavItemLink
            item={settings}
            active={settings.external || settings.dialog ? false : isActive(settings.href)}
            isCollapsed={isCollapsed}
            onNavigate={onNavigate}
            onDialog={onDialog}
          />
        </div>
      )}
    </div>
  );
}

function NavItemLink({
  item,
  active,
  isCollapsed,
  onNavigate,
  onDialog,
}: {
  item: PresentedNavItem;
  active: boolean;
  isCollapsed: boolean;
  onNavigate: () => void;
  onDialog?: (dialog: SidebarDialog) => void;
}) {
  const Icon = item.icon;
  const badge = item.badge && item.badge > 0 ? item.badge : 0;
  const badgeText = badge > 0 ? notificationBadgeLabel(badge) : "";
  const accessibleName = badge
    ? `${item.title}, ${badge > 99 ? "mais de 99" : badge} ${item.badgeDescription ?? (item.title === "Tarefas" ? "abertas" : "não lidas")}`
    : isCollapsed
      ? item.title
      : undefined;
  const className = cn(
    "mt-1 flex w-full items-center rounded-md px-3 py-2 text-sm font-medium hover:bg-eventhub-tertiary/20 hover:text-eventhub-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-eventhub-primary",
    !item.external && !item.dialog && active ? "bg-eventhub-tertiary/30 text-eventhub-primary" : "text-gray-700",
  );
  const pendingMark = item.pending ? (
    <span data-preparation-pending="true" className="ml-2 inline-block h-2 w-2 shrink-0 rounded-full bg-red-600" aria-label="pendente" />
  ) : null;
  const badgeMark = badge > 0 && (
    <span
      data-nav-badge="true"
      className={cn(
        "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-none text-white",
        isCollapsed ? "absolute -right-2 -top-2" : "ml-auto",
      )}
    >
      {badgeText}
    </span>
  );
  const content = (
    <>
      <span className="relative mr-2 inline-flex shrink-0">
        <Icon className="h-5 w-5" />
        {isCollapsed && pendingMark}
        {isCollapsed && badgeMark}
      </span>
      {!isCollapsed && <span className="min-w-0 truncate">{item.title}</span>}
      {!isCollapsed && pendingMark}
      {!isCollapsed && badgeMark}
    </>
  );

  if (item.disabled) {
    return (
      <div data-nav-disabled="true" className="mt-1 flex items-center px-3 py-2 text-sm text-gray-500" title={item.title}>
        <Icon className="mr-2 h-5 w-5 shrink-0" />
        {!isCollapsed && <span>{item.title}</span>}
      </div>
    );
  }

  if (item.dialog) {
    return (
      <button
        type="button"
        title={badge ? `${item.title} (${badgeText})` : item.title}
        aria-haspopup="dialog"
        aria-label={accessibleName}
        className={cn(className, "w-full text-left")}
        onClick={() => {
          onDialog?.(item.dialog!);
          onNavigate();
        }}
      >
        {content}
      </button>
    );
  }

  if (item.external) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        title={badge ? `${item.title} (${badgeText})` : item.title}
        aria-label={accessibleName}
        className={className}
        onClick={onNavigate}
      >
        {content}
      </a>
    );
  }

  return (
    <Link
      to={item.href}
      title={badge ? `${item.title} (${badgeText})` : item.title}
      aria-current={active ? "page" : undefined}
      aria-label={accessibleName}
      className={className}
      onClick={onNavigate}
    >
      {content}
    </Link>
  );
}
