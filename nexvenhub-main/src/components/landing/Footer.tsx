import { Instagram, Linkedin, Twitter as XIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";


export const Footer = () => {
  const { t } = useTranslation();

  const columns = [
    { title: t("footer.product"), links: [t("nav.marketplace"), "Event Builder", t("nav.ai"), t("nav.pricing")] },
    { title: t("footer.company"), links: ["About", "Blog", "Careers", "Contact"] },
    { title: t("footer.legal"), links: ["Terms", "Privacy", "Cookies", "Legal"] },
    { title: t("footer.resources"), links: ["Help", "API", "Status", t("nav.installApp")] },
  ];

  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="container mx-auto px-4 py-20">

        <div className="mb-16 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-coral text-primary-foreground shadow-glow">
                <span className="font-display text-lg font-bold leading-none">e</span>
              </span>
              <span className="font-display text-2xl font-bold tracking-tight">NexvenHub</span>
            </div>
            <p className="mt-5 max-w-sm text-pretty text-muted-foreground">
              {t("footer.tagline")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { Icon: Instagram, href: "https://instagram.com/nexvenhub", label: "Instagram" },
              { Icon: Linkedin, href: "https://linkedin.com/company/nexvenhub", label: "LinkedIn" },
              { Icon: XIcon, href: "https://x.com/nexvenhub", label: "X" },
            ].map(({ Icon, href, label }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/60 text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-secondary hover:text-foreground">
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>

        </div>

        <div className="grid gap-10 border-t border-border/60 pt-12 md:grid-cols-4">
          {columns.map((col) => (
            <div key={col.title}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{col.title}</div>
              <ul className="mt-5 space-y-3 text-sm text-foreground">
                {col.links.map((l) => (
                  <li key={l}>
                    {l === t("nav.installApp") ? (
                      <Link to="/installer" className="transition-colors hover:text-primary">{l}</Link>
                    ) : (
                      <a href="#" className="transition-colors hover:text-primary">{l}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-20 select-none overflow-hidden border-t border-border/60 pt-12">
          <div className="bg-gradient-coral bg-clip-text text-center font-display text-[14vw] font-bold leading-[0.9] tracking-tighter text-transparent opacity-90 md:text-[18vw]">
            NexvenHub
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border/60 pt-8 text-xs text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} NexvenHub. {t("footer.rights")}</span>
        </div>
      </div>
    </footer>
  );
};
