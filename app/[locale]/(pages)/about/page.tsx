import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IconBrandGithub, IconBrandLinkedin } from "@tabler/icons-react";

import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { InfoCard } from "@/components/info/InfoPage";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { getNamespace, isLocale, translate } from "@/lib/i18n";
import { createMetadata, localizedUrl } from "@/lib/seo";

interface AboutContent {
  title: string;
  intro: string;
  missionTitle: string;
  missionParagraphs: string[];
  featuresTitle: string;
  features: string[];
  openSourceTitle: string;
  openSourceParagraphs: string[];
  repositoryLabel: string;
  developerTitle: string;
  developerLead: string;
  developerName: string;
  developerLinks: {
    github: string;
    linkedin: string;
  };
  contactTitle: string;
  contactLead: string;
}

const CONTACT_EMAIL = "contact@muslim-app.com";
const REPOSITORY_URL = "https://github.com/karreemm/Muslim";
const DEVELOPER_PROFILE_URL = "https://kareem-abdelnabi.vercel.app/";

const DEVELOPER_SOCIAL_LINKS = [
  {
    key: "github",
    href: "https://github.com/karreemm",
    icon: IconBrandGithub,
  },
  {
    key: "linkedin",
    href: "https://www.linkedin.com/in/k-abdelnabii",
    icon: IconBrandLinkedin,
  },
] as const;

function getLinkClass(locale: "ar" | "en") {
  return `font-medium text-primary underline decoration-primary/40 ${
    locale === "ar" ? "underline-offset-8" : "underline-offset-4"
  } transition-colors hover:text-primary/80 hover:decoration-primary`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  return createMetadata({
    locale,
    title: translate(locale, "seo.about.title"),
    description: translate(locale, "seo.about.description"),
    path: "/about",
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const content = getNamespace(locale, "about") as unknown as AboutContent;
  const linkClass = getLinkClass(locale);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: translate(locale, "navbar.home"),
            url: localizedUrl(locale, "/"),
          },
          {
            name: content.title,
            url: localizedUrl(locale, "/about"),
          },
        ]}
      />
      <PageShell width="content">
        <PageHeader title={content.title} subtitle={content.intro} />
        <div className="flex flex-col gap-6">
          <InfoCard
            heading={content.missionTitle}
            paragraphs={content.missionParagraphs}
          />
          <InfoCard heading={content.featuresTitle} items={content.features} />
          <InfoCard
            heading={content.openSourceTitle}
            paragraphs={content.openSourceParagraphs}
          >
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {content.repositoryLabel}:{" "}
              <a
                href={REPOSITORY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                github.com/karreemm/Muslim
              </a>
            </p>
          </InfoCard>
          <InfoCard heading={content.developerTitle}>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {content.developerLead}{" "}
              <a
                href={DEVELOPER_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {content.developerName}
              </a>
              .
            </p>
            <div className="mt-4 flex items-center gap-4">
              {DEVELOPER_SOCIAL_LINKS.map(({ key, href, icon: Icon }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={content.developerLinks[key]}
                  title={content.developerLinks[key]}
                  className="inline-flex items-center justify-center text-primary transition-colors hover:text-primary/80"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" stroke={1.8} />
                </a>
              ))}
            </div>
          </InfoCard>
          <InfoCard heading={content.contactTitle}>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {content.contactLead}{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </InfoCard>
        </div>
      </PageShell>
    </>
  );
}
