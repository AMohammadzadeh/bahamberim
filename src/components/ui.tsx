import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { IconAlert, IconChevronRight } from "./icons";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** The page frame: 16 px sides that respect the phone's safe areas, children stacked with a gap. */
export function Screen({
  children,
  className,
  center,
  roomy,
}: {
  children: ReactNode;
  className?: string;
  center?: boolean;
  /** extra space at the top, for sign-in screens */
  roomy?: boolean;
}) {
  return (
    <main
      className={cx(
        "flex min-h-dvh flex-col gap-4 px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))]",
        roomy ? "pt-[max(3.5rem,env(safe-area-inset-top))]" : "pt-[max(0.5rem,env(safe-area-inset-top))]",
        center && "justify-center",
        className,
      )}
    >
      {children}
    </main>
  );
}

// DESIGN.md button.variants: outline tomato-11 (main) · quiet fill (secondary) · danger crimson outline · disabled grey.
// "light" is the Welcome screen's white button over the picture, the only white button in the app.
const buttonBase =
  "inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] text-[17px] font-semibold transition-colors disabled:pointer-events-none";
const variants = {
  primary: "border-[1.5px] border-accent bg-page text-accent active:bg-fill disabled:border-line disabled:text-sub",
  secondary: "bg-fill text-ink active:bg-fill-press disabled:text-sub",
  danger: "border-[1.5px] border-danger bg-page text-danger active:bg-danger-soft disabled:border-line disabled:text-sub",
  light: "bg-white text-[#d13415] active:opacity-90",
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

/** The button look, for an element Button cannot render, such as a link that leaves the app. */
export const buttonClass = (variant: keyof typeof variants, className?: string) => cx(buttonBase, variants[variant], className);

export function Button({ variant = "primary", href, replace, loading, className, children, disabled, ...rest }: ButtonProps) {
  const cls = buttonClass(variant, className);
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

/** A text link or button under the main actions. Accent for links (DESIGN.md accent usage), grey for quiet ones. */
export function TextLink({
  href,
  children,
  tone = "accent",
  ...rest
}: { href?: string; children: ReactNode; tone?: "sub" | "accent" | "danger" } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = cx(
    "mx-auto block px-2 py-2 text-center text-[15px]",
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

/** Back chevron. In right-to-left layouts "back" points right. */
export function BackButton({ href, label = "بازگشت" }: { href: string; label?: string }) {
  return (
    <Link href={href} aria-label={label} className="grid h-11 w-11 shrink-0 place-items-center text-ink">
      <IconChevronRight size={26} />
    </Link>
  );
}

/**
 * DESIGN.md nav.top. Inner screens (with backHref): 17/600 centred title, back chevron on the right, action on the left.
 * Top-level screens: 28/600 title on the right, action on the left.
 */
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
  if (backHref) {
    return (
      <header className="-mx-2 grid min-h-11 grid-cols-[44px_1fr_44px] items-center gap-1">
        <BackButton href={backHref} />
        <div className="min-w-0 text-center">
          <h1 className="truncate text-[17px] font-semibold">{title}</h1>
          {subtitle ? <p className="truncate text-[13px] text-sub">{subtitle}</p> : null}
        </div>
        <div className="flex justify-end">{trailing}</div>
      </header>
    );
  }
  return (
    <header className="flex items-center gap-3 pt-2">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[28px] font-semibold leading-snug">{title}</h1>
        {subtitle ? <p className="text-[15px] text-sub">{subtitle}</p> : null}
      </div>
      {trailing}
    </header>
  );
}

/** A grouped section: hairline outline, no shadow, no fill (DESIGN.md elevation). */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-[10px] border-[0.67px] border-line", className)}>{children}</div>;
}

export function Divider() {
  return <div className="h-[0.67px] bg-line" />;
}

/** A Telegram settings row: content, then a hairline that runs to the screen edge. */
export const settingsRow = "flex min-h-[52px] w-full items-center justify-between gap-3 border-b-[0.67px] border-line py-2.5 text-start";

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cx("text-[13px] text-sub", className)}>{children}</h2>;
}

const chipBase = "inline-flex h-9 shrink-0 items-center justify-center rounded-full px-4 text-sm transition-colors";

/** Filter chip. Selected = tomato-11 fill with page-colour text (DESIGN.md color.selected). */
export function chipClass(selected?: boolean) {
  return cx(chipBase, selected ? "bg-accent text-on-accent" : "bg-fill text-ink active:bg-fill-press");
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

/** High priority is a dot plus the words, never a bare coloured shape (DESIGN.md accent rule 4). */
export function PriorityMarker({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent", className)}>
      <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
      اولویت بالا
    </span>
  );
}

/** A small neutral label; "ok" for done states (visited). Colour never carries the meaning alone: the words do. */
export function Tag({ tone = "neutral", children }: { tone?: "neutral" | "ok"; children: ReactNode }) {
  const tones = { neutral: "bg-fill text-ink", ok: "bg-ok-soft text-ok" } as const;
  return <span className={cx("inline-flex items-center rounded-full px-3 py-1 text-[13px]", tones[tone])}>{children}</span>;
}

/** Initial in a circle (DESIGN.md glyph.initial): people are neutral; a list may pass its own Radix scale. */
export function Avatar({
  name,
  size = 40,
  scale,
  className,
}: {
  name: string | null;
  size?: number;
  /** a Radix scale name from color.list (plum, iris, grass, …); omitted = neutral fill */
  scale?: string;
  className?: string;
}) {
  const letter = (name ?? "؟").trim().charAt(0) || "؟";
  return (
    <span
      className={cx("grid shrink-0 place-items-center rounded-full font-semibold", !scale && "bg-fill text-ink", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        ...(scale ? { background: `var(--${scale}-3)`, color: `var(--${scale}-11)` } : {}),
      }}
      aria-hidden
    >
      {letter}
    </span>
  );
}

/** Five stars: mauve-12 filled, mauve-6 empty (DESIGN.md rating; the accent stays reserved). */
export function Stars({ value, size = 16 }: { value: number | null; size?: number }) {
  if (value == null) return null;
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} از ۵`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" className={i <= value ? "text-ink" : "text-line"} fill="currentColor" aria-hidden>
          <path d="M12 2.8l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z" />
        </svg>
      ))}
    </span>
  );
}

/** Empty states: a title, one grey sentence, one action. No illustration tile (DESIGN.md). */
export function EmptyState({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-2 py-10 text-center">
      <h2 className="text-[22px] font-semibold">{title}</h2>
      {text ? <p className="text-[15px] leading-7 text-sub">{text}</p> : null}
      {children ? <div className="mt-4 w-full">{children}</div> : null}
    </div>
  );
}

/** Form error: crimson with an icon and words, never colour alone (DESIGN.md danger rules 2 and 3). */
export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-danger-soft px-3 py-2.5 text-sm text-danger">
      <IconAlert size={18} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** DESIGN.md field: 48 high, fill, radius 10, no border; focus = tomato-11 1.5 px border. */
export const inputClass =
  "h-12 w-full rounded-[10px] border-[1.5px] border-transparent bg-fill px-3 text-base text-ink outline-none placeholder:text-sub focus:border-accent";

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
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] text-sub">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[13px] leading-5 text-sub">{hint}</p> : null}
    </div>
  );
}

export function Spacer() {
  return <div className="flex-1" />;
}
