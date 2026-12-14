import "server-only";
import { prisma } from "./db";
import { addDaysToKey, dateKeyInZone, startOfDayInZone } from "./eligibility";
import { DOWN_AND_DIRTY_WHERE, eligibleTodayWhere } from "./opportunity-query";

/** Every number on the dashboard is counted from database records. */
export async function dashboardStats(timeZone: string, now = new Date()) {
  const today = dateKeyInZone(now, timeZone);
  const startToday = startOfDayInZone(today, timeZone);
  const weekday = new Date(today + "T12:00:00Z").getUTCDay(); // week starts Sunday
  const startWeek = startOfDayInZone(addDaysToKey(today, -weekday), timeZone);
  const startMonth = startOfDayInZone(today.slice(0, 8) + "01", timeZone);
  const active = { status: "ACTIVE" as const };
  const [
    states, cities, groups, pages, joined, pendingReq, postApproval, noPostApproval, downDirty,
    postedToday, postedWeek, postedMonth, pendingApproval, queued, activeCampaigns, eligibleNow, statesUsed,
  ] = await Promise.all([
    prisma.state.count(),
    prisma.city.count(),
    prisma.opportunity.count({ where: { ...active, type: "GROUP" } }),
    prisma.opportunity.count({ where: { ...active, type: "PAGE" } }),
    prisma.opportunity.count({ where: { ...active, membershipStatus: "JOINED" } }),
    prisma.opportunity.count({ where: { ...active, membershipStatus: "REQUEST_PENDING" } }),
    prisma.opportunity.count({ where: { ...active, postApproval: "APPROVAL_REQUIRED" } }),
    prisma.opportunity.count({ where: { ...active, postApproval: "NO_APPROVAL" } }),
    prisma.opportunity.count({ where: { ...active, ...DOWN_AND_DIRTY_WHERE } }),
    prisma.postingHistory.count({ where: { status: "POSTED", occurredAt: { gte: startToday } } }),
    prisma.postingHistory.count({ where: { status: "POSTED", occurredAt: { gte: startWeek } } }),
    prisma.postingHistory.count({ where: { status: "POSTED", occurredAt: { gte: startMonth } } }),
    prisma.postingHistory.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.postingQueueItem.count({ where: { status: "READY_TO_POST", queue: { status: "OPEN" } } }),
    prisma.campaign.count({ where: { status: "ACTIVE" } }),
    prisma.opportunity.count({ where: { ...active, ...eligibleTodayWhere(timeZone, now) } }),
    prisma.opportunity.groupBy({ by: ["stateId"], where: active }),
  ]);
  return {
    states, statesUsed: statesUsed.length, cities, groups, pages, total: groups + pages, joined, pendingReq, postApproval, noPostApproval, downDirty,
    postedToday, postedWeek, postedMonth, pendingApproval, queued, pending: pendingApproval + queued, activeCampaigns, eligibleNow,
  };
}

export async function postsByDay(timeZone: string, days = 30, now = new Date()) {
  const today = dateKeyInZone(now, timeZone);
  const startKey = addDaysToKey(today, -(days - 1));
  const rows = await prisma.postingHistory.findMany({
    where: { status: "POSTED", occurredAt: { gte: startOfDayInZone(startKey, timeZone) } }, select: { occurredAt: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) { const k = dateKeyInZone(r.occurredAt, timeZone); map.set(k, (map.get(k) ?? 0) + 1); }
  return Array.from({ length: days }, (_, i) => { const k = addDaysToKey(startKey, i); return { day: k, count: map.get(k) ?? 0 }; });
}
