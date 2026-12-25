import AdminDashboard from "@/pages/AdminDashboard";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import McpConsent from "./pages/McpConsent";
import { createBrowserRouter, createRoutesFromElements, RouterProvider, Outlet, Route, Navigate, useParams } from "react-router-dom";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import VenueRegistrationLanding from "./pages/VenueRegistrationLanding";
import Dashboard from "./pages/Dashboard";
import OrganizationVenues from "./pages/OrganizationVenues";
import OrganizationOwners from "./pages/OrganizationOwners";
import OrganizationContracts from "./pages/OrganizationContracts";
import OrganizationWebsite from "./pages/OrganizationWebsite";
import VenueDashboard from "./pages/VenueDashboard";
import VenueBudgets from "./pages/VenueBudgets";
import VenueNotifications from "./pages/VenueNotifications";
import VenueLogs from "./pages/VenueLogs";
import VenueWebsite from "./pages/VenueWebsite";
import VenueWebsiteTexts from "./pages/website/VenueWebsiteTexts";
import VenueEvents from "./pages/VenueEvents";
import VenueReports from "./pages/VenueReports";
import VenueSchedule from "./pages/VenueSchedule";
import VenueSettings from "./pages/VenueSettings";
import VenueEventReviews from "./pages/VenueEventReviews";
import PublicEventReview from "./pages/PublicEventReview";
import VenueGoals from "./pages/VenueGoals";
import VenueContacts from "./pages/VenueContacts";
import VenueSellers from "./pages/VenueSellers";
import VenueSellerIncentivesPage from "./pages/VenueSellerIncentives";
import VenueAccessUsers from "./pages/VenueAccessUsers";
import NewBudget from "./pages/NewBudget";
import NotFound from "./pages/NotFound";
import { GoogleOAuthProvider } from '@react-oauth/google';
import Profile from "./pages/Profile";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useBootstrapUser } from "@/hooks/useBootstrapUser";
import { GoogleCalendarRedirectHandler } from "@/components/GoogleCalendarRedirectHandler";
import VenueServices from "./pages/VenueServices";
import VenueRules from "./pages/VenueRules";
import PublicVenueRulesPage from "./pages/PublicVenueRules";
import VenueLinks from "./pages/VenueLinks";
import { HostVenueLinks } from "./pages/HostVenueLinks";
import { HostVenueBudget } from "./pages/HostVenueBudget";
import VenueLinkTree from "./pages/VenueLinkTree";
import VenuePresentation from "./pages/VenuePresentation";
import VenueAmenities from "./pages/VenueAmenities";
import VenuePhotos from "./pages/VenuePhotos";
import ProposalDetails from "./pages/ProposalDetails";
import { EventPreparationPage, EventPreparationServicePage } from "./pages/EventPreparation";
import ProposalEdit from "./pages/ProposalEdit";
import ProposalHistory from "./pages/ProposalHistory";
import { ProposalPayment } from "@/components/proposal/proposal-payment";
import { ProposalSchedule } from "@/components/proposal/proposal-schedule";
import ProposalAttendanceListPage from "./pages/ProposalAttendanceList";
import { DateEventListPage } from "./pages/DateEventList";
import { ScheduleListPage } from "./pages/ScheduleList";
import ProposalDocuments from "./pages/ProposalDocuments";
import VenueTasks from "./pages/VenueTasks";
import VenueDocumentation from "./pages/VenueDocumentation";
import { documentationPermissions } from "./components/documentation/api";
import VenueExpenses from "./pages/VenueExpenses";
import VenueWebsiteFaq from "./pages/website/VenueWebsiteFaq";
import VenueWebsiteImages from "./pages/website/VenueWebsiteImages";
import OrganizationSettings from "./pages/OrganizationSettings";
import ProposalContract from "./pages/ProposalContract";
import OrganizationWebsiteTexts from "./pages/website/OrganizationWebsiteTexts";
import OrganizationWebsiteVenues from "./pages/website/OrganizationWebsiteVenues";
import GuestListPage from "./pages/GuestList";
import WorkerListPage from "./pages/WorkerList";
import ProposalView from "./pages/ProposalView";
import ProposalOptionPoll from "./pages/ProposalOptionPoll";
import { ProposalForm } from "./pages/ProposalForm";
import { ScheduleSection } from "./components/schedule/schedule-section";
import ProposalSchedulePage from "./pages/ProposalSchedule";
import OrganizationPermissionsV2 from "./pages/OrganizationPermissionsv2";
import { ContarctPjFormPage } from "./pages/ContarctPjForm";
import { ContarctPFFormPage } from "./pages/ContarctPFForm";
import OrganizationWebsiteImages from "./pages/website/OrganizationWebsiteImages";
import SendSuppliers from "./pages/SendSuppliers";
import ProposalEventLinkPage from "./pages/ProposalEventLink";
import ProposalEventLinkSharePage from "./pages/ProposalEventLinkShare";
import ProposalIndicationsPage from "./pages/ProposalIndications";
import { PublicContractPage } from "./pages/PublicContract";
import PartnerForm from "./pages/PartnerForm";
import SellerPublicForm from "./pages/SellerPublicForm";
import PartnerPortal from "./pages/PartnerPortal";
import SellerPortal from "./pages/SellerPortal";
import SellerLogin from "./pages/SellerLogin";
import SellerOverview from "./pages/SellerOverview";
import SellerCommissions from "./pages/SellerCommissions";
import SellerReports from "./pages/SellerReports";
import SellerNotices from "./pages/SellerNotices";
import { SellerApplicationNotices } from "./pages/SellerApplicationNotices";
import { SellerAreaGuard } from "./components/sellers/SellerMarketplaceLayout";
import { SellerDiscovery, SellerDiscoveryDetail } from "./pages/SellerDiscovery";
import { SellerApplications, SellerApplicationDetail } from "./pages/SellerApplications";
import { SellerDiscoveryPreferences, SellerIndicationLink, SellerSpaces } from "./pages/SellerSpaces";
import { isPrivatePortalPath } from "./lib/partner-portal-fragment";
import CrewForm from "./pages/CrewForm";


const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

function AppInitializer() {
  useBootstrapUser();
  return null;
}

function ProposalOverviewRedirect() {
  const { id } = useParams();
  return <Navigate to={`/proposal/${id ?? ""}`} replace />;
}

const ProposalContact = () => <div>Entrar em contato</div>;
const ProposalSend = () => <div>Enviar Orçamento</div>;

const router = createBrowserRouter(createRoutesFromElements(
  <Route element={<><AppInitializer /><GoogleCalendarRedirectHandler /><Outlet /></>}>
              {/* Public */}
                <Route path="/index" element={<Index />} />
                <Route path="/mcp/consent" element={<McpConsent />} />
                <Route path="/login" element={<Login />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/register" element={<Register />} />
                <Route path="/espacos/cadastrar" element={<VenueRegistrationLanding />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="*" element={<NotFound />} />
                <Route path="/" element={<Navigate to="/login" replace />} />
              {/* Organization */}
                <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
                <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/organization/:id/venues" element={<ProtectedRoute requiredPermission="VIEW_ORG_VENUES"><OrganizationVenues /></ProtectedRoute>} />
                <Route path="/organization/:id/owners" element={<ProtectedRoute requiredPermission="VIEW_ORG_OWNERS"><OrganizationOwners /></ProtectedRoute>} />
                <Route path="/organization/:id/website" element={<ProtectedRoute requiredPermission="VIEW_ORG_SITE"><OrganizationWebsite /></ProtectedRoute>} />
                <Route path="/organization/:id/settings" element={<ProtectedRoute requiredPermission="VIEW_ORG_INFO"><OrganizationSettings /></ProtectedRoute>} />
                <Route path="/organization/:id/website/texts" element={<ProtectedRoute requiredPermission="VIEW_ORG_SITE"><OrganizationWebsiteTexts /></ProtectedRoute>} />
                <Route path="/organization/:id/contracts" element={<ProtectedRoute requiredPermission="VIEW_ORG_CONTRACTS"><OrganizationContracts /></ProtectedRoute>} />
                <Route path="/organization/:id/website/venues" element={<ProtectedRoute requiredPermission="VIEW_ORG_SITE"><OrganizationWebsiteVenues /></ProtectedRoute>} />
                <Route path="/organization/:id/permissions" element={<ProtectedRoute requiredPermission="VIEW_ORG_PERMISSIONS"><OrganizationPermissionsV2 /></ProtectedRoute>} />
                <Route path="/organization/:id/website/images" element={<ProtectedRoute requiredPermission="VIEW_ORG_SITE"><OrganizationWebsiteImages /></ProtectedRoute>} />
              {/* Venue */}
                <Route path="/venue/:id/goals" element={<ProtectedRoute requiredPermission="VIEW_VENUE_PRICES"><VenueGoals /></ProtectedRoute>} />
                <Route path="/venue/:id" element={<ProtectedRoute requiredPermission="VIEW_VENUE_INFO"><VenueDashboard /></ProtectedRoute>} />
                <Route path="/venue/:id/events" element={<ProtectedRoute requiredPermission="VIEW_VENUE_EVENTS"><VenueEvents /></ProtectedRoute>} />
                <Route path="/venue/:id/budgets" element={<ProtectedRoute requiredPermission="VIEW_VENUE_PROPOSALS"><VenueBudgets /></ProtectedRoute>} />
                <Route path="/venue/:id/reports" element={<ProtectedRoute requiredPermission="VIEW_VENUE_ANALYSIS"><VenueReports /></ProtectedRoute>} />
                <Route path="/venue/:id/website" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SITES"><VenueWebsite /></ProtectedRoute>} />
                <Route path="/venue/:id/link-tree" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SITES"><VenueLinkTree /></ProtectedRoute>} />
                <Route path="/venue/:id/tasks" element={<ProtectedRoute requiredPermission={["VIEW_VENUE_TASKS","EDIT_VENUE_TASKS"]}><VenueTasks /></ProtectedRoute>} />
                <Route path="/venue/:id/documentation/:folderId?" element={<ProtectedRoute requiredPermission={documentationPermissions}><VenueDocumentation /></ProtectedRoute>} />
                <Route path="/venue/:id/expenses" element={<ProtectedRoute requiredPermission={["VIEW_VENUE_EXPENSES","EDIT_VENUE_EXPENSES"]}><VenueExpenses /></ProtectedRoute>} />
                <Route path="/venue/:id/new-budget" element={<ProtectedRoute requiredPermission="VIEW_VENUE_NEW_BUDGET"><NewBudget /></ProtectedRoute>} />
                <Route path="/venue/:id/services" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SERVICES"><VenueServices /></ProtectedRoute>} />
                <Route path="/venue/:id/rules" element={<ProtectedRoute requiredPermission="VIEW_VENUE_RULES"><VenueRules /></ProtectedRoute>} />
                <Route path="/venue/:id/amenities" element={<ProtectedRoute requiredPermission="VIEW_VENUE_AMENITIES"><VenueAmenities /></ProtectedRoute>} />
                <Route path="/venue/:id/photos" element={<ProtectedRoute requiredPermission="VIEW_VENUE_PHOTOS"><VenuePhotos /></ProtectedRoute>} />
                <Route path="/venue/:id/contacts" element={<ProtectedRoute requiredPermission="VIEW_VENUE_CONTACTS"><VenueContacts /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><VenueSellers /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/procurar" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><SellerDiscovery side="VENUE" /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/procurar/:profileId" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><SellerDiscoveryDetail side="VENUE" /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/solicitacoes" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><SellerApplications side="VENUE" /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/solicitacoes/:applicationId" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><SellerApplicationDetail side="VENUE" /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/preferencias" element={<ProtectedRoute requiredPermission="MANAGE_VENUE_SELLERS"><SellerDiscoveryPreferences side="VENUE" /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/incentivos" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><VenueSellerIncentivesPage /></ProtectedRoute>} />
                <Route path="/venue/:id/sellers/:sellerId" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SELLERS"><VenueSellers /></ProtectedRoute>} />
                <Route path="/venue/:id/access-users" element={<ProtectedRoute requiredPermission="MANAGE_VENUE_ACCESS"><VenueAccessUsers /></ProtectedRoute>} />
                <Route path="/venue/:id/schedule" element={<ProtectedRoute requiredPermission="VIEW_VENUE_CALENDAR"><VenueSchedule /></ProtectedRoute>} />
                <Route path="/venue/:id/settings" element={<ProtectedRoute requiredPermission="EDIT_VENUE_INFO"><VenueSettings /></ProtectedRoute>} />
                <Route path="/venue/:id/avaliacao" element={<ProtectedRoute requiredPermission={["EDIT_VENUE_INFO", "VIEW_VENUE_EVENTS"]}><VenueEventReviews /></ProtectedRoute>} />
                <Route path="/avaliacao/:token" element={<PublicEventReview />} />
                <Route path="/venue/:id/website/faq" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SITES"><VenueWebsiteFaq /></ProtectedRoute>} />
                <Route path="/venue/:id/website/texts" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SITES"><VenueWebsiteTexts /></ProtectedRoute>} />
                <Route path="/venue/:id/notifications" element={<ProtectedRoute requiredPermission="VIEW_VENUE_NOTIFICATIONS"><VenueNotifications /></ProtectedRoute>} />
                <Route path="/venue/:id/logs" element={<ProtectedRoute requiredPermission="VIEW_VENUE_LOGS"><VenueLogs /></ProtectedRoute>} />
                <Route path="/venue/:id/website/images" element={<ProtectedRoute requiredPermission="VIEW_VENUE_SITES"><VenueWebsiteImages /></ProtectedRoute>} />
              {/* Proposal */}
                <Route path="/espaco/:venueName/orcamento/:ref" element={<ProposalView />} />
                <Route path="/espaco/:venueName/orcamento/:ref/evento" element={<ProposalEventLinkPage />} />
                <Route path="/espaco/:venueName/orcamento/:ref/convidados" element={<GuestListPage />} />
                <Route path="/espaco/:venueName/orcamento/:ref/indicacoes" element={<ProposalIndicationsPage />} />
                <Route path="/espaco/:venueName/orcamento/:ref/colaboradores" element={<WorkerListPage />} />
                <Route path="/espaco/:venueName/orcamento/:ref/programacao" element={<ScheduleListPage />} />
                <Route path="/espaco/:venueName/orcamento/:ref/contrato" element={<PublicContractPage />} />
                <Route path="/proposal/:id/view" element={<ProposalView  />} />
                <Route path="/enquete/:id" element={<ProposalOptionPoll />} />
                <Route path="/proposal/:id/links" element={<ProposalEventLinkPage />} />
                <Route path="/proposal/:id/guest-list" element={<GuestListPage />} />
                <Route path="/proposal/:id/indications" element={<ProposalIndicationsPage />} />
                <Route path="/proposal/:id/staff-list" element={<WorkerListPage />} />
                <Route path="/proposal/:id/schedule-list" element={<ScheduleListPage />} />
                <Route path="/proposal/:id/send" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_SEND"><ProposalSend /></ProtectedRoute>} />
                <Route path="/proposal/:id/edit" element={<ProtectedRoute requiredPermission={["EDIT_VENUE_INFO", "EDIT_VENUE_PROPOSALS"]}><ProposalEdit /></ProtectedRoute>} />
                <Route path="/proposal/:id/preparacao" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_INFO"><EventPreparationPage /></ProtectedRoute>} />
                <Route path="/proposal/:id/preparacao/:serviceId" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_INFO"><EventPreparationServicePage /></ProtectedRoute>} />
                <Route path="/proposal/:id" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_INFO"><ProposalDetails /></ProtectedRoute>} />
                <Route path="/proposal/:id/dates" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_DATES"><DateEventListPage /></ProtectedRoute>} />
                <Route path="/proposal/:id/history" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_HISTORY"><ProposalHistory /></ProtectedRoute>} />
                <Route path="/proposal/:id/contact" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_CONTACT"><ProposalContact /></ProtectedRoute>} />
                <Route path="/proposal/:id/payment" element={<ProtectedRoute requiredPermission={["VIEW_PROPOSAL_PAYMENTS", "EDIT_PROPOSAL_PAYMENTS"]}><ProposalPayment /></ProtectedRoute>} />
                <Route path="/proposal/:id/contract" element={<ProtectedRoute requiredPermission="SEND_PROPOSAL_DOCUMENTS"><ProposalContract /></ProtectedRoute>} />
                <Route path="/proposal/:id/documents" element={<ProtectedRoute requiredPermission={["VIEW_PROPOSAL_DOCUMENTS", "EDIT_PROPOSAL_DOCUMENTS"]}><ProposalDocuments /></ProtectedRoute>} />
                <Route path="/proposal/:id/schedule" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_SCHEDULE"><ProposalSchedulePage /></ProtectedRoute>} />
                <Route path="/proposal/:id/send-message" element={<ProposalOverviewRedirect />} />
                <Route path="/proposal/:id/send-suppliers" element={<ProtectedRoute requiredPermission="SEND_PROPOSAL_INFO"><SendSuppliers /></ProtectedRoute>} />
                <Route path="/proposal/:id/send-proposal" element={<ProposalOverviewRedirect />} />
                <Route path="/proposal/:id/event-link" element={<ProtectedRoute requiredPermission="SEND_PROPOSAL_INFO"><ProposalEventLinkSharePage /></ProtectedRoute>} />
                <Route path="/proposal/:id/attendance-list" element={<ProtectedRoute requiredPermission="VIEW_PROPOSAL_ATTENDANCE_LIST"><ProposalAttendanceListPage /></ProtectedRoute>} />
              {/* Public Form */}
                <Route path="/espaco/:id/apresentacao" element={<VenuePresentation />} />
                <Route path="/links" element={<HostVenueLinks />} />
                <Route path="/espaco/:id/links" element={<VenueLinks />} />
                <Route path="/espaco/:id/formulario" element={<ProposalForm />} />
                <Route path="/formulario" element={<HostVenueBudget />} />
                <Route path="/espaco/:id/regras" element={<PublicVenueRulesPage />} />
                <Route path="/espaco/:id/parceiro" element={<PartnerForm />} />
                <Route path="/espaco/:id/vendedor" element={<SellerPublicForm />} />
                <Route path="/espaco/:id/painel-parceiro" element={<PartnerPortal />} />
                <Route path="/espaco/:id/painel-vendedor" element={<SellerPortal />} />
                <Route path="/vendedor/entrar" element={<SellerLogin />} />
                <Route path="/vendedor" element={<SellerAreaGuard allowLegacy />}>
                  <Route index element={<SellerSpaces />} />
                  <Route path=":venueId" element={<SellerAreaGuard allowLegacy />}>
                    <Route index element={<SellerOverview />} />
                    <Route path="comissoes" element={<SellerCommissions />} />
                    <Route path="relatorios" element={<SellerReports />} />
                    <Route path="notificacoes" element={<SellerNotices />} />
                    <Route path="link" element={<SellerIndicationLink />} />
                  </Route>
                  <Route element={<SellerAreaGuard />}>
                    <Route path="procurar-espacos" element={<SellerDiscovery side="SELLER" />} />
                    <Route path="procurar-espacos/:profileId" element={<SellerDiscoveryDetail side="SELLER" />} />
                    <Route path="solicitacoes" element={<SellerApplications side="SELLER" />} />
                    <Route path="notificacoes" element={<SellerApplicationNotices />} />
                    <Route path="solicitacoes/:applicationId" element={<SellerApplicationDetail side="SELLER" />} />
                    <Route path="perfil" element={<SellerDiscoveryPreferences side="SELLER" />} />
                  </Route>
                </Route>
                <Route path="/espaco/:id/colaborador" element={<CrewForm />} />
                <Route path="/venue/:id/form" element={<ProposalForm />} />
                <Route path="/venue/:id/rules/view" element={<PublicVenueRulesPage />} />
                <Route path="/venue/:id/apresentacao" element={<VenuePresentation />} />
                <Route path="/venue/:id/links" element={<VenueLinks />} />
                <Route path="/venue/:id/partner-form" element={<PartnerForm />} />
                <Route path="/venue/:id/crew-form" element={<CrewForm />} />
                <Route path="/proposal/:id/b2b-contract" element={<ContarctPjFormPage />} />
                <Route path="/proposal/:id/person-contract" element={<ContarctPFFormPage />} />
  </Route>,
));

const App = () => {
  const content = (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  );
  if (isPrivatePortalPath(window.location.pathname)) return content;
  return <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{content}</GoogleOAuthProvider>;
};

export default App;
