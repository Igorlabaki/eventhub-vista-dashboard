import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useUserStore } from "@/store/userStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

export type QuestionType = "rating" | "binary" | "text";
export type Question = { id?: string; revisionId: string; title: string; type: QuestionType; required: boolean };
export type AnswerValue = string | number | boolean;
export type Settings = { enabled: boolean; revision: number; versionId: string | null; questions: Question[] };
export type ReviewSummary = { visible: false } | {
  visible: true;
  status: "UNAVAILABLE" | "AVAILABLE" | "PREPARED" | "EXPIRED" | "INVALID_LINK" | "ANSWERED" | "INVALID_RESPONSE";
  eligibilityReason: "NO_DATES" | "FUTURE" | "NOT_APPROVED" | null;
  availableOn: string | null;
  event: { label: string; spaceName: string; startDay: string | null; endDay: string | null };
  recipient?: { name: string; phone: string | null; revision: string };
  periodRevision?: string;
  requiresOccurrenceConfirmation: boolean;
  invite: { id: string; preparedAt: string; expiresAt: string; preparedBy: string | null } | null;
  submission: { receivedAt: string; rating: number | null } | null;
  history?: { id: string; submittedAt: string; invalidatedAt: string | null }[];
  canSend: boolean;
  canRevoke: boolean;
  canInvalidate: boolean;
  canEditContact: boolean;
  canEditDates: boolean;
};
export type ReviewResults = {
  validSubmissionCount: number; canReadComments: boolean;
  questions: { questionRevisionId: string; label: string; type: QuestionType; current: boolean; versionDate: string | null;
    responseCount: number; average: number | null; distribution: { value: boolean | number; count: number }[] }[];
};
export type ReviewComments = {
  items: { id: string; value: string; submittedAt: string; proposalId: string; recipientName: string; eventLabel: string; startDay: string; endDay: string }[];
  nextCursor: string | null;
};
export type ReviewDetail = {
  id: string; submittedAt: string; invalidatedAt: string | null; invalidationReason: string | null;
  event: { label: string; startDay: string; endDay: string; clientName: string };
  answers: (Question & { value: AnswerValue | null })[];
};
export type PublicReview = { status: "received" } | {
  status: "ready"; eventLabel: string; spaceName: string; startDay: string; endDay: string; questions: Question[];
};

const venue = (id: string) => `/venue/${encodeURIComponent(id)}`;
const proposal = (id: string) => `/proposal/${encodeURIComponent(id)}/review`;
const publicApi = axios.create({ baseURL: import.meta.env.VITE_API_URL, headers: { "Content-Type": "application/json" } });

export const reviews = {
  settings: (id: string, signal: AbortSignal) => api.get<Settings>(`${venue(id)}/review-settings`, { signal }).then(({ data }) => data),
  save: (id: string, payload: { revision: number; enabled: boolean; questions: { id?: string; title: string; type: QuestionType }[] }) => api.put<Settings>(`${venue(id)}/review-settings`, payload).then(({ data }) => data),
  results: (id: string, signal: AbortSignal) => api.get<ReviewResults>(`${venue(id)}/review-results`, { signal }).then(({ data }) => data),
  comments: (id: string, revision: string, cursor: string | undefined, signal: AbortSignal) => api.get<ReviewComments>(`${venue(id)}/review-results/questions/${encodeURIComponent(revision)}/comments`, { params: { cursor }, signal }).then(({ data }) => data),
  summary: (id: string, signal: AbortSignal) => api.get<ReviewSummary>(proposal(id), { signal }).then(({ data }) => data),
  prepare: (id: string, payload: { recipientRevision: string; periodRevision: string; confirmedOccurrence: boolean }) => api.post<{ url: string; recipient: { name: string; phone: string } }>(`${proposal(id)}/invite`, payload).then(({ data }) => data),
  revoke: (id: string, inviteId: string) => api.post(`${proposal(id)}/invites/${encodeURIComponent(inviteId)}/revoke`),
  detail: (id: string, submission: string, signal: AbortSignal) => api.get<ReviewDetail>(`${proposal(id)}/submissions/${encodeURIComponent(submission)}`, { signal }).then(({ data }) => data),
  invalidate: (id: string, submission: string, reason: string) => api.post(`${proposal(id)}/submissions/${encodeURIComponent(submission)}/invalidate`, { reason }),
  readPublic: (token: string, signal: AbortSignal) => publicApi.post<PublicReview>("/public/event-reviews/read", { token }, { signal }).then(({ data }) => data),
  submitPublic: (token: string, answers: { questionRevisionId: string; type: QuestionType; value: AnswerValue }[]) => publicApi.post("/public/event-reviews/submit", { token, answers }),
};

export function useReviewAccess(venueId: string) {
  const userId = useUserStore((state) => state.user?.id);
  const membership = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const permissions = new Set(membership?.venueId === venueId ? membership.permissions?.split(",").map((item) => item.trim()) ?? [] : []);
  return { userId, permissions, scope: [userId, venueId, membership?.venueId, membership?.permissions] as const };
}

export function useProposalReview(id: string, venueId: string) {
  const { userId, permissions, scope } = useReviewAccess(venueId);
  return useQuery({
    queryKey: ["event-review", "proposal", ...scope, id],
    queryFn: ({ signal }) => reviews.summary(id, signal),
    enabled: Boolean(id && userId && permissions.has("VIEW_PROPOSAL_INFO")), retry: false,
  });
}

export function reviewError(error: unknown, fallback: string) {
  return axios.isAxiosError(error) && typeof error.response?.data?.message === "string" ? error.response.data.message : fallback;
}

export const questionLabels = { rating: "Nota de 1 a 5", binary: "Sim/Não", text: "Texto livre" };
export const formatDay = (day: string) => day.split("-").reverse().join("/");
export function formatPeriod(start: string | null, end: string | null) {
  if (!start || !end) return "";
  return start === end ? formatDay(start) : `${formatDay(start)} a ${formatDay(end)}`;
}
export const formatReviewInstant = (value: string) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value));
