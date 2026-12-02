import { cn } from "@/lib/utils";

interface SwaramLogoProps {
  className?: string;
  showSubtitle?: boolean;
}

export function SwaramLogo({ className, showSubtitle = true }: SwaramLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3 select-none", className)}>
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm ring-1 ring-primary/20">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="h-6 w-6"
        >
          {/* Campus pillar + acoustic voice waves */}
          <rect x="6" y="13" width="3.5" height="10" rx="1.75" fill="currentColor" opacity="0.7" />
          <rect x="12" y="8" width="3.5" height="20" rx="1.75" fill="currentColor" />
          <rect x="18" y="5" width="3.5" height="26" rx="1.75" fill="#F97316" />
          <rect x="24" y="10" width="3.5" height="16" rx="1.75" fill="currentColor" />
          <rect x="30" y="14" width="3" height="8" rx="1.5" fill="currentColor" opacity="0.7" />
        </svg>
      </div>
      <div className="flex flex-col leading-tight">
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-extrabold tracking-tight text-foreground">
            Swaram
          </span>
          <span className="font-malayalam text-xs font-semibold text-accent">
            സ്വരം
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
            Christ College of Engineering
          </span>
        )}
      </div>
    </div>
  );
}
