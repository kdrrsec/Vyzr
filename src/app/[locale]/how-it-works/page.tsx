import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HowItWorksHome } from "@/components/home/HowItWorksHome";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "HowItWorks" });
  return { title: t("metaTitle") };
}

export default async function HowItWorksPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("HowItWorks");

  return (
    <div className="pb-16 pt-10 md:pt-16">
      <div className="mx-auto mb-12 max-w-6xl px-4 md:mb-16 md:px-6">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tightest text-foreground md:text-6xl">
          {t("pageTitle")}
        </h1>
        <p className="mt-5 max-w-xl text-base text-muted">{t("pageLead")}</p>
      </div>
      <HowItWorksHome variant="page" />
    </div>
  );
}
