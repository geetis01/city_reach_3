import { LegalPage } from "@/components/legal-page";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 14, 2026">
      <h2>What we collect</h2>
      <ul>
        <li>Your name, username, email address and a scrambled (hashed) version of your password.</li>
        <li>What you save in City Reach: groups, pages, brands, posts, campaigns and posting history.</li>
        <li>Basic sign-in records (time, IP address, browser) to keep accounts secure.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To run your account: confirming your email, password resets, and important service notices.</li>
        <li>If you ticked “Email me City Reach news and tips”, occasional City Reach updates. You can opt out any time by contacting us.</li>
        <li>We do not sell your information or show ads.</li>
      </ul>
      <h2>Who can see your data</h2>
      <p>Your saved data is private to your account. The site administrator can see member account details (name, username, email, level, sign-up date) to run the service. When you claim earned Pro, the administrator also reviews your Down &amp; Dirty groups, and facts about those groups are shared on the Master List as described in the Terms of Use. Your notes, posts and posting history are never shared.</p>
      <h2>Deleting your account</h2>
      <p>Email {SUPPORT_EMAIL} from your account's address to have your account and data deleted.</p>
      <p className="text-xs text-[#8b97ab]">Draft text. Have it reviewed by a lawyer before relying on it.</p>
    </LegalPage>
  );
}
