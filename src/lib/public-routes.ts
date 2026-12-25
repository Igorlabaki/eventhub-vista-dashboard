import { matchPath } from 'react-router-dom';
import { PROPOSAL_CLIENT_PUBLIC_ROUTES } from '@/lib/proposal-public-url';

// Rotas públicas que não precisam de autenticação
export const PUBLIC_ROUTES = [
  '/mcp/consent',
  '/avaliacao/:token',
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
  '/proposal/:id/links',
  '/proposal/:id/indications',
  '/proposal/:id/staff-list',
  ...PROPOSAL_CLIENT_PUBLIC_ROUTES,
];

export function matchesPublicRoute(pathname: string) {
  return PUBLIC_ROUTES.some((path) => matchPath(path, pathname) !== null);
}
