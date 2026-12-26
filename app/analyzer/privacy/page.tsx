import Link from "next/link";
import { CONTACT_EMAIL, InfoPage, Section } from "@/components/analyzer/InfoPage";
import { contentLinkClass, contentListClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

const page = {
  path: "/analyzer/privacy",
  title: "Trade Analyzer Privacy: What We Store and Why | FluxTrade",
  description:
    "Free results stay in your browser. See what we save when you buy a full report, who can open it, what Stripe receives, and how to delete it.",
};
export const metadata = pageMetadata(page);

export default function AnalyzerPrivacyPage() {
  return (
    <InfoPage
      path={page.path}
      crumb="Privacy"
      title="Analyzer privacy"
      description="Free results never leave your browser. If you buy a full report, we save it so you can open it again."
    >
      <Section title="What stays in your browser">
        <p>
          For a free result, your files, account names, settings and results are only held on the page while you use it.
          They are never sent to us.
        </p>
        <p>
          When you go to checkout, your trades are saved in this browser&apos;s storage so they&apos;re still there when you
          come back. If you pay, that copy stays until you delete it. If you don&apos;t, the saved copy is removed the
          next time you open the analyzer after 7 days.
        </p>
        <p>
          Anyone who uses the same browser profile can open reports saved in it. On a shared computer, delete them when
          you&apos;re done.
        </p>
      </Section>
      <Section title="What our server receives">
        <p>
          If you don&apos;t pay, nothing about your trades. Starting a checkout sends us only a random report number.
        </p>
        <p>Once you&apos;ve paid for a full report, we save it so you can open it again. That includes:</p>
        <ul className={contentListClass}>
          <li>The files you uploaded for it, including any other accounts in them, and the settings you chose.</li>
          <li>The account name and the evaluation it was checked against.</li>
          <li>The email address you paid with, the report number and the checkout number from Stripe.</li>
          <li>Your FluxTrade account, if you were signed in.</li>
        </ul>
        <p>
          We use this to show you your report and to help if something goes wrong. We don&apos;t sell it. The report is
          stored with Convex, our database provider. Report and checkout numbers may appear in our server logs, but
          trades don&apos;t.
        </p>
        <p>
          As with any website, the companies that host this site and its server receive your IP address and browser details
          when you load a page.
        </p>
      </Section>
      <Section title="Who can open a saved report">
        <p>
          Typing in an email address isn&apos;t enough. You either open a link we send to the address you paid with, or
          sign in to an account that has that address confirmed or that the report was added to. The link works for 60
          minutes, and anyone who has it can see your reports, so don&apos;t forward it.
        </p>
      </Section>
      <Section title="If you email a report">
        <p>
          You can send a link to one paid report to any address you type. It works for 30 days. Anyone who has it can see
          that report and the files behind it, including any other accounts in them, but can&apos;t change it, delete it
          or open your other reports. To end it sooner, delete the report.
        </p>
        <p>
          We don&apos;t add that address to our database or use it for anything else. The email goes through our Google
          mail account, which may keep a copy.
        </p>
      </Section>
      <Section title="What Stripe receives">
        <p>
          Payment happens on Stripe&apos;s own page. Stripe receives what you type there, such as your email address, name
          and card details, along with the random report number. We can see your payment and contact details in Stripe,
          but not your full card number.{" "}
          <a href="https://stripe.com/privacy" className={contentLinkClass} target="_blank" rel="noopener noreferrer">
            Read Stripe&apos;s privacy policy
          </a>
          .
        </p>
      </Section>
      <Section title="Other services on the page">
        <p>Like the rest of this site, the analyzer page uses outside services. The analyzer gives them no trade data.</p>
        <ul className={contentListClass}>
          <li>Clerk, which handles signing in and uses cookies. You don&apos;t need to sign in to use the analyzer.</li>
          <li>Trustpilot, which shows the reviews box at the bottom of the page.</li>
          <li>
            Google Analytics, which uses cookies to count visits and shows us which pages are used. In the EU, the UK and
            some nearby countries, it&apos;s off unless you accept it. Elsewhere it&apos;s on unless you turn it off or
            your browser sends a Global Privacy Control signal. We work out your country from your IP address. We remove
            report and checkout numbers from page addresses before they&apos;re sent to Google. To change your answer,
            choose Cookie settings at the bottom of any page.
          </li>
        </ul>
      </Section>
      <Section title="Your payment link">
        <p>
          After you pay, the page address contains your report and checkout numbers. Someone with that link can&apos;t see
          your trades on another device, but could use your purchase. Keep it to yourself.
        </p>
      </Section>
      <Section title="Deleting your data">
        <p>
          Open{" "}
          <Link href="/analyzer/reports" className={contentLinkClass}>
            your reports
          </Link>{" "}
          and choose Delete. That erases the trades, account name and email address from our database, ends any emailed links, and removes the copy in
          the browser you&apos;re using. We keep the report and checkout numbers, so the report isn&apos;t saved again.
          Copies in other browsers stay until you delete them there. Otherwise, we keep a paid report until you delete it.
        </p>
        <p>
          A deleted report can&apos;t be recovered from us. For questions, or to ask about your payment details, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={contentLinkClass}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>
      <p className="mt-10 text-sm text-muted">
        This page covers the Trade Analyzer only. For the rest of the site, see our{" "}
        <Link href="/privacy" className={contentLinkClass}>
          Privacy Policy
        </Link>
        . Last updated December 25, 2026.
      </p>
    </InfoPage>
  );
}
