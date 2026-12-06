import { Link2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export function CopyLinkButton({ children, ...props }: Omit<ButtonProps, "variant" | "asChild">) {
  return (
    <Button type="button" variant="shareOutline" {...props}>
      <Link2 aria-hidden="true" />
      {children}
    </Button>
  );
}
