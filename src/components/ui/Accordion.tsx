import type { ReactNode } from "react";

export type AccordionItem = {
  id: string;
  title: ReactNode;
  content: ReactNode;
};

type Props = {
  items: AccordionItem[];
  headingLevel?: "h2" | "h3";
  className?: string;
};

/** Native <details> keeps answers in the rendered HTML (SEO) and is keyboard accessible without JS. */
export function Accordion({ items, headingLevel = "h3", className = "" }: Props) {
  const Heading = headingLevel;
  return (
    <div className={`border-t border-black/10 dark:border-white/10 ${className}`}>
      {items.map((item) => (
        <details key={item.id} id={item.id} className="group scroll-mt-28 border-b border-black/10 dark:border-white/10">
          <summary className="flex min-h-[3.5rem] cursor-pointer list-none items-center justify-between gap-6 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
            <Heading className="text-sm font-medium text-foreground md:text-base">{item.title}</Heading>
            <span className="relative h-3.5 w-3.5 shrink-0 text-muted transition-colors group-hover:text-foreground" aria-hidden>
              <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
              <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current transition-transform duration-200 group-open:scale-y-0" />
            </span>
          </summary>
          <div className="pb-6 pr-10 text-sm leading-relaxed text-muted">{item.content}</div>
        </details>
      ))}
    </div>
  );
}

/** Renders `\n\n`-separated copy as paragraphs. */
export function Paragraphs({ text }: { text: string }) {
  return (
    <div className="space-y-3">
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}
