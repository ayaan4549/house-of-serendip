import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { SHOWCASE_LABEL } from "@/data/products";

export function ShowcaseBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-gold-deep/40 bg-card/95 px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-gold-deep",
        className,
      )}
    >
      {SHOWCASE_LABEL}
    </span>
  );
}

export function DemoTag({
  children = "Illustrative demo",
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-secondary-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Notice({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-lg border border-gold-deep/35 bg-secondary/60 p-4 text-sm",
        className,
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{title}</p>
        <div className="mt-1 text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

export function Section({
  children,
  className,
  tone = "plain",
  id,
}: {
  children: ReactNode;
  className?: string;
  tone?: "plain" | "sand" | "teal";
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "py-16 md:py-24",
        tone === "sand" && "bg-secondary/55",
        tone === "teal" && "bg-teal-deep text-primary-foreground",
        className,
      )}
    >
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">{children}</div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  onDark = false,
  className,
}: {
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  onDark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", className)}>
      {eyebrow ? (
        <p className={cn("eyebrow", onDark ? "text-gold" : "text-gold-deep")}>{eyebrow}</p>
      ) : null}
      <h2 className="mt-3 text-4xl leading-[1.08] md:text-5xl">{title}</h2>
      {intro ? (
        <p
          className={cn(
            "mt-4 text-base leading-relaxed md:text-lg",
            onDark ? "text-primary-foreground/80" : "text-muted-foreground",
          )}
        >
          {intro}
        </p>
      ) : null}
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro?: ReactNode;
}) {
  return (
    <div className="border-b bg-secondary/55">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <p className="eyebrow text-gold-deep">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-5xl leading-[1.04] md:text-6xl">{title}</h1>
        {intro ? (
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {intro}
          </p>
        ) : null}
      </div>
    </div>
  );
}
