import { LegalPage } from "@/components/legal-page";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="December 14, 2026">
      <p>City Reach is a free tool that helps you organize Facebook groups and pages and plan your own posts. By creating an account you agree to these terms.</p>
      <h2>Your account</h2>
      <ul>
        <li>Give a real email address and keep your password private. You are responsible for activity on your account.</li>
        <li>Accounts are free. Members start at the Beginner level; Pro access is free and granted at our discretion, for example to members who earn it as described below.</li>
        <li>We may suspend or close accounts that break these terms or misuse the service.</li>
      </ul>
      <h2>Earned Pro and sharing on the Master List</h2>
      <ul>
        <li>Members can claim free Pro once their Down &amp; Dirty list reaches the number of groups shown in the app. We review each claim and may approve or decline it.</li>
        <li>By claiming Pro you agree that facts about your Down &amp; Dirty groups (name, Facebook link, place, category, niches, size, join and post approval, and posting rules) are shared on the Master List with other members, now and as you add or update Down &amp; Dirty groups.</li>
        <li>Your membership status, favorites, notes, posts, campaigns and posting history are never shared. Entries you shared stay on the Master List if you remove them from your own list; ask us if you want them removed.</li>
        <li>We may edit or remove Master List entries, and may return an account to Beginner if its shared groups are inaccurate.</li>
      </ul>
      <h2>Using Facebook responsibly</h2>
      <ul>
        <li>City Reach does not post to Facebook groups for you. You post yourself and must follow Facebook's rules and each group's rules.</li>
        <li>Group details in City Reach, including the Master List, are recorded at a point in time. Group admins can change rules at any time; always read a group's current rules before posting.</li>
        <li>Do not use City Reach to send spam, misleading content, or anything unlawful.</li>
      </ul>
      <h2>No warranty</h2>
      <p>City Reach is provided as is, without guarantees of availability or accuracy. We are not responsible for actions Facebook or group admins take on your account or posts.</p>
      <h2>Changes and contact</h2>
      <p>We may update these terms; the date above shows the latest version. Questions: {SUPPORT_EMAIL}.</p>
      <p className="text-xs text-[#8b97ab]">Draft text. Have it reviewed by a lawyer before relying on it.</p>
    </LegalPage>
  );
}
