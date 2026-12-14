import { Badge } from "@/components/ui/badge";
import { APPROVAL, MEMBERSHIP, TRI } from "@/lib/labels";
import type { ApprovalStatus, MembershipStatus, TriState } from "@/generated/prisma/enums";

export function ApprovalBadge({ value, kind }: { value: ApprovalStatus; kind?: "Join" | "Post" }) {
  const a = APPROVAL[value];
  return <Badge tone={a.tone} dot title={kind ? `${kind}: ${a.label}` : a.label}>{kind ? `${kind}: ` : ""}{a.label}</Badge>;
}
export function MembershipBadge({ value }: { value: MembershipStatus }) {
  const m = MEMBERSHIP[value];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}
export function TriBadge({ value }: { value: TriState }) {
  const t = TRI[value];
  return <Badge tone={t.tone}>{t.label}</Badge>;
}
