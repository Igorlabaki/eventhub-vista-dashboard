export type CommercialBlocks = {
  menu: boolean;
  gallery: boolean;
  addOns: boolean;
  attendance: boolean;
};

function sections(value: unknown) {
  return Array.isArray(value) && value.length > 0;
}

export function serviceCommercialBlocks(
  line: { menu?: unknown; gallery?: unknown; addOns?: unknown; pricingType?: string | null },
  catalog?: { menu?: unknown; gallery?: unknown } | null,
): CommercialBlocks {
  return {
    menu: sections(line.menu) || sections(catalog?.menu),
    gallery: sections(line.gallery) || sections(catalog?.gallery),
    addOns: sections(line.addOns),
    attendance: line.pricingType === "PER_PERSON",
  };
}
