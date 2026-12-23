import { ErrorFeedback } from "@/components/ui/error-feedback";
import { notifySuccess } from "@/lib/user-feedback";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { ProposalOptionConfirmation } from "@/components/proposal/PublishedProposalOptions";
import { ProposalEventCard } from "@/components/proposal/ProposalEventCard";
import { ProposalOptionList } from "@/components/proposal/ProposalOptionList";
import { ProposalOptionPollManager } from "@/components/proposal/ProposalOptionPollManager";
import { ProposalChoiceNotice } from "@/components/proposal/ProposalChoiceNotice";
import { proposalOptionsService, type OptionAdjustment, type OptionAdjustmentQuote, type PublishedOptions, type ReviewedOptionAdjustment } from "@/services/proposal-options.service";
import { AdjustPublishedOptionDialog } from "@/components/proposal/AdjustPublishedOptionDialog";
import { wallClockDateIso, wallClockTime } from "@/lib/wall-clock-datetime";
import { findPublishedOption, proposalWithPublishedOption } from "@/lib/published-proposal-option";
import { proposalKeyMatches, usePublicProposalKey } from "@/lib/proposal-public-url";
import { useProposalStore } from "@/store/proposalStore";
import { ArrowLeft, ArrowRight, Calendar, Check, CircleCheck, HelpCircle, MapPin } from "lucide-react";
import { FaFacebook, FaGlobe, FaInstagram, FaTiktok, FaWhatsapp } from "react-icons/fa";
import { PublicShareButton } from "@/components/venue/PublicShareButton";
import NotFound from "./NotFound";
import { Proposal } from "@/types/proposal";
import { eventDurationHours } from "@/lib/event-duration";
import { chosenHoursLabel, publicHourlyRate, quotedServiceAmount, quotedServiceDetail, sortProposalServicesByPricing } from "@/lib/service-price-label";
import { courtesyDetail } from "@/lib/service-courtesy";
import {
  proposalService,
  ProposalPresentation,
  PublicProposalServicesUpdate,
  PublicServiceChoice,
} from "@/services/proposal.service";
import { PhotoChoiceButton, PhotoGrip, usePublicPhotoEdit } from "@/components/proposal/public-photo-edit";
import { resolveTourVideo } from "@/lib/tour-video";
import { venueSocialIcons } from "@/lib/venue-social-icons";
import { EVENTHUB_TAB_TITLE, venueTabTitle } from "@/lib/venue-tab-title";
import { applyVenueTabIcon } from "@/lib/venue-tab-icon";
import { EventHubMark } from "@/components/EventHubMark";
import { hasServiceMenu, PublicServiceDetailDialog } from "@/components/proposal/forms/PublicServiceDetail";
import { ServiceArtworkGallery, ServiceMenuPhoto } from "@/components/service/ServiceArtworkGallery";
import { PublicServiceRevision } from "@/components/proposal/PublicServiceRevision";
import { hasAmenityDetail, stepIndex } from "@/lib/amenity-video";
import { RecalculateProposalDialog } from "@/components/proposal/RecalculateProposalDialog";
import { rentalPriceLabel, usesGuestPricing } from "@/lib/rental-pricing";
import { UpdateProposalServicesDialog } from "@/components/proposal/UpdateProposalServicesDialog";
import { discountBreakdown } from "@/lib/proposal-discount";
import { ProposalTourVideo } from "@/components/proposal/ProposalTourVideo";
import { ManageProposalButton } from "@/components/proposal/ManageProposalButton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function applyPublicServices(
  current: Proposal,
  data: PublicProposalServicesUpdate,
  serviceHours: { serviceId: string; hours: number }[] = [],
): Proposal {
  const previous = new Map((current.proposalServices || []).map((line) => [line.serviceId, line]));
  const hoursById = new Map(serviceHours.map((entry) => [entry.serviceId, entry.hours]));
  const proposalServices = data.proposalServices.map((line) => {
    const existing = previous.get(line.serviceId);
    const hours = hoursById.get(line.serviceId);
    const storedUnitPrice = typeof existing?.unitPrice === "number" ? existing.unitPrice : null;
    const hourFields = typeof hours === "number"
      ? {
          pricingType: "PER_HOUR" as const,
          quantity: hours,
          ...(storedUnitPrice != null
            ? { unitPrice: storedUnitPrice }
            : hours > 0 ? { unitPrice: (line.amount + (line.courtesyAmount ?? 0)) / hours } : {}),
        }
      : {};
    const courtesyFields = typeof line.courtesyQuantity === "number"
      ? { courtesyQuantity: line.courtesyQuantity }
      : {};
    const serviceFields = {
      name: line.service.name,
      rpaRequired: line.service.rpaRequired,
      rpaMinPeople: line.service.rpaMinPeople ?? undefined,
    };
    if (existing?.service) {
      return {
        ...existing,
        ...hourFields,
        ...courtesyFields,
        id: line.id,
        amount: line.amount,
        service: { ...existing.service, ...serviceFields },
      };
    }
    const now = new Date();
    return {
      id: line.id,
      proposalId: current.id,
      serviceId: line.serviceId,
      amount: line.amount,
      ...hourFields,
      ...courtesyFields,
      joinedAt: now,
      service: {
        id: line.serviceId,
        name: line.service.name,
        price: 0,
        venueId: current.venueId,
        createdAt: now,
        updatedAt: now,
        ...serviceFields,
      },
    };
  });
  return {
    ...current,
    totalAmount: data.totalAmount,
    discountPercent: data.discountPercent,
    discountAmount: data.discountAmount,
    proposalServices,
  };
}

function hourlyRatesForChoices(
  choices: PublicServiceChoice[],
  lines: Proposal["proposalServices"] | undefined,
  eventHours: number,
) {
  return Object.fromEntries(choices.flatMap((choice) => {
    const line = (lines || []).find((item) => item.serviceId === choice.id);
    const rate = publicHourlyRate({
      hourly: choice.hourly,
      amount: choice.amount,
      hours: choice.hours,
      eventHours,
      unitPrice: line?.unitPrice,
      catalogPrice: line?.service?.price,
    });
    return typeof rate === "number" ? [[choice.id, rate]] : [];
  }));
}

const actionButtonMotion =
  "transition-[transform,box-shadow,background-color] duration-200 ease-out active:translate-y-0 active:scale-[0.98] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-md";

const PUBLIC_LOADING_BACKGROUND = "#111315";
const PUBLIC_LOADING_TEXT = "#f7f7f5";
const MEDIA_READY_WAIT_MS = 8000;

function preloadImage(url: string) {
  return new Promise<void>((resolve) => {
    const img = new Image();
    const finish = () => resolve();
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(finish).catch(finish);
        return;
      }
      finish();
    };
    img.onerror = finish;
    img.src = url;
  });
}

function preloadFileVideo(url: string) {
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  video.style.position = "absolute";
  video.style.width = "0";
  video.style.height = "0";
  video.style.opacity = "0";
  video.style.pointerEvents = "none";
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    video.removeAttribute("src");
    video.load();
    video.remove();
  };
  const promise = new Promise<void>((resolve) => {
    const done = () => {
      finish();
      resolve();
    };
    video.addEventListener("canplay", done, { once: true });
    video.addEventListener("error", done, { once: true });
    document.body.appendChild(video);
    video.src = url;
  });
  return { promise, cancel: finish };
}

function preloadManrope() {
  if (typeof document === "undefined" || !document.fonts?.load) return Promise.resolve();
  return Promise.all(
    [400, 500, 700, 800].map((weight) =>
      document.fonts.load(`${weight} 16px Manrope`).catch(() => undefined)
    )
  ).then(() => undefined);
}

function surfaceIsDark(color: string) {
  const match = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return true;
  let hex = match[1];
  if (hex.length === 3) hex = hex.split("").map((char) => char + char).join("");
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255 < 0.55;
}

function boneTone(color: string) {
  return surfaceIsDark(color) ? "bg-white/30" : "bg-black/10";
}

function Bone({ className, tone }: { className: string; tone: string }) {
  return <div className={`motion-safe:animate-pulse rounded-md ${tone} ${className}`} />;
}

function presentationShowsFooter(house: ProposalPresentation | null) {
  if (!house) return false;
  const hasSocial = venueSocialIcons(house.links, {
    WHATSAPP: true,
    FACEBOOK: true,
    TIKTOK: true,
    INSTAGRAM: true,
    SITE: true,
  }).length > 0;
  return Boolean(house.logoUrl || hasSocial);
}

function presentationHasMapEmbed(house: ProposalPresentation | null) {
  if (!house) return false;
  return Boolean(
    [house.street, house.streetNumber, house.neighborhood, house.city, house.state].filter(Boolean).join(", ")
  );
}

type PublicProposalSkeletonShape = {
  hero: "video" | "photo" | "none";
  coverAfterProposal: boolean;
  galleryAfterProposal: number;
  galleryAfterServices: number;
  amenities: boolean;
  services: boolean;
  mapEmbed: boolean;
  mapLine: boolean;
  footer: boolean;
};

const GENERIC_PROPOSAL_SKELETON: PublicProposalSkeletonShape = {
  hero: "photo",
  coverAfterProposal: false,
  galleryAfterProposal: 2,
  galleryAfterServices: 0,
  amenities: true,
  services: true,
  mapEmbed: true,
  mapLine: false,
  footer: true,
};

function skeletonShape(
  house: ProposalPresentation | null,
  serviceCount: number,
  shaped: boolean
): PublicProposalSkeletonShape {
  if (!shaped) return GENERIC_PROPOSAL_SKELETON;
  if (!house) {
    return {
      hero: "none",
      coverAfterProposal: false,
      galleryAfterProposal: 0,
      galleryAfterServices: 0,
      amenities: false,
      services: serviceCount > 0,
      mapEmbed: false,
      mapLine: false,
      footer: false,
    };
  }
  const tour = resolveTourVideo(house.tourVideoUrl);
  const hasCover = house.images.length > 0;
  const galleryCount = Math.max(0, house.images.length - 1);
  return {
    hero: tour ? "video" : hasCover ? "photo" : "none",
    coverAfterProposal: Boolean(tour && hasCover),
    galleryAfterProposal: !tour ? galleryCount : 0,
    galleryAfterServices: tour ? galleryCount : 0,
    amenities: house.amenities.length > 0,
    services: serviceCount > 0,
    mapEmbed: presentationHasMapEmbed(house),
    mapLine: !presentationHasMapEmbed(house),
    footer: presentationShowsFooter(house),
  };
}

function SkeletonGallery({ count, tone }: { count: number; tone: string }) {
  if (count <= 0) return null;
  return (
    <div className="grid grid-cols-2 gap-3" aria-hidden>
      {Array.from({ length: count }, (_, index) => {
        const spansFullRow = count % 2 === 1 && index === count - 1;
        return (
          <div
            key={index}
            className={`h-40 motion-safe:animate-pulse rounded-xl ${tone}${spansFullRow ? " col-span-2" : ""}`}
          />
        );
      })}
    </div>
  );
}

function SkeletonTextCard({
  style,
  lines,
  tone,
  shellClassName = "",
}: {
  style?: React.CSSProperties;
  lines: number;
  tone: string;
  shellClassName?: string;
}) {
  return (
    <section className={`rounded-xl px-5 py-6 shadow-lg ${shellClassName}`} style={style} aria-hidden>
      <Bone tone={tone} className="h-5 w-48 max-w-full" />
      <Bone tone={tone} className="mt-2 h-4 w-full max-w-lg" />
      <div className="mt-4 space-y-2">
        {Array.from({ length: lines }, (_, index) => (
          <Bone key={index} tone={tone} className="h-4 w-full max-w-sm" />
        ))}
      </div>
    </section>
  );
}

function PublicProposalPageSkeleton({
  presentation,
  shaped,
  serviceCount,
}: {
  presentation: ProposalPresentation | null;
  shaped: boolean;
  serviceCount: number;
}) {
  const colorsKnown = presentation != null;
  const background = colorsKnown
    ? presentation.proposalPrimaryColor || PUBLIC_LOADING_BACKGROUND
    : PUBLIC_LOADING_BACKGROUND;
  const color = colorsKnown ? presentation.proposalTextColor || PUBLIC_LOADING_TEXT : PUBLIC_LOADING_TEXT;
  const cardBackground = colorsKnown ? presentation.proposalSecondaryColor || "#ffffff" : null;
  const cardText = colorsKnown ? presentation.proposalTextColor || "#181818" : color;
  const cardStyle = cardBackground ? { backgroundColor: cardBackground, color: cardText } : undefined;
  const cardShell = cardBackground ? "" : "bg-white/10";
  const footerBackground = colorsKnown ? presentation.proposalSecondaryColor || "#4f46e5" : "#4f46e5";
  const footerText = colorsKnown ? presentation.proposalTextColor || "#ffffff" : "#ffffff";
  const pageTone = boneTone(background);
  const cardTone = cardBackground ? boneTone(cardBackground) : pageTone;
  const footerTone = boneTone(footerBackground);
  const shape = skeletonShape(presentation, serviceCount, shaped);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-screen flex-col font-['Manrope',sans-serif]"
      style={{ backgroundColor: background, color }}
    >
      <span className="sr-only">Carregando</span>
      <main className="flex flex-1 flex-col items-center justify-start px-3 py-10">
        <div className="flex w-full max-w-3xl flex-col gap-5">
          <header className="flex flex-col items-center">
            <Bone tone={pageTone} className="mb-4 h-16 w-48 max-w-full" />
            {presentation?.slogan?.trim() ? (
              <div className="mb-6 flex w-full max-w-2xl flex-col items-center gap-2" aria-hidden>
                <Bone tone={pageTone} className="h-4 w-full" />
                <Bone tone={pageTone} className="h-4 w-4/5" />
              </div>
            ) : null}
            {shape.hero === "video" && (
              <div className={`mb-6 aspect-video w-full motion-safe:animate-pulse rounded-2xl ${pageTone}`} />
            )}
            {shape.hero === "photo" && (
              <div className={`mb-6 h-72 w-full motion-safe:animate-pulse rounded-2xl ${pageTone}`} />
            )}
          </header>
          <section className={`rounded-xl px-5 py-6 shadow-lg ${cardShell}`} style={cardStyle} aria-hidden>
            <Bone tone={cardTone} className="h-3 w-40" />
            <Bone tone={cardTone} className="mt-3 h-6 w-64 max-w-full" />
            <Bone tone={cardTone} className="mt-2 h-4 w-full max-w-md" />
            <div className="my-5 border-t border-current/15" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index}>
                  <Bone tone={cardTone} className="h-3 w-28" />
                  <Bone tone={cardTone} className="mt-2 h-5 w-40 max-w-full" />
                </div>
              ))}
            </div>
          </section>
          {shape.coverAfterProposal && (
            <div className={`h-72 w-full motion-safe:animate-pulse rounded-2xl ${pageTone}`} />
          )}
          <SkeletonGallery count={shape.galleryAfterProposal} tone={pageTone} />
          {shape.amenities && (
            <SkeletonTextCard style={cardStyle} lines={4} tone={cardTone} shellClassName={cardShell} />
          )}
          {shape.services && (
            <SkeletonTextCard style={cardStyle} lines={3} tone={cardTone} shellClassName={cardShell} />
          )}
          <SkeletonGallery count={shape.galleryAfterServices} tone={pageTone} />
          <SkeletonTextCard style={cardStyle} lines={4} tone={cardTone} shellClassName={cardShell} />
          {(shape.mapEmbed || shape.mapLine) && (
            <div className="flex w-full flex-col items-center" aria-hidden>
              <Bone tone={pageTone} className="h-4 w-40" />
              {shape.mapEmbed && (
                <div className={`mt-4 h-56 w-full motion-safe:animate-pulse rounded-2xl sm:h-72 ${pageTone}`} />
              )}
            </div>
          )}
        </div>
      </main>
      {shape.footer && (
        <footer
          className="flex w-full flex-col gap-3 px-6 py-8"
          style={{ backgroundColor: footerBackground, color: footerText }}
          aria-hidden
        >
          <Bone tone={footerTone} className="h-12 w-40" />
        </footer>
      )}
    </div>
  );
}

function RevealBlock({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"static" | "hidden" | "shown">("static");

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = node.getBoundingClientRect();
    const inView = rect.bottom > 0 && rect.top < window.innerHeight;
    if (inView) {
      setPhase("shown");
      return;
    }

    let observer: IntersectionObserver;
    try {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setPhase("shown");
            observer.disconnect();
          }
        },
        { threshold: 0 }
      );
      observer.observe(node);
    } catch {
      return;
    }

    setPhase("hidden");
    return () => observer.disconnect();
  }, []);

  const motionClass =
    phase === "hidden"
      ? "translate-y-4 opacity-0"
      : phase === "shown"
        ? "motion-safe:animate-rise-in"
        : "";

  return (
    <div ref={ref} className={`w-full ${motionClass}`.trim()}>
      {children}
    </div>
  );
}

type ProposalViewProps = { preview?: { reference: string; data: PublishedOptions } };

export default function ProposalView(props: ProposalViewProps = {}) {
  const location = useLocation();
  const reference = usePublicProposalKey();
  const revision = new URLSearchParams(location.search).get("revisao-servicos");
  if (!props.preview && reference && revision) {
    return <PublicServiceRevision proposalKey={reference} revisionId={revision} proposalPath={location.pathname} />;
  }
  return <ProposalViewBody {...props} />;
}

function ProposalViewBody({ preview }: ProposalViewProps) {
  const location = useLocation();
  const [previewOption, setPreviewOption] = useState<string | null>(null);
  const [listPosition, setListPosition] = useState<{ id: string; y: number } | null>(null);
  const selectorParams = new URLSearchParams(location.search);
  const optionId = preview ? previewOption : selectorParams.get("opcao");
  const requestedRevision = preview ? null : selectorParams.get("versao");
  selectorParams.delete("opcao");
  selectorParams.delete("versao");
  const listHref = `${location.pathname}${selectorParams.size ? `?${selectorParams}` : ""}`;
  const routeId = usePublicProposalKey();
  const id = preview?.reference ?? routeId;
  const isPreview = Boolean(preview);
  const { currentProposal, isLoading, error, fetchProposalById, setCurrentProposal } =
    useProposalStore();
  const hasPublishedOptions = !!preview || Boolean(proposalKeyMatches(currentProposal, id) && currentProposal?.optionSet?.publishedRevision);
  const publishedOptions = useQuery({
    queryKey: ["published-proposal-options", id],
    queryFn: () => proposalOptionsService.published(id!),
    enabled: Boolean(id && hasPublishedOptions && !preview),
    retry: false,
  });
  const [presentation, setPresentation] = useState<ProposalPresentation | null>(
    null
  );
  const [presentationLoading, setPresentationLoading] = useState(true);
  const [activePhoto, setActivePhoto] = useState<number | null>(null);
  const photos = usePublicPhotoEdit({
    images: presentation?.images ?? [],
    catalog: presentation?.catalog ?? [],
    canReorder: !preview && Boolean(presentation?.canReorder),
    onReorder: async (ids) => {
      if (!currentProposal?.id) throw new Error("missing proposal");
      await proposalService.reorderProposalImages(currentProposal.id, ids);
    },
    onChoose: async (slotId, replacementId) => {
      if (!currentProposal?.id) throw new Error("missing proposal");
      const response = await proposalService.chooseProposalImage(currentProposal.id, slotId, replacementId);
      return response.data;
    },
  });
  const [coverSettled, setCoverSettled] = useState(false);
  const [recalculateOpen, setRecalculateOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [serviceDetail, setServiceDetail] = useState<{
    name: string;
    imageUrl: string | null;
    description: string | null;
    menu?: import("@/types/service").ServiceMenu | null;
    gallery?: import("@/types/service").ServiceArtwork[] | null;
  } | null>(null);
  const [serviceDetailOpen, setServiceDetailOpen] = useState(false);
  const [amenityIndex, setAmenityIndex] = useState<number | null>(null);
  const [amenityDetailOpen, setAmenityDetailOpen] = useState(false);
  const [serviceChoices, setServiceChoices] = useState<PublicServiceChoice[] | null>(null);
  const [serviceChoicesFailed, setServiceChoicesFailed] = useState(false);
  const [readyForId, setReadyForId] = useState<string | null>(null);
  const [trackedId, setTrackedId] = useState(id);

  if (id !== trackedId) {
    setTrackedId(id);
    setPresentation(null);
    setPresentationLoading(Boolean(id));
    setReadyForId(null);
    setServiceChoices(null);
    setServiceChoicesFailed(false);
    setServicesOpen(false);
    setServiceDetail(null);
    setServiceDetailOpen(false);
    setAmenityIndex(null);
    setAmenityDetailOpen(false);
  }

  useEffect(() => {
    setCoverSettled(false);
    if (id && !isPreview) {
      fetchProposalById(id);
    }
  }, [id, fetchProposalById, isPreview]);

  useEffect(() => {
    if (!id || hasPublishedOptions) return;
    let cancelled = false;
    proposalService.listPublicProposalServices(id)
      .then((response) => {
        if (!cancelled) setServiceChoices(response.data.services);
      })
      .catch(() => {
        if (!cancelled) setServiceChoicesFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, hasPublishedOptions]);

  useEffect(() => {
    if (!id) {
      setPresentationLoading(false);
      return;
    }
    let active = true;
    setPresentation(null);
    setPresentationLoading(true);
    proposalService
      .getProposalPresentation(id)
      .then((response) => {
        if (active) setPresentation(response.data);
      })
      .catch(() => {
        if (active) setPresentation(null);
      })
      .finally(() => {
        if (active) setPresentationLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (isPreview) return;
    document.title = presentation?.name
      ? venueTabTitle(presentation.name, presentation.slogan)
      : EVENTHUB_TAB_TITLE;
    const releaseIcon = applyVenueTabIcon(presentation?.faviconUrl);
    return () => {
      document.title = EVENTHUB_TAB_TITLE;
      releaseIcon();
    };
  }, [isPreview, presentation?.name, presentation?.slogan, presentation?.faviconUrl]);

  useEffect(() => {
    if (!id || presentationLoading || readyForId === id) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      if (!cancelled) setReadyForId(id);
    }, MEDIA_READY_WAIT_MS);

    const jobs: Promise<unknown>[] = [preloadManrope()];
    const urls = new Set<string>();
    if (presentation?.logoUrl) urls.add(presentation.logoUrl);
    for (const image of presentation?.images ?? []) {
      if (image.imageUrl) urls.add(image.imageUrl);
    }
    urls.forEach((url) => jobs.push(preloadImage(url)));
    const tour = resolveTourVideo(presentation?.tourVideoUrl);
    const videoPreload = tour?.kind === "file" ? preloadFileVideo(tour.src) : null;
    if (videoPreload) jobs.push(videoPreload.promise);

    void Promise.all(jobs).finally(() => {
      if (!cancelled) setReadyForId(id);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      videoPreload?.cancel();
    };
  }, [id, presentationLoading, presentation, readyForId]);

  const proposalMatchesRoute = proposalKeyMatches(currentProposal, id);
  const dataSettled = (preview || !isLoading) && !presentationLoading && proposalMatchesRoute;
  const pageReady = dataSettled && readyForId === id;
  const optionData = preview?.data ?? publishedOptions.data;
  const publishedDetail = findPublishedOption(optionData, optionId, requestedRevision);
  const confirmedOption = optionData?.options.find((option) => option.id === optionData.selectedOptionId);
  const adjustmentId = `${id}:${optionData?.revision}:${publishedDetail?.id}`;
  const [adjustments, setAdjustments] = useState<Record<string, { quote: OptionAdjustmentQuote; reviewed: ReviewedOptionAdjustment }>>({});
  const adjusted = optionData?.selectedOptionId ? undefined : adjustments[adjustmentId];
  const selectedDetail = publishedDetail && (adjusted?.quote.option ?? publishedDetail);
  const canAdjustOption = !!publishedDetail && !preview && !optionData?.selectedOptionId &&
    !currentProposal?.approved && !currentProposal?.paid && !currentProposal?.termsAccepted && !(currentProposal?.amountPaid ?? 0);
  const optionCatalog = useQuery({
    queryKey: ["published-option-services", adjustmentId],
    queryFn: () => proposalOptionsService.quoteAdjustment(id, { revision: optionData!.revision, optionId: publishedDetail!.id }),
    enabled: canAdjustOption,
    retry: false,
  });
  const optionChoices = adjusted?.quote.services ?? optionCatalog.data?.services ?? [];
  const adjustmentInput = selectedDetail && (adjusted?.reviewed.input ?? {
    startDay: wallClockDateIso(selectedDetail.startDate), endDay: wallClockDateIso(selectedDetail.endDate),
    startHour: wallClockTime(selectedDetail.startDate), endHour: wallClockTime(selectedDetail.endDate),
    guestNumber: selectedDetail.guestNumber,
  });

  async function adjustOption(input: OptionAdjustment) {
    if (!canAdjustOption || !publishedDetail || !optionData) return;
    const quote = await proposalOptionsService.quoteAdjustment(id, { revision: optionData.revision, optionId: publishedDetail.id, adjustment: input });
    if (!quote.key) throw new Error("A cotação não retornou a composição para conferência.");
    const key = quote.key;
    setAdjustments((current) => ({ ...current, [adjustmentId]: { quote, reviewed: { input, key } } }));
  }

  const selectedDetailId = selectedDetail?.id;
  useLayoutEffect(() => {
    if (!pageReady || !hasPublishedOptions) return;
    if (selectedDetailId) {
      document.getElementById("proposal-option-detail-top")?.scrollIntoView();
    } else if (listPosition && !optionId) {
      document.getElementById(`proposal-option-${listPosition.id}`)?.focus({ preventScroll: true });
      window.scrollTo(0, listPosition.y);
    }
  }, [pageReady, hasPublishedOptions, selectedDetailId, optionId, listPosition]);

  if (!isLoading && !presentationLoading && ((!preview && error) || !currentProposal)) return <NotFound />;
  if (!pageReady) {
    return (
      <PublicProposalPageSkeleton
        presentation={presentation}
        shaped={Boolean(presentation) || dataSettled}
        serviceCount={proposalMatchesRoute ? (currentProposal?.proposalServices.length ?? 0) : 0}
      />
    );
  }
  if (!currentProposal) return <NotFound />;

  const displayedProposal = selectedDetail ? proposalWithPublishedOption(currentProposal, selectedDetail) : currentProposal;
  const {
    guestNumber,
    exemptGuestCount = 0,
    halfGuestCount = 0,
    extraHourCourtesyQuantity = 0,
    startDate,
    endDate,
    basePrice,
    extraHoursQty,
    extraHourPrice,
    totalAmount,
    proposalServices,
  } = displayedProposal;

  const serviceList = sortProposalServicesByPricing(proposalServices || []);
  const discount = discountBreakdown(displayedProposal);
  const house = presentation;
  const detailedAmenities = house?.amenities.filter(hasAmenityDetail) ?? [];
  const amenityDetail = amenityIndex === null ? null : detailedAmenities[amenityIndex] ?? null;
  const canStepAmenities = detailedAmenities.length > 1;
  const tourVideo = resolveTourVideo(house?.tourVideoUrl);
  const cover = photos.orderedImages[0];
  const gallery = photos.orderedImages.slice(1);
  const primary = house?.proposalPrimaryColor || undefined;
  const secondary = house?.proposalSecondaryColor || undefined;
  const textColor = house?.proposalTextColor || undefined;
  const pageBackground = primary || "#111315";
  const pageText = textColor || "#f7f7f5";
  const cardText = textColor || "#181818";
  const cardStyle = {
    backgroundColor: secondary || "#ffffff",
    color: cardText,
  };
  const footerSocials = venueSocialIcons(house?.links, {
    WHATSAPP: FaWhatsapp,
    FACEBOOK: FaFacebook,
    TIKTOK: FaTiktok,
    INSTAGRAM: FaInstagram,
    SITE: FaGlobe,
  });
  const showSpaceFooter = Boolean(
    house && (house.logoUrl || footerSocials.length > 0)
  );
  const spaceBrand = (
    <>
      {house?.logoUrl ? (
        <img
          src={house.logoUrl}
          alt={`Logo ${house.name}`}
          className="max-h-24 max-w-64 object-contain mb-4 motion-safe:animate-logo-in"
        />
      ) : (
        <div className="mb-4 motion-safe:animate-logo-in" style={textColor ? { color: textColor } : undefined}>
          <EventHubMark
            tone={textColor ? "current" : "brand"}
            symbolClassName="size-10"
            wordClassName="text-3xl"
          />
        </div>
      )}
      {house?.slogan?.trim() ? (
        <p className="mb-6 max-w-2xl whitespace-pre-line text-center text-[15px] font-normal leading-[1.6] motion-safe:animate-logo-in">
          {house.slogan.trim()}
        </p>
      ) : null}
    </>
  );
  const spaceFooter = showSpaceFooter || (hasPublishedOptions && !selectedDetail) ? (
    <footer
      className="w-full flex flex-col md:flex-row items-center md:items-start justify-between py-8 px-6 gap-y-8 md:gap-y-0 md:gap-x-8"
      style={{
        backgroundColor: secondary || "#4f46e5",
        color: textColor || "#ffffff",
      }}
    >
      {house?.logoUrl && (
        <div className="flex flex-col items-center md:items-start max-w-xl">
          <img
            src={house.logoUrl}
            alt={`Logo ${house.name}`}
            className="max-h-16 max-w-48 object-contain"
          />
        </div>
      )}
      {!house?.logoUrl && footerSocials.length === 0 && <span className="font-semibold">{house?.name || "EventHub"}</span>}
      {footerSocials.length > 0 && (
        <div className="flex flex-col items-center md:items-start">
          <span className="text-lg font-semibold mb-4 md:mb-6">
            Siga nas redes sociais:
          </span>
          <div className="flex gap-8 justify-center md:justify-start">
            {footerSocials.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                title={link.label}
                aria-label={link.label}
                className="hover:scale-110 transition-transform"
                style={{ color: "inherit" }}
              >
                <link.icon size={26} />
              </a>
            ))}
          </div>
        </div>
      )}
    </footer>
  ) : null;

  if (hasPublishedOptions && !selectedDetail) {
    return (
      <div className="flex min-h-screen flex-col font-['Manrope',sans-serif]" style={{ color: pageText, backgroundColor: pageBackground }}>
        <main className="flex-1 px-4 py-10">
          <div className="mx-auto max-w-4xl space-y-6">
            <header className="flex flex-col items-center text-center">
              {spaceBrand}
              <h1 className="text-2xl font-bold">Opções para seu evento</h1>
            </header>
            {confirmedOption && <ProposalChoiceNotice name={confirmedOption.name} cardStyle={cardStyle} />}
            {!preview && optionData && optionData.options.length >= 2 &&
              <ProposalOptionPollManager key={`${id}:${optionData.revision}`} reference={id}
                publication={optionData} venue={{
                  name: house?.name || "EventHub", logoUrl: house?.logoUrl,
                  proposalPrimaryColor: primary, proposalSecondaryColor: secondary, proposalTextColor: textColor,
                }} />}
            {optionId && optionData && <div role="status">
              <p>Essa opção não está disponível nesta versão. Confira as opções atuais abaixo.</p>
              <Link className="underline" to={listHref} replace>Voltar às opções</Link>
            </div>}
            {optionData?.options.length ? <ProposalOptionList
              options={optionData.options}
              cardStyle={cardStyle}
              house={house}
              selectedId={optionData.selectedOptionId}
              detailHref={preview ? undefined : (option) => {
                const params = new URLSearchParams(selectorParams);
                params.set("opcao", option);
                params.set("versao", String(optionData.revision));
                return `${location.pathname}?${params}`;
              }}
              openOption={(option) => {
                setListPosition({ id: option, y: window.scrollY });
                if (preview) setPreviewOption(option);
              }}
            /> : publishedOptions.isError || optionData || publishedOptions.data === null ? (
              <ErrorFeedback error={publishedOptions.error} fallback="Não foi possível carregar as opções publicadas." onRetry={() => void publishedOptions.refetch()} />
            ) : <div role="status" aria-busy="true" className="space-y-3">
              <span className="sr-only">Carregando opções…</span>
              {[0, 1].map((item) => (
                <div key={item} className="h-24 animate-pulse rounded-xl motion-reduce:animate-none" style={cardStyle} />
              ))}
            </div>}
          </div>
        </main>
        {spaceFooter}
      </div>
    );
  }
  const sectionTitleClass = "text-[20px] font-bold tracking-[-0.035em]";
  const sectionLeadClass = "mt-1 text-[15px] font-normal leading-[1.6] opacity-70";
  const whatsapp = house?.whatsappNumber || "";
  const proposalLink = typeof window === "undefined" ? "" : window.location.href;
  const visitMessage = [
    house?.name
      ? `Olá! Recebi o orçamento da ${house.name} e gostaria de agendar uma visita para conhecer o espaço.`
      : "Olá! Recebi o orçamento e gostaria de agendar uma visita para conhecer o espaço.",
    "",
    "Segue o link da minha proposta:",
    proposalLink,
  ].join("\n");
  const mapQuery = house
    ? [house.street, house.streetNumber, house.neighborhood, house.city, house.state]
        .filter(Boolean)
        .join(", ")
    : "";
  const mapHref = mapQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
    : undefined;
  const mapEmbedSrc = mapQuery
    ? `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&hl=pt-BR&z=15&output=embed`
    : undefined;

  const coverBlock = cover ? (
    <div
      className={`group relative w-full overflow-hidden rounded-2xl ${tourVideo ? "" : "mb-6"} ${photos.dragEnabled ? "cursor-grab" : ""} ${photos.draggedId === cover.id ? "opacity-60" : ""}`}
      {...photos.dragProps(cover.id)}
    >
      {photos.showGrip && <PhotoGrip />}
      {photos.showChoice && (
        <PhotoChoiceButton disabled={photos.disabled} onChoose={() => photos.openChoice(cover.id)} />
      )}
      <img
        src={cover.imageUrl}
        alt={cover.description || house?.name}
        onAnimationEnd={() => setCoverSettled(true)}
        className={`h-72 w-full object-cover proposal-photo-zoom ${coverSettled ? "" : "motion-safe:animate-cover-in"}`}
      />
    </div>
  ) : null;

  const galleryBlock = gallery.length > 0 ? (
    <RevealBlock>
      <section>
        <div className="grid grid-cols-2 gap-3">
          {gallery.map((image, index) => {
            const spansFullRow = gallery.length % 2 === 1 && index === gallery.length - 1;
            const photoLabel = image.description || house?.name || "Foto da casa";
            return (
              <div
                key={image.id}
                className={`group relative overflow-hidden rounded-xl${spansFullRow ? " col-span-2" : ""} ${photos.dragEnabled ? "cursor-grab" : ""} ${photos.draggedId === image.id ? "opacity-60" : ""}`}
                {...photos.dragProps(image.id)}
              >
                {photos.showGrip && <PhotoGrip />}
                {photos.showChoice && (
                  <PhotoChoiceButton disabled={photos.disabled} onChoose={() => photos.openChoice(image.id)} />
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (photos.ignoreClick()) return;
                    setActivePhoto(index);
                  }}
                  aria-label={`Ampliar ${photoLabel}`}
                  className="block w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <img
                    src={image.imageUrl}
                    alt=""
                    className="h-40 w-full object-cover proposal-photo-zoom"
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </RevealBlock>
  ) : null;

  return (
    <div
      className="flex min-h-screen flex-col font-['Manrope',sans-serif] text-[15px] font-normal leading-[1.6]"
      style={{ color: pageText, backgroundColor: pageBackground }}
    >
      {!preview && <ManageProposalButton
        proposalId={currentProposal.id}
        venueId={currentProposal.venueId}
        backgroundColor={secondary || "#ffffff"}
        color={cardText}
      />}
      <main id="proposal-option-detail-top" className={`flex flex-1 flex-col items-center justify-start px-3 py-10 ${selectedDetail && !preview ? "pb-24 sm:pb-10" : ""}`}>
        <div className="flex w-full max-w-3xl flex-col gap-5">
          {selectedDetail && (preview ? (
            <button type="button" className="inline-flex w-fit items-center gap-2 rounded-xl border border-current px-4 py-2"
              onClick={() => setPreviewOption(null)}><ArrowLeft className="h-4 w-4" />Voltar às opções</button>
          ) : (
            <Link to={listHref} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 z-20 inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold shadow-lg sm:static"
              style={cardStyle}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Voltar às opções</Link>
          ))}
          <header className="flex flex-col items-center text-center">
            {spaceBrand}
            {confirmedOption && <div className="mb-5 w-full">
              <ProposalChoiceNotice name={confirmedOption.name} cardStyle={cardStyle} />
            </div>}
            {tourVideo ? (
              <ProposalTourVideo
                video={tourVideo}
                className="mb-6 aspect-video w-full overflow-hidden rounded-2xl motion-safe:animate-cover-in"
              />
            ) : (
              coverBlock
            )}
          </header>

          <ProposalEventCard
            house={house && displayedProposal.rentalPricing ? { ...house, hasOvernightStay: displayedProposal.rentalPricing.stay } : house}
            cardStyle={cardStyle}
            optionName={selectedDetail?.name}
            approved={currentProposal.approved}
            startDate={startDate}
            endDate={endDate}
            guestNumber={guestNumber}
            exemptGuestCount={exemptGuestCount}
            halfGuestCount={halfGuestCount}
          />

          {tourVideo ? (coverBlock ? <RevealBlock>{coverBlock}</RevealBlock> : null) : galleryBlock}

          {house && house.amenities.length > 0 && (
            <RevealBlock>
            <section className="rounded-xl px-5 py-6 shadow-lg" style={cardStyle}>
              <h2 className={sectionTitleClass}>Conheça nosso espaço</h2>
              <p className={sectionLeadClass}>
                Um ambiente versátil, com estrutura completa para transformar seu evento em uma experiência especial.
              </p>
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {house.amenities.map((amenity) => (
                  <li key={`${amenity.position}-${amenity.name}`} className="flex items-start gap-2">
                    <Check className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="flex min-w-0 items-center gap-1">
                      <span>{amenity.name}</span>
                      {hasAmenityDetail(amenity) && (
                        <button
                          type="button"
                          className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full before:absolute before:-inset-2.5 before:content-[''] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                          aria-label={`Ver detalhes de ${amenity.name}`}
                          onClick={() => {
                            setAmenityIndex(detailedAmenities.indexOf(amenity));
                            setAmenityDetailOpen(true);
                          }}
                        >
                          <HelpCircle className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <PublicServiceDetailDialog
                open={amenityDetailOpen}
                onOpenChange={setAmenityDetailOpen}
                name={amenityDetail?.name ?? ""}
                description={amenityDetail?.description}
                images={amenityDetail?.images}
                imageUrl={amenityDetail?.imageUrl}
                videoUrl={amenityDetail?.videoUrl}
                surfaceStyle={cardStyle}
                onPrevious={
                  canStepAmenities
                    ? () => setAmenityIndex((index) => stepIndex(index, -1, detailedAmenities.length))
                    : undefined
                }
                onNext={
                  canStepAmenities
                    ? () => setAmenityIndex((index) => stepIndex(index, 1, detailedAmenities.length))
                    : undefined
                }
              />
              {whatsapp && !preview && (
                <div className="mt-5 flex flex-col gap-4 border-t border-current/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-bold tracking-[-0.03em]">Quer conhecer pessoalmente?</p>
                    <p className={sectionLeadClass}>
                      {house.name
                        ? `Agende uma visita e descubra tudo o que a ${house.name} oferece.`
                        : "Agende uma visita e descubra tudo o que o espaço oferece."}
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(visitMessage)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full border border-black/10 bg-white px-4 py-2 text-[14px] font-medium text-black hover:bg-neutral-100 sm:self-center ${actionButtonMotion}`}
                  >
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    Agendar uma visita
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              )}
            </section>
            </RevealBlock>
          )}

          {(serviceList.length > 0 || (selectedDetail ? optionChoices.length > 0 : (serviceChoices?.length ?? 0) > 0)) && (
            <RevealBlock>
            <section className="rounded-xl px-5 py-6 shadow-lg" style={cardStyle}>
              <div className="flex items-start justify-between gap-4">
                <h2 className={sectionTitleClass}>Sua experiência inclui</h2>
                {(!selectedDetail || canAdjustOption) && <button
                  type="button"
                  onClick={() => setServicesOpen(true)}
                  className={`inline-flex shrink-0 items-center justify-center rounded-full border border-current/40 px-4 py-1.5 text-[14px] font-medium hover:bg-white/10 ${actionButtonMotion}`}
                >
                  Alterar serviços
                </button>}
              </div>
              {(!selectedDetail || canAdjustOption) && <UpdateProposalServicesDialog
                open={servicesOpen}
                onOpenChange={setServicesOpen}
                proposalId={currentProposal.id}
                approved={Boolean(currentProposal.approved)}
                paid={Boolean(currentProposal.paid)}
                choices={selectedDetail ? optionChoices : serviceChoices ?? []}
                hourlyRates={hourlyRatesForChoices(
                  selectedDetail ? optionChoices : serviceChoices ?? [],
                  proposalServices,
                  eventDurationHours(new Date(startDate), new Date(endDate)),
                )}
                eventHours={eventDurationHours(new Date(startDate), new Date(endDate))}
                loadFailed={selectedDetail ? optionCatalog.isError || optionCatalog.isPending : serviceChoicesFailed}
                onAdjust={adjustmentInput ? (serviceIds, serviceHours) => adjustOption({ ...adjustmentInput, serviceIds, serviceHours }) : undefined}
                discountPercent={currentProposal.discountPercent}
                onSaved={(data, serviceHours) => {
                  const hoursById = new Map(serviceHours.map((entry) => [entry.serviceId, entry.hours]));
                  setCurrentProposal(applyPublicServices(currentProposal, data, serviceHours));
                  setServiceChoices((current) => current?.map((choice) => {
                    const saved = data.proposalServices.find((line) => line.serviceId === choice.id);
                    const hours = hoursById.get(choice.id);
                    if (!saved) return { ...choice, selected: false };
                    return {
                      ...choice,
                      selected: true,
                      amount: saved.amount,
                      courtesyQuantity: saved.courtesyQuantity ?? choice.courtesyQuantity,
                      courtesyAmount: saved.courtesyAmount ?? choice.courtesyAmount,
                      ...(typeof hours === "number" ? { hours } : {}),
                    };
                  }) ?? current);
                }}
              />}
              <p className={sectionLeadClass}>
                Serviços para que você aproveite cada momento com mais tranquilidade.
              </p>
              <ul className="mt-4 space-y-2">
                {serviceList.map((service) => {
                  const name = service.serviceName || service.service?.name || "Serviço";
                  const detailImage = service.service?.imageUrl?.trim() || "";
                  const detailText = service.service?.description?.trim() || "";
                  const menu = service.menu;
                  const gallery = service.gallery;
                  const menuAvailable = hasServiceMenu(menu);
                  const minPeople = service.service?.rpaRequired ? service.service.rpaMinPeople : undefined;
                  const requiredText = !minPeople
                    ? ""
                    : minPeople === 1
                      ? "Obrigatório a partir de 1 pessoa."
                      : `Obrigatório a partir de ${minPeople} pessoas.`;
                  const hoursText = chosenHoursLabel(
                    service.pricingType ?? service.service?.pricingType,
                    service.quantity,
                  );
                  const attendanceText = service.pricingType === "PER_PERSON" && service.quantity != null
                    ? `Para ${service.quantity} ${service.quantity === 1 ? "pessoa" : "pessoas"}.`
                    : "";
                  return (
                    <li key={service.id} className="flex items-start gap-3">
                      <CircleCheck className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-x-3">
                          <span>{name}</span>
                          {(detailImage || detailText || menuAvailable || gallery?.some((art) => art.isPublic)) && (
                            <button
                              type="button"
                              className="inline-flex min-h-10 items-center rounded-full px-2 text-sm font-semibold underline underline-offset-4 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                              aria-label={`${menuAvailable ? "Ver cardápio" : "Ver detalhes"} de ${name}`}
                              onClick={() => {
                                setServiceDetail({
                                  name,
                                  imageUrl: detailImage || null,
                                  description: detailText || null,
                                  menu,
                                  gallery,
                                });
                                setServiceDetailOpen(true);
                              }}
                            >
                              {menuAvailable ? "Ver cardápio" : "Ver detalhes"}
                            </button>
                          )}
                        </span>
                        {(requiredText || hoursText || attendanceText) && (
                          <span className="mt-1 block text-xs opacity-70">
                            {[requiredText, hoursText, attendanceText].filter(Boolean).join(" ")}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <PublicServiceDetailDialog
                open={serviceDetailOpen}
                onOpenChange={setServiceDetailOpen}
                name={serviceDetail?.name ?? ""}
                description={serviceDetail?.description}
                imageUrl={serviceDetail?.imageUrl}
                menu={serviceDetail?.menu}
                menuImage={serviceDetail?.gallery ? (artworkId) => <ServiceMenuPhoto artworkId={artworkId}
                  items={serviceDetail.gallery ?? []} venueId={currentProposal.venueId}
                  proposalKey={currentProposal.publicCode ?? currentProposal.id} editorProposalId={preview ? currentProposal.id : undefined} /> : undefined}
                artwork={serviceDetail?.gallery && <ServiceArtworkGallery items={serviceDetail.gallery}
                  venueId={currentProposal.venueId} proposalKey={currentProposal.publicCode ?? currentProposal.id}
                  editorProposalId={preview ? currentProposal.id : undefined} menu={serviceDetail.menu} />}
                surfaceStyle={cardStyle}
              />
            </section>
            </RevealBlock>
          )}

          {tourVideo ? galleryBlock : null}

          <RevealBlock>
          <section className="rounded-xl px-5 py-6 shadow-lg" style={cardStyle}>
            <div className="flex items-start justify-between gap-4">
              <h2 className={sectionTitleClass}>Seu investimento</h2>
              {(!selectedDetail || canAdjustOption) && <button
                type="button"
                onClick={() => setRecalculateOpen(true)}
                className={`hidden shrink-0 items-center justify-center rounded-full border border-current/40 px-4 py-1.5 text-[14px] font-medium hover:bg-white/10 sm:inline-flex ${actionButtonMotion}`}
              >
                Alterar orçamento
              </button>}
            </div>
            {canAdjustOption && adjustmentInput && <AdjustPublishedOptionDialog
              open={recalculateOpen} onOpenChange={setRecalculateOpen} input={adjustmentInput}
              overnight={displayedProposal.rentalPricing?.stay ?? (!!house?.hasOvernightStay || adjustmentInput.startDay !== adjustmentInput.endDay)}
              maxGuest={house?.maxGuest} discount={displayedProposal.discountPercent} onAdjust={adjustOption}
            />}
            {!selectedDetail && <RecalculateProposalDialog
              open={recalculateOpen}
              onOpenChange={setRecalculateOpen}
              proposalId={currentProposal.id}
              startDate={startDate}
              endDate={endDate}
              guestNumber={guestNumber}
              approved={Boolean(currentProposal.approved)}
              paid={Boolean(currentProposal.paid || (currentProposal.rentalCategoryId && (currentProposal.amountPaid || currentProposal.termsAccepted)))}
              rentalPricing={currentProposal.rentalPricing}
              maxGuest={house?.maxGuest}
              openingHour={house?.openingHour}
              closingHour={house?.closingHour}
              discountPercent={currentProposal.discountPercent}
              onSaved={(data) => setCurrentProposal({
                ...currentProposal, ...data,
                startDate: new Date(data.startDate), endDate: new Date(data.endDate),
              })}
            />}
            <p className={sectionLeadClass}>
              {house?.name
                ? `Confira os valores para realizar seu evento na ${house.name}.`
                : "Confira os valores para realizar seu evento."}
            </p>
            {adjusted && <p role="status" className="mt-2 text-sm font-medium">Valores atualizados para esta simulação.</p>}
            <div className="mt-4 space-y-2">
              <div className="flex items-baseline justify-between gap-4">
                <span>{displayedProposal.rentalPricing?.name ?? "Locação exclusiva do espaço"}</span>
                <span className="text-base font-medium tabular-nums">{formatCurrency(basePrice)}</span>
              </div>
              {displayedProposal.rentalPricing && <>
                <p className="text-sm opacity-80">{rentalPriceLabel(displayedProposal.rentalPricing)}</p>
                {!displayedProposal.rentalPricing.negotiated && displayedProposal.rentalPricing.adjustments.map((adjustment, index) => (
                  <div className="flex justify-between gap-3 text-sm" key={index}>
                    <span>{adjustment.name}</span><span>{adjustment.percent > 0 ? "+" : ""}{adjustment.percent}%</span>
                  </div>
                ))}
                {!!displayedProposal.rentalPricing.minimumCents && displayedProposal.rentalPricing.subtotalCents === displayedProposal.rentalPricing.minimumCents &&
                  <p className="text-sm opacity-80">Preço mínimo aplicado</p>}
              </>}
              {extraHoursQty > 0 && (
                <div className="flex items-baseline justify-between gap-4">
                  <span>Horas extras ({extraHoursQty}hrs)</span>
                  <span className="text-base font-medium tabular-nums">{formatCurrency(extraHourPrice * extraHoursQty)}</span>
                </div>
              )}
              {serviceList.map((service) => {
                const detail = quotedServiceDetail(service);
                const courtesy = courtesyDetail({
                  ...service,
                  pricingType: service.pricingType ?? service.service?.pricingType,
                });
                return (
                  <div className="flex items-baseline justify-between gap-4" key={service.id}>
                    <span>
                      {service.serviceName || service.service?.name || "Serviço"}
                      {detail ? <span className="mt-0.5 block text-xs font-normal opacity-70">{detail}</span> : null}
                      {courtesy ? <span className="mt-0.5 block text-xs font-normal opacity-70">{courtesy}</span> : null}
                      {service.addOns?.map((item, index) => <span key={index} className="mt-0.5 block text-xs opacity-70">
                        {item.name} · {item.quantity} × {formatCurrency(item.unitPriceCents / 100)}
                      </span>)}
                    </span>
                    <span className="text-base font-medium tabular-nums">{formatCurrency(quotedServiceAmount(service))}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 border-t border-current/15 pt-5">
              {discount && (
                <div className="mb-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <span>Subtotal</span>
                    <span className="text-base font-medium tabular-nums">{formatCurrency(discount.subtotal)}</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <span>{discount.label}</span>
                    <span className="text-base font-medium tabular-nums">- {formatCurrency(discount.amount)}</span>
                  </div>
                </div>
              )}
              {extraHourCourtesyQuantity > 0 && (
                <p className="mb-2 text-sm">{extraHourCourtesyQuantity} h extras de cortesia · {extraHoursQty} h extras cobradas</p>
              )}
              <p className="text-[15px] font-medium">Investimento total</p>
              <p className="mt-1 text-[30px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
                {formatCurrency(totalAmount)}
              </p>
              <p className="mt-2 text-xs font-normal">* Valores sujeitos a alteração até a confirmação da reserva.</p>
              {usesGuestPricing(displayedProposal.rentalPricing) && <div className="mt-3 flex flex-col gap-1 text-xs font-normal opacity-70">
                <div className="flex items-baseline justify-between gap-4">
                  <span>Referência por convidado</span>
                  <span className="tabular-nums">
                    {guestNumber - exemptGuestCount - halfGuestCount / 2 > 0 && basePrice
                      ? formatCurrency(basePrice / (guestNumber - exemptGuestCount - halfGuestCount / 2)) : "-"}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <span>Hora adicional de evento</span>
                  <span className="tabular-nums">{formatCurrency(extraHourPrice) || "-"}</span>
                </div>
              </div>}
            </div>
            <p className="mb-1 mt-6 text-center font-medium">
              Vamos tornar seu evento especial?
            </p>
            <p className="mb-3 text-center">
              Nossa equipe está à disposição para esclarecer suas dúvidas e ajudar você a dar o próximo passo.
            </p>
            <div className="mx-auto mb-4 grid w-fit max-w-full auto-rows-fr gap-3 text-center">
              {whatsapp && !preview && (
                <a
                  href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                    `Olá, gostaria de saber mais sobre a ${house?.name}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-2 rounded-full border border-transparent bg-[#1FA855] px-6 py-3 text-[15px] font-bold leading-5 text-white hover:bg-[#188a46] ${actionButtonMotion}`}
                >
                  <FaWhatsapp size={18} />
                  Conversar com nossa equipe
                </a>
              )}
              {!preview && <PublicShareButton
                label="Compartilhar orçamento"
                className="px-6 py-3 text-[15px] leading-5"
              />}
            </div>
            {(!selectedDetail || canAdjustOption) && <div className="mb-4 text-center sm:hidden">
              <button
                type="button"
                onClick={() => setRecalculateOpen(true)}
                className={`inline-flex items-center justify-center rounded-full border border-current/40 px-6 py-3 text-[15px] font-medium hover:bg-white/10 ${actionButtonMotion}`}
              >
                Alterar orçamento
              </button>
            </div>}
            {selectedDetail && optionData && <ProposalOptionConfirmation
              key={`${optionData.revision}:${selectedDetail.id}`}
              option={selectedDetail}
              reviewedAdjustment={adjusted?.reviewed}
              revision={optionData.revision}
              selectedId={optionData.selectedOptionId}
              preview={!!preview}
              reference={id}
              closed={!!(currentProposal.approved || currentProposal.paid || currentProposal.termsAccepted || (currentProposal.amountPaid ?? 0) > 0)}
              onChoice={() => {
                notifySuccess({ title: "Opção confirmada!", description: selectedDetail.name });
                void publishedOptions.refetch();
              }}
              onReload={async () => {
                const fresh = await publishedOptions.refetch({ throwOnError: true });
                if (adjusted && fresh.data?.revision === optionData.revision && !fresh.data.selectedOptionId) {
                  await adjustOption(adjusted.reviewed.input);
                }
              }}
            />}
          </section>
          </RevealBlock>

          {house && (
            <RevealBlock>
            <div className="flex w-full flex-col items-center text-center">
              <a
                className="flex items-center justify-center gap-1 hover:underline"
                href={mapHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Abrir a localização no Google Maps"
              >
                <MapPin className="h-4 w-4" />
                {house.neighborhood} — {house.city}
              </a>
              {mapEmbedSrc && (
                <div className="mt-4 h-56 w-full overflow-hidden rounded-2xl sm:h-72">
                  <iframe
                    title={`Mapa de ${house.name}`}
                    src={mapEmbedSrc}
                    className="h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              )}
            </div>
            </RevealBlock>
          )}
        </div>
      </main>
      {spaceFooter}
      <Dialog
        open={activePhoto !== null}
        onOpenChange={(open) => {
          if (!open) setActivePhoto(null);
        }}
      >
        <DialogContent className="left-0 top-0 flex h-screen w-screen max-w-none translate-x-0 translate-y-0 items-center justify-center border-0 bg-black p-4 text-white shadow-none sm:rounded-none">
          <DialogTitle className="sr-only">Fotos da casa</DialogTitle>
          <DialogDescription className="sr-only">
            Percorra as fotos da casa. Depois da ultima, a sequencia volta para a primeira.
          </DialogDescription>
          {activePhoto !== null && (
            <Carousel
              className="w-full max-w-5xl"
              opts={{ loop: gallery.length > 1, startIndex: activePhoto }}
            >
              <CarouselContent>
                {gallery.map((image) => (
                  <CarouselItem key={image.id} className="flex h-[80vh] items-center justify-center">
                    <img
                      src={image.imageUrl}
                      alt={image.description || house?.name || "Foto da casa"}
                      className="max-h-full w-full object-contain"
                    />
                  </CarouselItem>
                ))}
              </CarouselContent>
              {gallery.length > 1 && (
                <>
                  <CarouselPrevious className="left-3 border-white/30 bg-black/60 text-white hover:bg-black/80 hover:text-white" />
                  <CarouselNext className="right-3 border-white/30 bg-black/60 text-white hover:bg-black/80 hover:text-white" />
                </>
              )}
            </Carousel>
          )}
        </DialogContent>
      </Dialog>
      {photos.dialog}
    </div>
  );
}
