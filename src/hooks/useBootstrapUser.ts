import { useEffect } from "react";
import { useUserStore } from "@/store/userStore";
import { userService } from "@/services/user.service";
import { useNavigate, useLocation } from "react-router-dom";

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

export function useBootstrapUser() {
  const user = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const setIsAuthenticated = useUserStore((state) => state.setIsAuthenticated);
  const navigate = useNavigate();
  const location = useLocation();

  // Verifica se a rota atual é pública
  const isPublicRoute = PUBLIC_ROUTES.some(route => {
    const routePattern = route.replace(/:[^/]+/g, '[^/]+');
    const regex = new RegExp(`^${routePattern}$`);
    return regex.test(location.pathname);
  });

  useEffect(() => {
    async function fetchUser() {
      const token = localStorage.getItem("@EventHub:token");
      if (token && !user) {
        const session = JSON.parse(localStorage.getItem("@EventHub:session") || "{}");
        if (session?.userId) {
          try {
            const userData = await userService.getById(session.userId);
            setUser(userData);
            setIsAuthenticated(true);
          } catch (error) {
            setUser(null);
            setIsAuthenticated(false);
            localStorage.removeItem("@EventHub:token");
            localStorage.removeItem("@EventHub:session");
            // Só redireciona para login se não for uma rota pública
            if (!isPublicRoute) {
              navigate("/login", { replace: true });
            }
          }
        }
      }
    }
    fetchUser();
  }, [user, setUser, setIsAuthenticated, navigate, isPublicRoute]);
}
