import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Accordion, Paragraphs } from "@/components/ui/Accordion";
import { Link } from "@/i18n/navigation";
import { PATHS } from "@/lib/routes";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Faq" });
  return { title: t("metaTitle") };
}

const FAQ_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export default async function FaqPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Faq");

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:px-6 md:py-20">
      <h1 className="text-4xl font-semibold tracking-tightest text-foreground md:text-5xl">{t("heading")}</h1>
      <Accordion
        className="mt-10"
        headingLevel="h2"
        items={FAQ_IDS.map((n) => ({
          id: `q${n}`,
          title: t(`q${n}`),
          content: <Paragraphs text={t(`a${n}`)} />,
        }))}
      />
      <Link
        href={PATHS.customVisor}
        className="btn-accent mt-12 inline-flex px-8 py-4 text-sm font-semibold tracking-wide"
      >
        {t("cta")}
      </Link>
    </div>
  );
}
