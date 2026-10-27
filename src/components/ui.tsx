import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { IconChevronRight } from "./icons";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** The page frame: padding that respects the phone's safe areas, children stacked with a gap. */
export function Screen({
  children,
  className,
  center,
  roomy,
}: {
  children: ReactNode;
  className?: string;
  center?: boolean;
  /** extra space at the top, for welcome and sign-in screens */
  roomy?: boolean;
}) {
  return (
    <main
      className={cx(
        "flex min-h-dvh flex-col gap-4 px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))]",
        roomy ? "pt-[max(5rem,env(safe-area-inset-top))]" : "pt-[max(1.5rem,env(safe-area-inset-top))]",
        center && "justify-center",
        className,
      )}
    >
      {children}
    </main>
  );
}

const buttonBase =
  "inline-flex w-full items-center justify-center gap-2 rounded-full py-[17px] text-[17px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-60";
const variants = {
  primary: "bg-accent text-white active:bg-accent-press",
  secondary: "bg-chip text-chip-ink active:bg-line",
  danger: "bg-danger text-white active:opacity-90",
  outline: "border-2 border-dashed border-accent text-accent",
} as const;

type ButtonProps = {
  variant?: keyof typeof variants;
  href?: string;
  /** with href: replace the history entry instead of adding one */
  replace?: boolean;
  loading?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

export function Button({ variant = "primary", href, replace, loading, className, children, disabled, ...rest }: ButtonProps) {
  const cls = cx(buttonBase, variants[variant], className);
  if (href && !disabled) {
    return (
      <Link href={href} replace={replace} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} disabled={disabled || loading} {...rest}>
      {loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** A small text-style link/button under the main actions. */
export function TextLink({
  href,
  children,
  tone = "sub",
  ...rest
}: { href?: string; children: ReactNode; tone?: "sub" | "accent" | "danger" } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = cx(
    "mx-auto block px-2 py-2 text-center text-sm font-medium",
    tone === "sub" && "text-sub",
    tone === "accent" && "text-accent",
    tone === "danger" && "text-danger",
  );
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}

/** Round chip button that goes back. In right-to-left layouts "back" points right. */
export function BackButton({ href, label = "بازگشت" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-chip text-ink active:bg-line"
    >
      <IconChevronRight size={22} />
    </Link>
  );
}

export function PageHeader({
  title,
  backHref,
  subtitle,
  trailing,
}: {
  title: ReactNode;
  backHref?: string;
  subtitle?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-3">
      {backHref ? <BackButton href={backHref} /> : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-bold leading-snug">{title}</h1>
        {subtitle ? <p className="text-sm text-sub">{subtitle}</p> : null}
      </div>
      {trailing}
    </header>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-card bg-white shadow-card", className)}>{children}</div>;
}

export function Divider() {
  return <div className="h-px bg-line" />;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="px-1 text-sm font-medium text-sub">{children}</h2>;
}

const chipBase = "inline-flex shrink-0 items-center justify-center rounded-full px-4 py-2 text-sm font-medium transition-colors";

export function chipClass(selected?: boolean) {
  return cx(chipBase, selected ? "bg-accent text-white" : "bg-chip text-chip-ink active:bg-line");
}

export function Chip({
  selected,
  href,
  children,
  ...rest
}: { selected?: boolean; href?: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  if (href) {
    return (
      <Link href={href} className={chipClass(selected)} aria-current={selected ? "true" : undefined} replace>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={chipClass(selected)} aria-pressed={selected} {...rest}>
      {children}
    </button>
  );
}

export function Tag({
  tone = "chip",
  children,
}: {
  tone?: "chip" | "accent" | "butter" | "peach" | "ok";
  children: ReactNode;
}) {
  const tones = {
    chip: "bg-chip text-chip-ink",
    accent: "bg-accent text-white",
    butter: "bg-butter text-chip-ink",
    peach: "bg-peach text-chip-ink",
    ok: "bg-[#dcefdc] text-ok",
  } as const;
  return <span className={cx("inline-flex items-center rounded-full px-3 py-1 text-xs font-medium", tones[tone])}>{children}</span>;
}

export function Avatar({
  name,
  size = 40,
  tone = "peach",
  className,
}: {
  name: string | null;
  size?: number;
  tone?: "peach" | "butter" | "accent" | "ink";
  className?: string;
}) {
  const tones = {
    peach: "bg-peach text-ink",
    butter: "bg-butter text-ink",
    accent: "bg-accent text-white",
    ink: "bg-ink text-white",
  } as const;
  const letter = (name ?? "؟").trim().charAt(0) || "؟";
  return (
    <span
      className={cx("grid shrink-0 place-items-center rounded-full font-bold", tones[tone], className)}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden
    >
      {letter}
    </span>
  );
}

export function Stars({ value, size = 16 }: { value: number | null; size?: number }) {
  if (value == null) return null;
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} از ۵`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" className={i <= value ? "text-accent" : "text-line"} fill="currentColor" aria-hidden>
          <path d="M12 2.8l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z" />
        </svg>
      ))}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-2 py-6 text-center">
      <div className="grid h-28 w-28 place-items-center rounded-[36px] bg-butter text-accent">{icon}</div>
      <h2 className="text-[22px] font-bold">{title}</h2>
      {text ? <p className="text-[15px] leading-7 text-sub">{text}</p> : null}
      {children}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
      {children}
    </p>
  );
}

export const inputClass =
  "w-full rounded-[18px] border border-line bg-white px-4 py-4 text-base text-ink outline-none placeholder:text-sub/70 focus:border-accent focus:ring-2 focus:ring-accent/25";

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs leading-5 text-sub">{hint}</p> : null}
    </div>
  );
}

export function Spacer() {
  return <div className="flex-1" />;
}
