import { useEffect } from "react";
import { useUserStore } from "@/store/userStore";
import { userService } from "@/services/user.service";
import { useNavigate, useLocation } from "react-router-dom";

import { matchesPublicRoute } from "@/lib/public-routes";

export { PUBLIC_ROUTES } from "@/lib/public-routes";

export function useBootstrapUser() {
  const user = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const setIsAuthenticated = useUserStore((state) => state.setIsAuthenticated);
  const navigate = useNavigate();
  const location = useLocation();

  const isPublicRoute = matchesPublicRoute(location.pathname);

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
