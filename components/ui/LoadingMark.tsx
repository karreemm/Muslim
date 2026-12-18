import { MuslimIcon } from "@/components/icons/MuslimLogo";
import { cn } from "./cn";

/** The single loading mark used by every overlay in the app. */
export function LoadingMark({ className }: { className?: string }) {
  return (
    <div className={cn("app-loader-mark", className)} aria-hidden="true">
      <MuslimIcon size={36} className="app-loader-icon" />
    </div>
  );
}
