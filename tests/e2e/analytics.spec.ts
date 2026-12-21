import { gunzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { z } from "zod";
import { expect, test } from "./fixtures";
import { mockCall, sessionId } from "./mock-call";
import { ANALYTICS_HOST } from "./posthog";

// A deployment has its own PostHog key and host, so there is nothing here to listen to.
test.skip(
  Boolean(process.env.E2E_BASE_URL) || process.env.E2E_POSTHOG_KEY === "",
  "needs the e2e PostHog key",
);
test.use({ permissions: ["microphone"] });

const eventSchema = z.looseObject({ event: z.string(), properties: z.record(z.string(), z.unknown()) });
const batchSchema = z.object({ batch: z.array(eventSchema) });
type Sent = z.infer<typeof eventSchema>;

/** posthog-js sends gzip, or base64 in a form field when it uses a beacon as the page goes away. */
function decode(body: Buffer): string {
  if (body[0] === 0x1f && body[1] === 0x8b) return gunzipSync(body).toString();
  const text = body.toString();
  const beacon = new URLSearchParams(text).get("data");
  return text.startsWith("data=") && beacon ? Buffer.from(beacon, "base64").toString() : text;
}

/** Everything PostHog would have received, in order. */
async function listen(page: Page): Promise<Sent[]> {
  const sent: Sent[] = [];
  // PostHog drops what automated browsers send, so for this test the browser doesn't say it is one.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => undefined });
  });
  await page.route(`${ANALYTICS_HOST}/**`, (route) => {
    const body = route.request().postDataBuffer();
    if (body) sent.push(...batchSchema.parse(JSON.parse(decode(body))).batch);
    return route.fulfill({ json: { status: 1 } });
  });
  return sent;
}

/** One event's own properties, without the ones PostHog adds. */
function propertiesOf(sent: Sent[], name: string, keys: readonly string[]) {
  const found = sent.filter(({ event }) => event === name);
  expect(found, `${name} is sent once`).toHaveLength(1);
  return Object.fromEntries(keys.map((key) => [key, found[0]?.properties[key]]));
}

/** What PostHog keeps in this browser. Next to a "no" only the answer itself may stay. */
const storedNames = (page: Page) =>
  page.evaluate(() =>
    [
      ...Object.keys(localStorage),
      ...Object.keys(sessionStorage),
      ...document.cookie.split("; ").map((cookie) => cookie.split("=")[0] ?? ""),
    ].filter((name) => /^(__)?ph_/.test(name)),
  );
const answers = (names: string[]) => names.every((name) => name.startsWith("__ph_opt_in_out_"));

/** The setting on /privacy. */
const countMyVisits = (page: Page) => page.getByRole("switch", { name: "Count my visits" });

const namesOf = (sent: Sent[]) => sent.map(({ event }) => event);

test("the whole funnel is measured, and nothing said in the call leaves with it", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const sent = await listen(page);
  await mockCall(page, {
    opening: ["Well, hello! I'm Pip, ", "and my notepad is ", "officially OPEN."],
    result: {
      status: "ready",
      characterId: "pip",
      feedback: {
        fixes: [{ said: "I go to the market", better: "I went to the market", why: "It already happened." }],
        bestSentence: "The stallholder remembered my name",
        spokenRange: { low: "A2", high: "B1", evidence: "I go to the market with my sister" },
        fillers: [{ word: "um", count: 2 }],
        report: null,
      },
    },
  });

  // As from a creator's link, with what the platform and a careless sender add to it.
  await page.goto("/?utm_source=tiktok&utm_content=jane%40example.com&ttclid=CLICK123");
  await expect(page.locator("canvas[data-stage]")).not.toHaveAttribute("data-stage", "starting");
  await page.getByRole("button", { name: "Yes" }).click();
  await page.getByRole("link", { name: "Talk to Pip" }).first().click();
  await page.getByRole("button", { name: "Talk to Pip" }).click();
  await expect(page.getByText("notepad", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "End call" }).click();
  await expect(page.getByRole("heading", { name: "1 thing to say better" })).toBeVisible();
  await page.getByRole("link", { name: "Unlock the full report" }).click();
  // The plans can be picked once the page has streamed in, not before (a tap then would be undone).
  await expect(page.getByRole("radio", { name: /^Monthly/ })).toBeEnabled();
  await page.getByText("Monthly").click();

  // Hold the form here: what matters is what it posts, and Stripe isn't part of this test.
  let posted = "";
  await page.route("**/plus**", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posted = route.request().postData() ?? "";
  });
  await page.getByRole("button", { name: "Start 7 days free" }).click();

  await expect.poll(() => namesOf(sent), { timeout: 10_000 }).toContain("checkout_started");
  expect(namesOf(sent)).toEqual([
    "landing_viewed",
    "call_started",
    "call_ended",
    "result_viewed",
    "paywall_viewed",
    "checkout_started",
  ]);
  expect(propertiesOf(sent, "landing_viewed", ["utm_source"])).toEqual({ utm_source: "tiktok" });
  expect(propertiesOf(sent, "call_started", ["character", "is_anonymous"])).toEqual({
    character: "pip",
    is_anonymous: true,
  });
  expect(propertiesOf(sent, "call_ended", ["character", "ended_by"])).toEqual({
    character: "pip",
    ended_by: "user",
  });
  expect(propertiesOf(sent, "result_viewed", ["character", "status", "$pathname"])).toEqual({
    character: "pip",
    status: "ready",
    // The address names a private call, so only its route is sent.
    $pathname: "/result/[id]",
  });
  expect(propertiesOf(sent, "paywall_viewed", ["source"])).toEqual({ source: "result" });
  expect(propertiesOf(sent, "checkout_started", ["plan"])).toEqual({ plan: "monthly" });

  // One visitor from landing to payment: checkout carries the same id for the webhook's event.
  const visitors = new Set(sent.map(({ properties }) => properties.distinct_id));
  expect(visitors.size).toBe(1);
  expect(posted).toContain("analytics_id");
  expect(posted).toContain(String([...visitors][0]));

  // Nobody's words, and no way back to whose call it was.
  const everything = JSON.stringify(sent);
  for (const secret of ["market", "stallholder", "notepad", "sister", "CLICK123", "jane", sessionId])
    expect(everything).not.toContain(secret);
  expect(errors).toEqual([]);
});

test("a used-up free call is counted, with the paywall it leads to", async ({ page }) => {
  const sent = await listen(page);
  await page.route("**/api/voice/session", (route) =>
    route.fulfill({ status: 429, json: { error: "cap_reached" } }),
  );
  await page.goto("/privacy");
  await countMyVisits(page).click();
  await expect(countMyVisits(page)).toBeChecked();
  await page.goto("/talk/pip");
  await page.getByRole("button", { name: "Talk to Pip" }).click();
  await page.getByRole("link", { name: "See Plus" }).click();
  await expect.poll(() => namesOf(sent), { timeout: 10_000 }).toContain("paywall_viewed");
  expect(namesOf(sent)).toEqual(["daily_cap_hit", "paywall_viewed"]);
  expect(propertiesOf(sent, "daily_cap_hit", ["tier", "reason"])).toEqual({
    tier: "free",
    reason: "cap_reached",
  });
  expect(propertiesOf(sent, "paywall_viewed", ["source"])).toEqual({ source: "daily_cap" });
});

test("nothing is stored or sent before an answer, or after a no", async ({ page }) => {
  const sent = await listen(page);
  await page.goto("/");
  const question = page.getByRole("region", { name: "May we count your visit?" });
  await expect(question).toBeVisible();
  // The question waits politely: Pip's own button stays in reach.
  await page.getByRole("link", { name: "Talk to Pip" }).first().click({ trial: true });
  expect(await storedNames(page)).toEqual([]);

  await question.getByRole("button", { name: "No", exact: true }).click();
  await expect(question).toBeHidden();
  await page.reload();
  await expect(page.getByRole("link", { name: "Talk", exact: true })).toBeVisible();
  await expect(question).toBeHidden();

  // The rest of the way to the paywall, where checkout must not get an id either.
  await page.goto("/plus?from=result");
  const plans = page.getByRole("region", { name: "Plans" });
  // The trial's date comes from the browser, so once it shows the form has its final values.
  await expect(plans.getByText("Free until")).toBeVisible();
  await expect(plans.locator('input[name="analytics_id"]')).toHaveValue("");
  expect(answers(await storedNames(page))).toBe(true);
  // Leaving the page flushes whatever PostHog was still holding back.
  await page.goto("/privacy");
  await expect(countMyVisits(page)).not.toBeChecked();
  expect(sent).toEqual([]);
});

test("a yes can be taken back on the privacy page, and the visitor id goes with it", async ({ page }) => {
  const sent = await listen(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect.poll(() => namesOf(sent), { timeout: 10_000 }).toEqual(["landing_viewed"]);
  expect(answers(await storedNames(page))).toBe(false);

  await page.goto("/plus");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(countMyVisits(page)).toBeChecked();
  await page.getByText("Count my visits").click();
  await expect(countMyVisits(page)).not.toBeChecked();
  expect(answers(await storedNames(page))).toBe(true);

  const before = namesOf(sent).length;
  await page.goto("/plus");
  await expect(page.getByRole("button", { name: "Start 7 days free" })).toBeVisible();
  await page.goto("/privacy");
  await expect(countMyVisits(page)).not.toBeChecked();
  expect(namesOf(sent)).toHaveLength(before);
});
