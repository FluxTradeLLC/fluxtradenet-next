import Link from "next/link";
import type { ReactNode } from "react";
import { CONTACT_EMAIL, Section } from "@/components/analyzer/InfoPage";
import { CookieSettingsButton } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ContentPageLayout } from "@/components/layout/ContentPageLayout";
import { contentLinkClass, contentListClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy Policy — FluxTrade",
  description:
    "What FluxTrade collects when you visit, sign up, subscribe or contact us, which companies receive it, how cookies are used, and how to delete it.",
});

/** Who receives personal data. Keep in step with the services the site and backend use. */
const COMPANIES: [name: string, purpose: string, policy: string][] = [
  ["Clerk", "Accounts and signing in", "https://clerk.com/legal/privacy"],
  ["Stripe", "Payments and subscriptions", "https://stripe.com/privacy"],
  ["Convex", "Our database of subscriptions and paid analyzer reports", "https://www.convex.dev/legal/privacy"],
  ["Netlify", "Hosting this website, and working out your country", "https://www.netlify.com/privacy/"],
  [
    "Google",
    "Email, spam checks on forms (reCAPTCHA), signing in with Google if you choose it, and Google Analytics where it's allowed",
    "https://policies.google.com/privacy",
  ],
  ["Sender", "Our mailing list", "https://www.sender.net/privacy-policy/"],
  ["NinjaTrader", "Licenses for the strategies you subscribe to", "https://ninjatrader.com/privacy"],
  ["Discord", "Your server role, if you give us your username", "https://discord.com/privacy"],
  ["Trustpilot", "The reviews box on our pages", "https://corporate.trustpilot.com/legal/for-everyone/privacy-policy"],
  ["Twitch", "The video player on our live stream page", "https://www.twitch.tv/p/legal/privacy-notice/"],
];

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={contentLinkClass} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function Email() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className={contentLinkClass}>
      {CONTACT_EMAIL}
    </a>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main>
        <ContentPageLayout
          label="Legal"
          title="Privacy Policy"
          description="What we collect, why, who receives it and what you can do about it."
          centered={false}
        >
          <p className="leading-relaxed text-muted">
            This policy covers www.fluxtrade.net, run by FluxTrade, LLC. We decide how the data described here is used.
            For anything about your privacy, email <Email />.
          </p>

          <Section title="What we collect">
            <ul className={contentListClass}>
              <li>
                <strong className="text-white">When you create an account:</strong>{" "}
                your name, email address and password.
                Clerk stores the password, and we can&apos;t see it afterwards. If you sign in with Google, we get your
                name and email address from Google instead.
              </li>
              <li>
                <strong className="text-white">When you subscribe:</strong>{" "}
                your name, email address, what you bought, your
                billing dates and your customer number at Stripe. You can also give us a NinjaTrader email address and a
                Discord username. For some earlier customers we also have a NinjaTrader machine ID or TradingView username.
              </li>
              <li>
                <strong className="text-white">When you pay:</strong>{" "}
                you enter your card details on Stripe&apos;s page. We
                can see your payment and contact details there, but not your full card number.
              </li>
              <li>
                <strong className="text-white">When you ask for the free indicators, or agree to updates:</strong>{" "}
                your name
                and email address.
              </li>
              <li>
                <strong className="text-white">When you contact us:</strong>{" "}
                your name, email address and message.
              </li>
              <li>
                <strong className="text-white">When you use the Trade Analyzer:</strong>{" "}
                nothing about your trades for a
                free result. If you buy a full report, we save it. The{" "}
                <Link href="/analyzer/privacy" className={contentLinkClass}>
                  analyzer privacy page
                </Link>{" "}
                has the details.
              </li>
              <li>
                <strong className="text-white">When you visit any page:</strong>{" "}
                the companies that host our site and server
                receive your IP address and browser details. We use your IP address to work out your country, so we know
                whether to ask about cookies. Our server logs can include email addresses and Discord usernames.
              </li>
            </ul>
          </Section>

          <Section title="Why we use it">
            <ul className={contentListClass}>
              <li>
                To provide what you signed up for: your account, payments, licenses, Discord role, reports and emails about
                them. We need this to carry out our agreement with you.
              </li>
              <li>To send updates and offers, if you agreed to them. Every one has a link to unsubscribe.</li>
              <li>
                To answer your messages, fix problems, and prevent spam and misuse. We have a legitimate interest in keeping
                the service working and safe.
              </li>
              <li>
                To see which pages are used, with Google Analytics. Where the law requires your consent, we ask first.
                Elsewhere, we have a legitimate interest in improving the site.
              </li>
              <li>To keep the tax and accounting records the law requires.</li>
            </ul>
            <p>We don&apos;t sell your personal data, and we don&apos;t use Google Analytics for ads.</p>
          </Section>

          <Section title="Who receives it">
            <p>These companies get only what they need for the job listed. Their own privacy policies are linked.</p>
            <ul className={contentListClass}>
              {COMPANIES.map(([name, purpose, policy]) => (
                <li key={name}>
                  <External href={policy}>{name}</External>: {purpose}.
                </li>
              ))}
            </ul>
            <p>
              Another company hosts our server. If you join our affiliate program, you sign up with PromoteKit, which runs
              it. We may also share data if the law requires it, or with a new owner if the business is sold.
            </p>
            <p>
              These companies may handle your data in the United States and other countries, where privacy laws can differ
              from those where you live.
            </p>
          </Section>

          <Section title="Cookies and browser storage">
            <ul className={contentListClass}>
              <li>
                <strong className="text-white">Needed for the site to work:</strong>{" "}
                Clerk and our own site keep you signed
                in and remember your email address. We also save your cookie choice, and your trades if you go to an analyzer
                checkout.
              </li>
              <li>
                <strong className="text-white">Google Analytics:</strong>{" "}
                cookies whose names start with _ga, which last up
                to two years. They tell us which pages are visited, roughly where visitors are, and what kind of device they
                use. We remove private details, such as report and checkout numbers, from page addresses first.{" "}
                <External href="https://policies.google.com/technologies/partner-sites">
                  How Google uses this data
                </External>
                .
              </li>
              <li>
                <strong className="text-white">Other companies&apos; content:</strong>{" "}
                the Trustpilot reviews box, the
                reCAPTCHA check on forms and the Twitch player come from those companies, which may set their own cookies.
              </li>
            </ul>
            <p>
              In the EU, the UK and some nearby countries, Google Analytics is off unless you accept it. Elsewhere it&apos;s
              on unless you turn it off, or your browser sends a Global Privacy Control signal. You can change your answer at
              any time: <CookieSettingsButton className={`${contentLinkClass} cursor-pointer`} />.
            </p>
          </Section>

          <Section title="How long we keep it">
            <p>
              We keep account and subscription details while you have an account, and afterwards for as long as we need them
              for tax, accounting or a dispute. We keep your address on the mailing list until you unsubscribe, and paid
              analyzer reports until you delete them. We don&apos;t have a fixed period for support emails. You can ask us
              to delete any of this sooner.
            </p>
          </Section>

          <Section title="Your choices and rights">
            <p>
              Email <Email />{" "}
              to ask for a copy of your data, or to have it corrected or deleted. We may need to check that
              it&apos;s you, and may have to keep some records, such as payments, by law. We won&apos;t treat you differently
              for asking.
            </p>
            <p>
              Depending on where you live, such as in the EU, the UK or California, you may have more rights. These can
              include limiting or objecting to how we use your data, moving it to another service, and withdrawing consent.
              You can also complain to your local privacy regulator.
            </p>
          </Section>

          <Section title="Security">
            <p>
              Data is encrypted on its way between your browser and our site, and we limit who can see it. No system is
              completely safe, so use a password you don&apos;t use anywhere else.
            </p>
          </Section>

          <Section title="Children">
            <p>
              FluxTrade isn&apos;t meant for anyone under 18, and we don&apos;t knowingly collect their data. If you think we
              have, email us and we&apos;ll delete it.
            </p>
          </Section>

          <Section title="Changes to this policy">
            <p>
              We&apos;ll post any changes here and update the date below. If a change matters to how we use data we already
              have, we&apos;ll tell you by email or on the site first.
            </p>
          </Section>

          <p className="mt-10 text-sm text-muted">Last updated December 25, 2026.</p>
        </ContentPageLayout>
      </main>
      <Footer />
    </>
  );
}
