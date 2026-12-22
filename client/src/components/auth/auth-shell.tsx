import { Check } from "lucide-react";

/**
 * Two-column auth layout: the form on the left, a quiet brand panel on the right (desktop only).
 * Used by Register and Login so both pages look the same.
 */
export function AuthShell({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description: string;
  aside: { heading: string; points: string[] };
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[1fr_0.9fr] lg:gap-16 lg:px-8">
      <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-lg lg:justify-self-center">
        <h1 className="text-4xl leading-tight font-semibold sm:text-[2.75rem]">{title}</h1>
        <p className="mt-3 text-base text-muted-foreground">{description}</p>
        <div className="mt-8">{children}</div>
      </div>

      <aside className="relative hidden overflow-hidden rounded-3xl bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-end">
        {/* Pixel grid texture; decorative. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:40px_40px] opacity-[0.08]"
        />
        <div aria-hidden className="absolute top-10 left-10 grid grid-cols-3 gap-1.5">
          {Array.from({ length: 9 }, (_, i) => (
            <span
              key={i}
              className={i % 4 === 0 ? "size-5 rounded-[4px] bg-primary-foreground" : "size-5 rounded-[4px] bg-primary-foreground/25"}
            />
          ))}
        </div>
        <div className="relative">
          <p className="max-w-sm font-heading text-3xl leading-tight font-semibold">{aside.heading}</p>
          <ul className="mt-8 space-y-4">
            {aside.points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-base opacity-90">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary-foreground/15">
                  <Check className="size-3.5" aria-hidden />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
