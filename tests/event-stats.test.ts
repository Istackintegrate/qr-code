import assert from "node:assert/strict";
import { test } from "node:test";
import { eventStatsResponse, type StatsDeps } from "../src/lib/event-stats-api.ts";
import { busiestBucket, bucketTimes, computeEventStats, pickBucketMinutes, signupsByDay } from "../src/lib/event-stats.ts";

const at = (iso: string) => new Date(`${iso}Z`);
const reg = (created: string, checked: string | null = null) => ({ createdAt: at(created), checkedInAt: checked ? at(checked) : null });

test("stats: happy path counts, rate and capacity", () => {
  const s = computeEventStats(
    [reg("2026-12-10T09:00:00", "2026-12-18T18:02:00"), reg("2026-12-10T10:00:00", "2026-12-18T18:10:00"), reg("2026-12-11T10:00:00"), reg("2026-12-11T11:00:00")],
    8,
  );
  assert.equal(s.registered, 4);
  assert.equal(s.checkedIn, 2);
  assert.equal(s.notYet, 2);
  assert.equal(s.attendanceRate, 50);
  assert.equal(s.capacityUsed, 50);
  assert.equal(s.firstCheckInAt?.toISOString(), "2026-12-18T18:02:00.000Z");
  assert.equal(s.lastCheckInAt?.toISOString(), "2026-12-18T18:10:00.000Z");
});

test("stats: nobody registered gives zeros and no rate, not a division error", () => {
  const s = computeEventStats([], null);
  assert.deepEqual([s.registered, s.checkedIn, s.notYet], [0, 0, 0]);
  assert.equal(s.attendanceRate, null);
  assert.equal(s.capacityUsed, null);
  assert.equal(s.firstCheckInAt, null);
  assert.equal(s.busiest, null);
  assert.deepEqual(s.arrivals.buckets, []);
  assert.deepEqual(s.signups, []);
});

test("stats: registered but nobody arrived", () => {
  const s = computeEventStats([reg("2026-12-10T09:00:00"), reg("2026-12-10T09:30:00")], 10);
  assert.equal(s.attendanceRate, 0);
  assert.equal(s.notYet, 2);
  assert.equal(s.lastCheckInAt, null);
  assert.deepEqual(s.arrivals.buckets, []);
  assert.equal(s.busiest, null);
});

test("stats: everyone arrived is 100 and rates keep one decimal", () => {
  assert.equal(computeEventStats([reg("2026-12-10T09:00:00", "2026-12-18T18:00:00")], null).attendanceRate, 100);
  const third = computeEventStats([reg("2026-12-10T09:00:00", "2026-12-18T18:00:00"), reg("2026-12-10T09:00:00"), reg("2026-12-10T09:00:00")], null);
  assert.equal(third.attendanceRate, 33.3);
});

test("stats: capacity use never shows above 100 and ignores a missing or zero limit", () => {
  assert.equal(computeEventStats([reg("2026-12-10T09:00:00"), reg("2026-12-10T09:00:00"), reg("2026-12-10T09:00:00")], 2).capacityUsed, 100);
  assert.equal(computeEventStats([reg("2026-12-10T09:00:00")], null).capacityUsed, null);
  assert.equal(computeEventStats([reg("2026-12-10T09:00:00")], 0).capacityUsed, null);
});

test("stats: an undone check-in (null) is not counted as an arrival", () => {
  const s = computeEventStats([reg("2026-12-10T09:00:00", "2026-12-18T18:00:00"), reg("2026-12-10T09:00:00", null)], null);
  assert.equal(s.checkedIn, 1);
  assert.equal(s.arrivals.buckets.reduce((sum, b) => sum + b.n, 0), 1);
});

test("arrivals: bucket size grows with the span and never exceeds 24 bars", () => {
  assert.equal(pickBucketMinutes(0), 5);
  assert.equal(pickBucketMinutes(60 * 60_000), 5);
  assert.equal(pickBucketMinutes(3 * 60 * 60_000), 10);
  assert.equal(pickBucketMinutes(6 * 3_600_000), 30);
  assert.equal(pickBucketMinutes(30 * 86_400_000), 1440);
  for (const hours of [0.1, 1, 2, 5, 9, 20, 70, 400, 10_000]) {
    const start = at("2026-12-18T10:00:00").getTime();
    const times = [new Date(start), new Date(start + hours * 3_600_000)];
    const { buckets, bucketMinutes } = bucketTimes(times);
    assert.ok(buckets.length <= 24 || bucketMinutes === 1440, `${hours}h gave ${buckets.length} bars`);
  }
});

test("arrivals: people land in the right bucket and quiet gaps show as zero", () => {
  const { bucketMinutes, buckets } = bucketTimes([at("2026-12-18T18:01:00"), at("2026-12-18T18:04:59"), at("2026-12-18T18:21:00")]);
  assert.equal(bucketMinutes, 5);
  assert.deepEqual(buckets.map((b) => b.n), [2, 0, 0, 0, 1]);
  assert.equal(buckets[0].start.toISOString(), "2026-12-18T18:00:00.000Z");
  assert.equal(buckets[4].start.toISOString(), "2026-12-18T18:20:00.000Z");
  assert.equal(bucketTimes([at("2026-12-18T18:07:00")]).buckets.length, 1);
});

test("arrivals: the order people are given in does not matter", () => {
  const a = [at("2026-12-18T18:30:00"), at("2026-12-18T18:00:00"), at("2026-12-18T18:15:00")];
  assert.deepEqual(bucketTimes(a), bucketTimes([...a].reverse()));
});

test("busiest: the fullest bucket wins, the earliest on a tie, and an empty chart has none", () => {
  const b = (iso: string, n: number) => ({ start: at(iso), n });
  assert.equal(busiestBucket([b("2026-12-18T18:00:00", 1), b("2026-12-18T18:05:00", 4), b("2026-12-18T18:10:00", 2)])?.n, 4);
  assert.equal(busiestBucket([b("2026-12-18T18:00:00", 3), b("2026-12-18T18:05:00", 3)])?.start.toISOString(), "2026-12-18T18:00:00.000Z");
  assert.equal(busiestBucket([]), null);
  assert.equal(busiestBucket([b("2026-12-18T18:00:00", 0)]), null);
});

test("signups: one count per UTC day with quiet days filled in, and only the latest 60 days kept", () => {
  const s = signupsByDay([at("2026-12-10T23:59:00"), at("2026-12-11T00:01:00"), at("2026-12-11T12:00:00"), at("2026-12-13T08:00:00")]);
  assert.deepEqual(s, [{ day: "2026-12-10", n: 1 }, { day: "2026-12-11", n: 2 }, { day: "2026-12-12", n: 0 }, { day: "2026-12-13", n: 1 }]);
  const long = signupsByDay([at("2026-01-01T10:00:00"), at("2026-12-13T08:00:00")]);
  assert.equal(long.length, 60);
  assert.equal(long.at(-1)?.day, "2026-12-13");
  assert.deepEqual(signupsByDay([]), []);
});

test("stats: a very large event does not overflow the stack", () => {
  const base = at("2026-12-18T18:00:00").getTime();
  const rows = Array.from({ length: 150_000 }, (_, i) => ({ createdAt: new Date(base - 86_400_000), checkedInAt: new Date(base + (i % 600) * 1000) }));
  const s = computeEventStats(rows, null);
  assert.equal(s.checkedIn, 150_000);
  assert.equal(s.attendanceRate, 100);
});

const owner = { id: "user-a" };
const sample = { title: "Launch", ...computeEventStats([reg("2026-12-10T09:00:00", "2026-12-18T18:00:00")], 5) };
function deps(over: Partial<StatsDeps> = {}): StatsDeps & { asked: string[][] } {
  const asked: string[][] = [];
  return {
    asked,
    currentUser: async () => owner,
    rateLimit: async () => true,
    getEventStats: async (eventId, userId) => {
      asked.push([eventId, userId]);
      return userId === "user-a" && eventId === "event-1" ? sample : null; // only the owner's own event exists for the caller
    },
    ...over,
  };
}
const errorOf = async (res: Response) => (await res.json()).error as { code: string; message: string };

test("endpoint: the organiser gets the numbers, uncached", async () => {
  const d = deps();
  const res = await eventStatsResponse(d, "event-1");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  const body = await res.json();
  assert.equal(body.registered, 1);
  assert.equal(body.checkedIn, 1);
  assert.equal(body.attendanceRate, 100);
  assert.deepEqual(d.asked, [["event-1", "user-a"]]);
});

test("endpoint: signed-out callers are refused before anything is read", async () => {
  const d = deps({ currentUser: async () => null });
  const res = await eventStatsResponse(d, "event-1");
  assert.equal(res.status, 401);
  assert.equal((await errorOf(res)).code, "unauthorized");
  assert.deepEqual(d.asked, []);
});

test("endpoint: someone else's event and unknown events look the same (404)", async () => {
  const other = deps({ currentUser: async () => ({ id: "user-b" }) });
  const res = await eventStatsResponse(other, "event-1");
  assert.equal(res.status, 404);
  assert.deepEqual(await errorOf(res), { code: "not_found", message: "Event not found." });
  assert.equal((await eventStatsResponse(deps(), "no-such-event")).status, 404);
});

test("endpoint: too many requests get 429 and read nothing", async () => {
  const d = deps({ rateLimit: async () => false });
  const res = await eventStatsResponse(d, "event-1");
  assert.equal(res.status, 429);
  assert.equal((await errorOf(res)).code, "rate_limited");
  assert.deepEqual(d.asked, []);
});

test("endpoint: the rate limit is per person, so one organiser cannot use up another's allowance", async () => {
  const keys: string[] = [];
  await eventStatsResponse(deps({ rateLimit: async (key) => (keys.push(key), true) }), "event-1");
  assert.deepEqual(keys, ["event-stats:user-a"]);
});

test("endpoint: errors never include event data or the caller's details", async () => {
  const res = await eventStatsResponse(deps({ currentUser: async () => ({ id: "user-b" }) }), "event-1");
  const text = JSON.stringify(await res.json());
  assert.ok(!text.includes("Launch") && !text.includes("user-"));
});
