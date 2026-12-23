export type ServicePricingType = "FIXED" | "PER_HOUR" | "PER_PERSON";
export type ServiceArtwork = { id: string; mimeType: "image/webp" | "application/pdf"; caption: string; isPublic: boolean };
export type ServiceAddOn = {
    name: string;
    pricingType: "FIXED" | "PER_PERSON";
    unitPriceCents: number;
    quantity: number;
};

export type ServiceMenuItem = {
    id?: string;
    name: string;
    description?: string;
    photoArtworkId?: string;
};

export type ServiceMenu = Array<{
    id?: string;
    name: string;
    items: ServiceMenuItem[];
}>;

export interface Service {
    id: string;
    version?: string;
    name: string;
    price: number;
    pricingType?: ServicePricingType;
    description?: string | null;
    imageUrl?: string | null;
    photoId?: string | null;
    menu?: ServiceMenu | null;
    gallery?: ServiceArtwork[] | null;
    venueId: string;
    contractedCount?: number;
    createdAt: Date;
    updatedAt: Date;
    rpaRequired: boolean,
    rpaMinPeople?: number,
    warnWhenTeamMissing?: boolean;
}

export interface CreateServiceDTO {
    name: string;
    price: number;
    venueId: string;
    pricingType?: ServicePricingType;
    description?: string | null;
    menu?: ServiceMenu;
    gallery?: ServiceArtwork[];
    file?: File;
    photoId?: string;
    rpaRequired?: boolean;
    warnWhenTeamMissing?: boolean;
    rpaMinPeople?: number | null;
}

export interface UpdateServiceDTO {
    serviceId: string;
    expectedVersion?: string;
    file?: File;
    data: {
        name?: string;
        price?: number;
        pricingType?: ServicePricingType;
        description?: string | null;
        menu?: ServiceMenu;
        gallery?: ServiceArtwork[];
        removeImage?: boolean;
        warnWhenTeamMissing?: boolean;
        photoId?: string;
        rpaRequired?: boolean;
        rpaMinPeople?: number | null;
    };
}

export interface ServiceByIdResponse {
    success: true,
    message: string,
    data: {
        service: Service
    },
    count: number,
    type: string
}

export interface ServiceListResponse {
    success: true,
    message: string,
    data: {
        serviceList: Service[]
    },
    count: number,
    type: string
}

export interface ServiceCreateResponse {
    success: true,
    message: string,
    data: Service,
    count: number,
    type: string
}

export interface ServiceDeleteResponse {
    success: true,
    message: string,
    data: Service,
    count: number,
    type: string
}

export interface ServiceUpdateResponse {
    success: true,
    message: string,
    data: Service,
    count: number,
    type: string
}
