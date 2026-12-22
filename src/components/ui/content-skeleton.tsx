import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function ContentSkeleton({ label, blocks, className }: {
  label: string;
  blocks: string[];
  className?: string;
}) {
  return (
    <div className={className} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-2">
        {blocks.map((block, index) => (
          <Skeleton key={index} className={cn("motion-reduce:animate-none", block)} />
        ))}
      </div>
    </div>
  );
}

export function QuoteSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Calculando cotação…</span>
      <div className="space-y-2" aria-hidden="true">
        {[0, 1, 2].map((line) => (
          <div key={line} className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-28 motion-reduce:animate-none" />
            <Skeleton className="h-4 w-20 motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
