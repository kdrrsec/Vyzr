import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactForm } from "@/components/contact/ContactForm";
import { Link } from "@/i18n/navigation";
import { PATHS } from "@/lib/routes";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Contact" });
  return { title: t("metaTitle") };
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Contact");

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 md:px-6">
      <h1 className="sr-only">{t("srTitle")}</h1>

      <div>
        <ContactForm />
      </div>

      <p className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
        <span>{t("ctaReplyNote")}</span>
        <Link href={PATHS.faq} className="font-medium text-foreground hover:text-accent">
          {t("openProduct")}
        </Link>
      </p>
    </div>
  );
}
