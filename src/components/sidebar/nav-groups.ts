import { compareNavLabels } from "./nav-label-width";
import type { SectionedNavSection } from "./SectionedNav";

export function orderSections(sections: SectionedNavSection[]) {
  return sections.map((section) => {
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
}

function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function matchingGroups(groups: SectionedNavSection[], query: string) {
  const term = normalized(query);
  return groups.map(group => ({
    ...group,
    items: group.items.filter(item => !item.disabled && normalized(item.title).includes(term)),
  })).filter(group => group.items.length > 0);
}
