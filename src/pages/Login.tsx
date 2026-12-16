import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { CalendarDays, ClipboardList, EyeIcon, EyeOffIcon, FileSignature } from "lucide-react";
import { EventHubMark } from "@/components/EventHubMark";
import auditoriumPhoto from "@/assets/login-auditorium.jpg";
import { GoogleLogin } from "@react-oauth/google";
import { z } from "zod";
import { authService } from "@/services/auth.service";
import { useUserStore } from "@/store/userStore";
import { userService } from "@/services/user.service";

// Schema de validação
const loginHighlights = [
  { icon: ClipboardList, label: "Orçamentos" },
  { icon: CalendarDays, label: "Agenda" },
  { icon: FileSignature, label: "Contratos" },
];

const loginSchema = z.object({
  email: z
    .string()
    .email("O campo 'email' deve ser um e-mail válido")
    .min(6, "O campo 'email' é obrigatório")
    .refine((value) => typeof value === "string" && isNaN(Number(value)), {
      message: "O campo 'email' não pode ser um número",
    }),
  password: z.string().min(1, "Este campo é obrigatório"),
});

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const googleButtonContainer = useRef<HTMLDivElement>(null);
  const [googleButtonWidth, setGoogleButtonWidth] = useState(0);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const setUser = useUserStore((state) => state.setUser);
  const setIsAuthenticated = useUserStore((state) => state.setIsAuthenticated);
  const [isPasswordHide, setIsPasswordHide] = useState(true);
  // Pega a rota de origem, se houver
  const from = location.state?.from?.pathname || "/dashboard";

  useEffect(() => {
    const token = localStorage.getItem("@EventHub:token");
    if (token) {
      setIsAuthenticated(true);
      navigate(from, { replace: true });
    }
  }, [navigate, setIsAuthenticated, from]);

  useEffect(() => {
    const container = googleButtonContainer.current;
    if (!container) return;

    const updateWidth = () => setGoogleButtonWidth(container.clientWidth);
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    updateWidth();
    return () => observer.disconnect();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});

    try {
      loginSchema.parse(formData);
      const response = await authService.login(formData);
      // Buscar usuário pelo userId da session
      const userId = response.session.userId;
      const user = await userService.getById(userId);
      setUser(user);
      setIsAuthenticated(true);
      notifySuccess({
        title: "Login realizado",
        description: "Bem-vindo ao EventHub!",
      });
      navigate(from, { replace: true });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const formattedErrors: { [key: string]: string } = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            formattedErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(formattedErrors);
      } else {
        notifyError(error, { title: "Erro ao fazer login", fallback: "Verifique suas credenciais e tente novamente." });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fieldClassName =
    "h-12 rounded-xl border-slate-300 bg-slate-50 transition-[border-color,box-shadow] focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-600/25 focus:ring-offset-0 focus-visible:border-indigo-600 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-indigo-600/25 focus-visible:ring-offset-0";

  return (
    <main className="min-h-svh bg-[#f8f8fc] text-eventhub-text lg:grid lg:grid-cols-2">
      <div className="relative hidden h-full min-h-svh overflow-hidden bg-[#130c35] text-white lg:flex lg:flex-col">
        <picture>
          <source media="(min-width: 1024px)" srcSet={auditoriumPhoto} />
          <img alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-b from-[#130c35]/75 via-[#130c35]/15 to-[#130c35]/88" />
        <div className="relative z-10 flex flex-1 flex-col justify-between px-[9%] py-[6vh]">
          <EventHubMark
            tone="white"
            symbolClassName="size-11 bg-gradient-to-br from-eventhub-primary to-indigo-700 ring-1 ring-inset ring-white/20"
            wordClassName="text-3xl"
          />
          <div className="max-w-lg rounded-2xl bg-[#130c35]/50 p-6 ring-1 ring-inset ring-white/20 backdrop-blur-md sm:p-7">
            <h1 className="max-w-[16ch] text-[clamp(2rem,3.2vw,3.25rem)] font-bold leading-[1.08] tracking-[-0.04em]">
              O painel da sua casa de eventos
            </h1>
            <p className="mt-4 max-w-[40ch] text-base leading-relaxed text-white/80">
              Receba pedidos, feche datas e acompanhe cada evento do espaço.
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-3">
              {loginHighlights.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-inset ring-white/25">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-sm font-semibold">{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <section aria-label="Login" className="flex min-h-svh min-w-0 items-center justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[28.5rem] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 sm:p-8">
          <header className="mb-6">
            <div className="mb-5 flex justify-center lg:hidden">
              <EventHubMark symbolClassName="size-11" wordClassName="text-3xl" />
            </div>
            <h1 className="text-2xl font-bold tracking-[-0.03em] lg:hidden">Entrar</h1>
            <p className="hidden text-2xl font-bold tracking-[-0.03em] lg:block">Entrar</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Acesse sua conta para gerir seu espaço
            </p>
          </header>

          <form aria-label="Entrar" onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-semibold">
                E-mail
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="seu@email.com"
                autoComplete="username"
                required
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                value={formData.email}
                onChange={handleChange}
                className={fieldClassName}
              />
              {errors.email && (
                <p id="login-email-error" role="alert" className="text-sm text-red-700">{errors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <label htmlFor="password" className="text-sm font-semibold">
                  Senha
                </label>
                <Link
                  to="/forgot-password"
                  className="rounded-sm text-sm font-medium text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
                >
                  Esqueceu sua senha?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={isPasswordHide ? "password" : "text"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "login-password-error" : undefined}
                  value={formData.password}
                  onChange={handleChange}
                  className={`${fieldClassName} pr-12`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={isPasswordHide ? "Mostrar senha" : "Ocultar senha"}
                  onClick={() => setIsPasswordHide((hidden) => !hidden)}
                  className="absolute inset-y-1 right-1 rounded-lg text-slate-600"
                >
                  {isPasswordHide ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
                </Button>
              </div>
              {errors.password && (
                <p id="login-password-error" role="alert" className="text-sm text-red-700">{errors.password}</p>
              )}
            </div>

            <Button
              type="submit"
              className="h-12 w-full rounded-xl bg-indigo-700 font-semibold transition-all hover:bg-indigo-800 active:scale-[0.99]"
              disabled={isLoading}
            >
              {isLoading ? "Entrando..." : "Entrar"}
            </Button>

            <div className="flex items-center gap-3 text-sm text-slate-500">
              <Separator className="min-w-0 flex-1" />
              <span>ou</span>
              <Separator className="min-w-0 flex-1" />
            </div>
            <div ref={googleButtonContainer} className="flex min-h-12 items-center justify-center overflow-hidden rounded-xl">
              {googleButtonWidth > 0 && (
                <GoogleLogin
                  width={googleButtonWidth}
                  text="continue_with"
                  shape="rectangular"
                  size="large"
                  locale="pt-BR"
                  onSuccess={async (credentialResponse) => {
                    setIsLoading(true);
                    try {
                      // Decodifica o token JWT do Google
                      const [, payload] = credentialResponse.credential.split(".");
                      const userData = JSON.parse(atob(payload));

                      const apiResponse = await authService.loginWithGoogle({
                        googleToken: credentialResponse.credential,
                        userData: {
                          email: userData.email,
                          name: userData.name,
                          googleId: userData.sub,
                          picture: userData.picture,
                          password: credentialResponse.credential,
                        },
                      });

                      // Buscar usuário pelo userId da session
                      const userId = apiResponse.session.userId;
                      const user = await userService.getById(userId);
                      setUser(user);
                      setIsAuthenticated(true);
                      notifySuccess({
                        title: "Login realizado",
                        description: "Bem-vindo ao EventHub!",
                      });
                      navigate(from, { replace: true });
                    } catch (error) {
                      notifyError(error, { title: "Erro ao fazer login com Google", fallback: "Tente novamente mais tarde." });
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  onError={() => {
                    notifyError(undefined, { fallback: "Falha ao fazer login com Google. Tente novamente." });
                  }}
                  useOneTap
                />
              )}
            </div>
          </form>

          <div className="mt-6 text-center text-sm">
            <span className="text-gray-600">Não tem uma conta?</span>{" "}
            <Link
              to="/register"
              className="rounded-sm font-semibold text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
            >
              Criar conta
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
