import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function SellerLoading({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <div role="status" aria-live="polite" aria-busy="true" className={className}>
    <span className="sr-only">{label}</span>
    {children}
  </div>;
}

export function SellerLoadingBar({ className }: { className: string }) {
  return <Skeleton aria-hidden="true" className={cn("motion-reduce:animate-none", className)} />;
}

export function SellerCardGridSkeleton({ label, profiles = false }: { label: string; profiles?: boolean }) {
  return (
    <SellerLoading label={label} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((index) => (
        <div key={index} className="space-y-3 rounded-2xl border bg-white p-5" aria-hidden="true">
          {profiles && <SellerLoadingBar className="h-10 w-10 rounded-lg" />}
          <SellerLoadingBar className="h-5 w-1/2" />
          <SellerLoadingBar className="h-4 w-3/4" />
          {profiles && <SellerLoadingBar className="h-9 w-24" />}
        </div>
      ))}
    </SellerLoading>
  );
}

export function SellerNoticeRowsSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <SellerLoading label={label} className="divide-y rounded-2xl border bg-white px-5 shadow-sm">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-4" aria-hidden="true">
          <SellerLoadingBar className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <SellerLoadingBar className="h-4 w-3/5 max-w-52" />
            <SellerLoadingBar className="h-3 w-2/5 max-w-28" />
          </div>
          <SellerLoadingBar className="h-4 w-4 rounded-full" />
        </div>
      ))}
    </SellerLoading>
  );
}

export function SellerBudgetRowsSkeleton({ label, count = 2 }: { label: string; count?: number }) {
  return (
    <SellerLoading label={label} className="grid gap-3">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-2 rounded-2xl border bg-white px-5 py-4" aria-hidden="true">
          <SellerLoadingBar className="h-5 w-2/3 max-w-48" />
          <SellerLoadingBar className="h-4 w-24" />
          <SellerLoadingBar className="h-6 w-28" />
        </div>
      ))}
    </SellerLoading>
  );
}

export function SellerFieldSkeleton({ label, fields = 1 }: { label: string; fields?: number }) {
  return (
    <SellerLoading label={label} className="max-w-2xl space-y-4 rounded-2xl border bg-white p-5">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="space-y-1.5" aria-hidden="true">
          <SellerLoadingBar className="h-4 w-2/5 max-w-48" />
          <SellerLoadingBar className="h-10 w-full" />
        </div>
      ))}
      <SellerLoadingBar className="h-10 w-32" />
    </SellerLoading>
  );
}

export function SellerDetailSkeleton({ profile = false }: { profile?: boolean }) {
  return (
    <SellerLoading label={profile ? "Buscando dados do perfil" : "Buscando dados da proposta"} className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl border bg-white p-5" aria-hidden="true">
        {profile && <SellerLoadingBar className="h-16 w-16 shrink-0 rounded-xl" />}
        <div className="flex-1 space-y-3">
          <SellerLoadingBar className="h-6 w-2/3 max-w-56" />
          <SellerLoadingBar className="h-4 w-1/2 max-w-36" />
          <SellerLoadingBar className="h-4 w-3/4 max-w-72" />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border bg-white p-5" aria-hidden="true">
        <SellerLoadingBar className="h-5 w-32" />
        {profile ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((index) => <SellerLoadingBar key={index} className="h-12 rounded-lg" />)}
          </div>
        ) : (
          <div className="divide-y">
            {[0, 1].map((index) => <div key={index} className="flex justify-between gap-3 py-3">
              <SellerLoadingBar className="h-4 w-36" /><SellerLoadingBar className="h-4 w-12" />
            </div>)}
          </div>
        )}
      </div>
      {profile && <div className="space-y-3 rounded-2xl border bg-white p-5" aria-hidden="true">
        <SellerLoadingBar className="h-5 w-36" />
        <SellerLoadingBar className="h-10 max-w-xs" />
        <SellerLoadingBar className="h-10 w-32" />
      </div>}
    </SellerLoading>
  );
}

export function SellerPanelSkeleton() {
  return (
    <SellerLoading label="Preparando o painel do vendedor" className="flex min-h-screen bg-eventhub-background">
      <aside aria-hidden="true" className="hidden w-60 shrink-0 flex-col border-r bg-white lg:flex">
        <div className="flex h-16 items-center border-b px-4"><SellerLoadingBar className="h-5 w-28" /></div>
        <div className="space-y-3 p-4">
          <SellerLoadingBar className="h-3 w-20" />
          {[0, 1, 2, 3].map((index) => <SellerLoadingBar key={index} className="h-9 w-full" />)}
        </div>
      </aside>
      <div className="min-w-0 flex-1" aria-hidden="true">
        <div className="flex h-16 items-center justify-between gap-4 border-b bg-white px-4 sm:px-6">
          <SellerLoadingBar className="h-6 w-36" />
          <SellerLoadingBar className="h-8 w-16" />
        </div>
        <div className="space-y-4 p-4 sm:p-6 lg:p-8">
          <div className="rounded-3xl border bg-white p-4"><SellerLoadingBar className="h-10 w-full max-w-xs rounded-full" /></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((index) => <div key={index} className="space-y-3 rounded-2xl border bg-white p-5">
              <SellerLoadingBar className="h-5 w-1/2" />
              <SellerLoadingBar className="h-4 w-3/4" />
            </div>)}
          </div>
        </div>
      </div>
    </SellerLoading>
  );
}
