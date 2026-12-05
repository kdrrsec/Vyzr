import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PATHS } from "@/lib/routes";

export async function FinalCta() {
  const t = await getTranslations("FinalCta");

  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-4 text-center md:px-6">
        <h2 className="text-3xl font-semibold tracking-tightest text-foreground md:text-5xl">{t("title")}</h2>
        <Link
          href={PATHS.customVisor}
          className="btn-accent mt-8 inline-flex px-8 py-4 text-sm font-semibold tracking-wide"
        >
          {t("cta")}
        </Link>
      </div>
    </section>
  );
}
