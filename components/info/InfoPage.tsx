import type { ReactNode } from "react";

import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";

export interface InfoSectionContent {
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export interface InfoContent {
  title: string;
  intro: string;
  sections: InfoSectionContent[];
}

export function InfoCard({
  heading,
  paragraphs,
  items,
  children,
}: {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  children?: ReactNode;
}) {
  return (
    <section className="surface-card p-6 sm:p-8">
      <h2 className="type-card text-primary">{heading}</h2>
      {paragraphs?.map((paragraph) => (
        <p
          key={paragraph}
          className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base"
        >
          {paragraph}
        </p>
      ))}
      {items?.length ? (
        <ul className="mt-4 list-disc space-y-2 ps-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {children}
    </section>
  );
}

export default function InfoPage({
  content,
  children,
}: {
  content: InfoContent;
  children?: ReactNode;
}) {
  return (
    <PageShell width="content">
      <PageHeader title={content.title} subtitle={content.intro} />
      <div className="flex flex-col gap-6">
        {content.sections.map((section) => (
          <InfoCard key={section.heading} {...section} />
        ))}
        {children}
      </div>
    </PageShell>
  );
}
