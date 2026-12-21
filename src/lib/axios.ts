import axios from 'axios';
import { invalidateEventPendencies, invalidateScheduleOpportunities } from '@/lib/query-client';

const baseURL = import.meta.env.VITE_API_URL;

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para adicionar o token de autenticação
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('@EventHub:token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Rotas públicas que não precisam de autenticação
export const PUBLIC_ROUTES = [
  '/enquete/:id',
  '/venue/:id/form',
  '/venue/:id/rules/view',
  '/venue/:id/apresentacao',
  '/espaco/:id/apresentacao',
  '/espaco/:id/links',
  '/venue/:id/links',
  '/links',
  '/espaco/:id/formulario',
  '/formulario',
  '/espacos/cadastrar',
  '/espaco/:id/regras',
  '/espaco/:id/parceiro',
  '/espaco/:id/vendedor',
  '/espaco/:id/painel-parceiro',
  '/espaco/:id/painel-vendedor',
  '/vendedor',
  '/vendedor/entrar',
  '/vendedor/:venueId',
  '/vendedor/:venueId/relatorios',
  '/vendedor/:venueId/notificacoes',
  '/vendedor/:venueId/link',
  '/vendedor/:venueId/comissoes',
  '/vendedor/procurar-espacos',
  '/vendedor/procurar-espacos/:profileId',
  '/vendedor/solicitacoes',
  '/vendedor/notificacoes',
  '/vendedor/solicitacoes/:applicationId',
  '/vendedor/perfil',
  '/espaco/:id/colaborador',
  '/proposal/:id/guest-list',
  '/proposal/:id/worker-list', 
  '/proposal/:id/schedule-list',
  '/proposal/:id/view',
  '/proposal/:id/person-contract',
  '/proposal/:id/b2b-contract',
  '/espaco/:venueName/orcamento/:ref',
  '/espaco/:venueName/orcamento/:ref/evento',
  '/espaco/:venueName/orcamento/:ref/convidados',
  '/espaco/:venueName/orcamento/:ref/colaboradores',
  '/espaco/:venueName/orcamento/:ref/programacao',
  '/espaco/:venueName/orcamento/:ref/indicacoes',
  '/espaco/:venueName/orcamento/:ref/contrato',
];

// Verifica se a rota atual é pública
export function isPublicRoute() {
  if (typeof window === "undefined") return false;
  const currentPath = window.location.pathname;
  return PUBLIC_ROUTES.some(route => {
    const routePattern = route.replace(/:[^/]+/g, '[^/]+');
    const regex = new RegExp(`^${routePattern}$`);
    return regex.test(currentPath);
  });
}

// Interceptor para tratamento de erros e refresh token
api.interceptors.response.use(
  (response) => {
    const { method, url } = response.config;
    const successfulWrite = method && ['post', 'put', 'patch', 'delete'].includes(method) && response.data?.success !== false;
    const rankingMutation = /^\/(?:dateEvent|payment|document)\/|^\/proposal\/(?:create|update|delete|options\/|presentation\/[^/]+\/(?:recalculate|options\/choose))/.test(url ?? '');
    if (successfulWrite && rankingMutation) {
      invalidateScheduleOpportunities();
    }
    if (successfulWrite) {
      const pendencySettings = /^\/venue\/([^/]+)\/event-pendency-settings$/.exec(url ?? '');
      const pendencyMutation = /^\/(?:dateEvent|person|schedule|service|document|payment)\/(?:create|update|delete)|^\/proposal\/(?:create|updatePer|delete|service-preparation\/|options\/|service-revisions\/|presentation\/[^/]+\/(?:recalculate|services|options|service-revisions))/.test(url ?? '');
      if (pendencySettings) invalidateEventPendencies(decodeURIComponent(pendencySettings[1]));
      else if (pendencyMutation) {
        const venueId = response.data?.data?.venueId;
        invalidateEventPendencies(typeof venueId === 'string' ? venueId : undefined);
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const denial = error.response?.data;
    if (error.response?.status === 403 && denial?.code === "VENUE_ACCESS_REVOKED"
      && typeof denial.venueId === "string" && typeof window !== "undefined" && !isPublicRoute()) {
      invalidateEventPendencies(denial.venueId, true);
      window.dispatchEvent(new CustomEvent("eventhub:venue-access-revoked", { detail: denial.venueId }));
    }

    // Se o erro for 401 (não autorizado) e não for uma tentativa de refresh
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && originalRequest.url !== '/auth/refresh') {
      originalRequest._retry = true;

      try {
        const session = localStorage.getItem('@EventHub:session');
        if (!session) {
          throw new Error('No session found');
        }

        // Tenta atualizar o token
        const response = await api.get('/auth/refresh');
        const { accessToken } = response.data;
        
        localStorage.setItem('@EventHub:token', accessToken);
        
        // Atualiza o token no header e tenta a requisição novamente
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Se falhar o refresh, limpa os dados e redireciona para o login
        localStorage.removeItem('@EventHub:token');
        localStorage.removeItem('@EventHub:session');
        invalidateScheduleOpportunities(true);
        invalidateEventPendencies(undefined, true);
        
        // Só redireciona para login se não for uma rota pública
        if (!isPublicRoute()) {
          window.location.href = '/login';
        }
        
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
