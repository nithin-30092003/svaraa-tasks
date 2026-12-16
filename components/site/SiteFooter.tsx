import type { ReactNode } from "react";
import { FaFacebookF, FaInstagram, FaLinkedin, FaWhatsapp, FaXTwitter } from "react-icons/fa6";
import { FiMail, FiMapPin } from "react-icons/fi";
import { SvaraaLogo } from "./SvaraaLogo";

type FooterLink = { label: string; href: string };

const EXPLORE: FooterLink[] = [
  { label: "About Svaraa", href: "#" },
  { label: "The 7 Svaraas", href: "#" },
  { label: "Why Svaraa", href: "#" },
  { label: "Svaraa Fold", href: "#" },
  { label: "Pricing", href: "#" },
  { label: "Early access", href: "#" },
  { label: "Team", href: "#" },
];

const RESOURCES: FooterLink[] = [
  { label: "FAQs", href: "#" },
  { label: "Contact Us", href: "#" },
  { label: "Careers", href: "#" },
  { label: "My profile", href: "#" },
];

const LEGAL: FooterLink[] = [
  { label: "Privacy Policy", href: "#" },
  { label: "Terms & Conditions", href: "#" },
  { label: "Cookie Policy", href: "#" },
  { label: "Cookie settings", href: "#" },
];

const SOCIALS = [
  { label: "Instagram", href: "#", Icon: FaInstagram },
  { label: "Facebook", href: "#", Icon: FaFacebookF },
  { label: "X", href: "#", Icon: FaXTwitter },
  { label: "LinkedIn", href: "#", Icon: FaLinkedin },
  { label: "WhatsApp", href: "#", Icon: FaWhatsapp },
];

function ColumnHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[13px] font-semibold uppercase tracking-[0.18em] text-svaraa-plum">
      {children}
    </h2>
  );
}

function LinkList({ links }: { links: FooterLink[] }) {
  return (
    <ul className="mt-5 space-y-3">
      {links.map((link) => (
        <li key={link.label}>
          <a
            href={link.href}
            className="text-[15px] text-svaraa-ink/80 transition-colors hover:text-svaraa-plum"
          >
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Shown until the Ask AI icon row (#5) is passed in. */
function AskAiPlaceholder() {
  return (
    <div className="flex gap-4" aria-hidden>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className="size-6 rounded-full border border-dashed border-svaraa-ink/30" />
      ))}
    </div>
  );
}

type SiteFooterProps = {
  /** The "Ask AI about Svaraa" icon row (#5). */
  askAi?: ReactNode;
};

export function SiteFooter({ askAi }: SiteFooterProps) {
  return (
    <footer className="bg-svaraa-cream text-svaraa-ink">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_0.8fr] lg:gap-10 lg:px-10">
        {/* Brand */}
        <div className="max-w-sm">
          <a href="#" className="inline-flex items-center gap-2.5 text-svaraa-plum" aria-label="Svaraa home">
            <SvaraaLogo className="size-9" />
            <span className="text-[28px] leading-none tracking-tight">svaraa</span>
          </a>
          <p className="mt-6 text-[15px] leading-relaxed text-svaraa-ink/80">
            An AI-powered, voice-first wearable platform for older adults and the families who care
            for them.
          </p>
          <a
            href="mailto:hello@svaraa.ai"
            className="mt-6 flex items-center gap-3 text-[15px] hover:text-svaraa-plum"
          >
            <FiMail className="size-4 shrink-0 text-svaraa-rose" aria-hidden />
            hello@svaraa.ai
          </a>
          <address className="mt-4 flex gap-3 text-[13px] not-italic leading-relaxed text-svaraa-ink/75">
            <FiMapPin className="mt-1 size-4 shrink-0 text-svaraa-rose" aria-hidden />
            <span>
              Svaraa, Kellan Heights, Karthik Nagar,
              <br />
              Outer Ring Road, Marathahalli,
              <br />
              Bengaluru 560037, Karnataka
            </span>
          </address>
        </div>

        {/* Explore */}
        <nav aria-label="Explore">
          <ColumnHeading>Explore</ColumnHeading>
          <LinkList links={EXPLORE} />
        </nav>

        {/* Resources + Ask AI + Social */}
        <div>
          <nav aria-label="Resources">
            <ColumnHeading>Resources</ColumnHeading>
            <LinkList links={RESOURCES} />
          </nav>

          <section className="mt-5" aria-labelledby="ask-ai-heading">
            <h3 id="ask-ai-heading" className="text-[15px] font-medium">
              Ask AI about Svaraa
            </h3>
            <div className="mt-3">{askAi ?? <AskAiPlaceholder />}</div>
          </section>

          <section className="mt-5" aria-labelledby="social-heading">
            <h3 id="social-heading" className="text-[15px] font-medium">
              Visit our Social Media
            </h3>
            <ul className="mt-3 flex items-center gap-4">
              {SOCIALS.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    aria-label={label}
                    title={label}
                    className="block text-svaraa-ink transition-colors hover:text-svaraa-plum"
                  >
                    <Icon className="size-6" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Legal */}
        <nav aria-label="Legal">
          <ColumnHeading>Legal</ColumnHeading>
          <LinkList links={LEGAL} />
        </nav>
      </div>
    </footer>
  );
}
