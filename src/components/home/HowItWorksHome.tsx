import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { WhatsAppBookLink } from "@/components/layout/WhatsAppBookLink";
import { Accordion } from "@/components/ui/Accordion";
import { PATHS } from "@/lib/routes";

type Props = {
  variant?: "home" | "page";
};

export async function HowItWorksHome({ variant = "home" }: Props) {
  const t = await getTranslations("HowItWorks");
  const isPage = variant === "page";

  const steps = [
    { key: "1", title: t("step1Title"), body: t("step1Body") },
    { key: "2", title: t("step2Title"), body: t("step2Body") },
    { key: "3", title: t("step3Title"), body: t("step3Body") },
  ];

  return (
    <section className={isPage ? "pb-12" : "bg-black/[0.02] py-20 dark:bg-white/[0.02] md:py-24"}>
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        {isPage ? null : (
          <div className="flex items-end justify-between gap-6">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">{t("homeTitle")}</h2>
            <Link
              href={`${PATHS.howItWorks}#delivery-options`}
              className="shrink-0 text-sm font-medium text-muted transition hover:text-accent"
            >
              {t("deliveryTitle")} →
            </Link>
          </div>
        )}

        <ol className={`grid gap-8 md:grid-cols-3 md:gap-10 ${isPage ? "" : "mt-12"}`}>
          {steps.map((s, i) => (
            <li key={s.key} className="border-t border-black/15 pt-5 dark:border-white/15">
              <span className="font-mono text-xs text-accent">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-3 text-base font-semibold text-foreground">{s.title}</p>
              <p className="mt-1.5 text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>

        {isPage ? (
          <div id="delivery-options" className="mt-16 scroll-mt-28 md:mt-20">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-foreground">
              {t("deliveryTitle")}
            </h2>
            <Accordion
              items={[
                { id: "ship", title: t("delivery1Title"), content: <p>{t("delivery1Body")}</p> },
                { id: "source", title: t("deliverySourceTitle"), content: <p>{t("deliverySourceBody")}</p> },
                {
                  id: "dropoff",
                  title: t("delivery2Title"),
                  content: (
                    <>
                      <p>{t("delivery2Body")}</p>
                      <WhatsAppBookLink />
                    </>
                  ),
                },
              ]}
            />
            <p className="mt-6 text-sm text-foreground" role="note">
              <span className="text-accent">{t("deliveryImportantLead")}:</span> {t("deliveryImportantBody")}
            </p>
            <Link
              href={PATHS.customVisor}
              className="btn-accent mt-12 inline-flex px-8 py-4 text-sm font-semibold tracking-wide"
            >
              {t("pageCta")}
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
