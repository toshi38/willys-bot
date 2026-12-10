import { z } from "zod";
import { runClaude } from "../core/claude.ts";
import type { Context } from "../core/context.ts";
import { loadHousehold, memberByLogin } from "../core/household.ts";
import type { Week } from "../core/store.ts";
import { orderedWeeks } from "../mcp/tools.ts";
import {
  address,
  addressedTo,
  automated,
  classifyReply,
  getReceived,
  listReceived,
  planToken,
  replyText,
  senderAuthenticated,
  type ReceivedEmail,
} from "../notify/email.ts";
import { describePicks, parsePicks, picking, pickProblem, setPicks } from "./picks.ts";
import { sendSurvey } from "./survey.ts";
import { editable, localDate, postChanges, tellHousehold, toSlack } from "./week.ts";
import { afterChange, announceChanges, answerOrderChange, decide, expireWeeks, orderState, pendingOrderChange, planWeek, redraftWeek, renderWeek, type OrderState } from "./weekly.ts";

// Email to the bot's address, read from Resend on a timer. Only mail from a
// household member whose domain the receiving server verified is acted on;
// everything else is recorded as ignored and gets no answer.
//
// A plain yes or no on a week waiting for a decision approves or skips it.
// Anything else goes to Claude with the week, list, pantry and preferences
// tools: it makes just the changes the email asks for and replies with
// what it did, and the updated plan when the week changed.

const MAX_ATTEMPTS = 3;
const LOOKBACK_DAYS = 7;
const SINCE_KEY = "mail.since";

export async function handleInbox(ctx: Context, opts: { dryRun?: boolean } = {}): Promise<string[]> {
  const { store, household } = ctx;
  const bot = household.config.mail.address;
  // Mail from before the first run is left alone; after that, a week back
  // covers any downtime.
  let start = store.get(SINCE_KEY);
  if (!start) {
    start = new Date().toISOString();
    if (!opts.dryRun) store.set(SINCE_KEY, start);
  }
  const since = new Date(Math.max(new Date(start).getTime(), Date.now() - LOOKBACK_DAYS * 86_400_000));
  if (!opts.dryRun) {
    await expireWeeks(ctx);
    // Catch the Slack post up on changes it missed (the gateway was down).
    const open = store.openWeek();
    if (open) await toSlack(() => announceChanges(ctx, open.id));
  }
  // The day before pickup: how was the food from the last one?
  if (!opts.dryRun) {
    const asked = await sendSurvey(ctx).catch((err: unknown) => `Survey failed: ${err instanceof Error ? err.message : err}`);
    if (asked) console.log(asked);
  }
  const log: string[] = [];
  const received = (await listReceived(household, since)).filter((e) => addressedTo(e, bot)).reverse();
  for (const summary of received) {
    const seen = store.mailRecord(summary.id);
    if (seen && seen.status !== "retry") continue;
    const email = await getReceived(household, summary.id);
    const from = address(email.from);
    const base = { id: email.id, receivedAt: email.created_at, sender: from, subject: email.subject ?? "" };
    const member = memberByLogin(household, from);
    const refusal = !member
      ? "not a household member"
      : !senderAuthenticated(email)
        ? `sender not verified (${JSON.stringify(email.authentication)})`
        : automated(email)
          ? "automated reply"
          : null;
    if (refusal) {
      log.push(`${email.id} from ${from}: ignored, ${refusal}`);
      if (!opts.dryRun) store.recordMail({ ...base, status: "ignored", attempts: 0, note: refusal });
      continue;
    }
    if (opts.dryRun) {
      log.push(`${email.id} from ${member!.name}: would handle "${email.subject}": ${replyText(email).slice(0, 80)}`);
      continue;
    }
    const attempts = (seen?.attempts ?? 0) + 1;
    try {
      const done = await handleEmail(ctx, email, member!.name, from);
      store.recordMail({ ...base, status: "handled", attempts, note: done.join("; ") });
      log.push(...done);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const final = attempts >= MAX_ATTEMPTS;
      store.recordMail({ ...base, status: final ? "failed" : "retry", attempts, note: message });
      log.push(`${email.id} from ${member!.name}: attempt ${attempts} failed: ${message}`);
      if (final) {
        await tellHousehold(ctx, {
          subject: reSubject(email.subject),
          inReplyTo: email.message_id,
          markdown: `Sorry ${member!.name}, I could not handle this email after ${attempts} tries, so nothing was changed. Stephen can see why in the bot's log.\n\n(${message.slice(0, 300)})`,
        });
      }
    }
  }
  if (!opts.dryRun) await toSlack(() => postChanges(ctx));
  return log;
}

// Once a decision has been acted on or Claude has made its changes, the
// email counts as handled even if telling the household fails afterwards:
// trying it again would repeat the changes.
async function handleEmail(ctx: Context, email: ReceivedEmail, name: string, from: string): Promise<string[]> {
  const { store } = ctx;
  const text = replyText(email);
  const token = planToken(email.subject ?? "");
  const answered = token ? store.weekByToken(token) : null;
  const log: string[] = [];
  const settle = async (what: string, f: () => Promise<unknown>) => {
    try {
      await f();
    } catch (err) {
      log.push(`${email.id}: ${what} failed: ${err instanceof Error ? err.message : err}`);
    }
  };

  if (answered?.status === "open") {
    // "1, 3, 5" picks those dishes; "1, 3, 5 yes" also orders them.
    const picks = picking(ctx, answered) ? parsePicks(text, store.dishes(answered.id).length) : null;
    if (picks) {
      setPicks(ctx, answered, picks.numbers, from);
      log.push(`${email.id}: ${describePicks(ctx, answered, from)}`);
      if (picks.order) {
        await settle("approving", async () => log.push(...(await decide(ctx, store.week(answered.id)!, "approve", from))));
      } else {
        await settle("updating", () => announceChanges(ctx, answered.id, { emailIntro: `${describePicks(ctx, answered, from)}${newToFoodBot(ctx) ? " Reply **yes** to order them." : ""}`, inReplyTo: email.message_id }));
      }
      return log;
    }
    const decision = classifyReply(text);
    const problem = decision.kind === "approve" ? pickProblem(ctx, answered) : null;
    if (problem) {
      await settle("replying", () => tellHousehold(ctx, { subject: reSubject(email.subject), markdown: problem, inReplyTo: email.message_id }));
      log.push(`${email.id}: approval refused, nothing picked`);
      return log;
    }
    if (decision.kind !== "change") {
      // A failed approval tells the household itself (see apply).
      await settle(decision.kind === "approve" ? "approving" : "skipping", async () => log.push(...(await decide(ctx, answered, decision.kind === "approve" ? "approve" : "skip", from))));
      return log;
    }
  }

  // A reply about a closed week is about the current shop, if any.
  const week = answered && editable(answered) ? answered : (store.currentWeek(localDate(new Date())) ?? answered);
  // A plain yes or no answers a waiting question about changing the placed
  // order at today's prices.
  const answer = week?.status === "applied" && editable(week) && pendingOrderChange(ctx, week.id) ? classifyReply(text).kind : "change";
  if (week && answer !== "change") {
    const note = await answerOrderChange(ctx, week, answer === "approve");
    log.push(`${email.id} from ${name}: ${answer === "approve" ? "agreed to" : "declined"} the order change: ${note.slice(0, 120)}`);
    await settle("replying", () => tellHousehold(ctx, { subject: reSubject(email.subject), markdown: note, inReplyTo: email.message_id }, `**${name} emailed:** ${quote(text)}\n\n${note}`));
    return log;
  }
  const order = week?.status === "applied" && editable(week) ? await orderState(ctx, week) : null;
  const outcome = await runIntake(ctx, { name, via: "email", subject: email.subject ?? "", text, week, order, thread: [] });
  log.push(`${email.id} from ${name}: ${outcome.summary}`);
  let reply = outcome.reply;
  if (outcome.redraft) {
    await settle("redrafting", async () => {
      const result = week?.status === "open" ? await redraftWeek(ctx, week, outcome.redraft, from) : await planWeek(ctx, { instructions: outcome.redraft });
      log.push(result.message);
      if (!result.done) reply = `${reply}\n\n(I could not start new dishes: ${result.message}.)`.trim();
    });
  }
  const asked = askedDecision(ctx, week, outcome);
  if (asked && "problem" in asked) reply = `${reply}\n\n${asked.problem}`.trim();
  let shown = false;
  if (week && !outcome.redraft) {
    await settle("updating", async () => {
      const done = await afterChange(ctx, week.id, order, { emailIntro: reply, inReplyTo: email.message_id });
      shown = done.emailed;
      if (done.note) reply = `${reply}\n\n${done.note}`.trim();
    });
  }
  if (!shown && reply) {
    await settle("replying", () =>
      tellHousehold(ctx, { subject: reSubject(email.subject), markdown: reply, inReplyTo: email.message_id }, `**${name} emailed:** ${quote(text)}\n\n${reply}`),
    );
  }
  // A failed approval tells the household itself (see apply).
  if (asked && "kind" in asked) await settle(asked.kind === "approve" ? "approving" : "skipping", async () => log.push(...(await decide(ctx, ctx.store.week(week!.id)!, asked.kind, from))));
  return log;
}

// What a decision in intake's answer comes to for a week: the decision to
// act on, or the reason it cannot be acted on, to add to the reply. Nothing
// when the answer decides nothing or the week is not waiting for a decision.
export function askedDecision(ctx: Context, week: Week | null | undefined, outcome: { decision: string; redraft: string }): { kind: "approve" | "skip" } | { problem: string } | null {
  if (!week || !outcome.decision || outcome.redraft) return null;
  const now = ctx.store.week(week.id);
  if (now?.status !== "open") return null;
  if (outcome.decision === "skip") return { kind: "skip" };
  const problem = pickProblem(ctx, now);
  return problem ? { problem } : { kind: "approve" };
}

export const IntakeOutput = z.object({
  reply: z.string().default(""),
  redraft: z.string().default(""),
  decision: z.enum(["", "order", "skip"]).catch("").default(""),
  summary: z.string().default("handled"),
});

const INTAKE_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "Your answer to the household saying what you changed, or answering the question. Empty when the message asks nothing of you." },
    redraft: { type: "string", description: "Only when the person wants a whole new set of dishes, or a plan when none exists: instructions for the planner. Otherwise empty." },
    decision: { type: "string", enum: ["", "order", "skip"], description: "Only when this message plainly tells you to place the order (order) or to skip the week (skip), and the week is waiting for a decision. Otherwise empty." },
    summary: { type: "string", description: "One line for the operator's log." },
  },
  required: ["reply", "redraft", "decision", "summary"],
};

const SYSTEM_PROMPT = `You are food-bot, the assistant for a household's weekly grocery shop at Willys, a Swedish supermarket. A message from a household member has reached you, by email or in Slack. Read it first and decide what, if anything, it asks of you. When it asks for something, do that with your tools, then write a short, friendly reply.

Is it for you?
- In Slack the household also talks to each other where you can see it. A message that speaks to another member ("Anna, can you pick some dishes?"), answers another member, or is about something other than the shop, the pantry or the food is not for you. Change nothing and leave reply empty.
- Doing nothing is a correct outcome. Never look for a task in a message that gives you none: silence is better than a guess, and much better than a change nobody asked for.
- Members also talk over the shop with each other: whether to order this week, how many dishes, what is left at home to cook. A message that agrees with or answers what another member just said ("sure, we still have last week's soup to cook") is part of their talk, even though it is about food. Until one of them tells you what to do, change nothing and leave reply empty: no "noted", and no summary of where the week stands.
- A remark that asks nothing ("ok", "thanks", "haha", "sounds good") needs no change. Leave reply empty, or write one short line when they spoke to you.
- When a member says you got it wrong or answered something that was not meant for you, put back what you changed if the thread shows what it was, and say so in one line. Do not guess at other things they might want fixed.
- An email or a message from the web UI is always for you.

What you can change:
- The shopping list (list_add, list_update, list_remove): things to buy in the next order. Use search_products when they name a specific product.
- The pantry (pantry_set, pantry_remove): what they keep at home. "We are out of X" or "running low on Y" belongs here unless they need it this week.
- The preferences (preferences_view, then preferences_update): dietary rules, likes and dislikes, staples, budget and habits. Keep everything that still holds and change only what they told you. Celiac and allergy rules can be tightened from a message but never loosened without the person saying so plainly.
- What a member says they want or do not want in general ("I don't want vegetarian", "never X", "more fish", "too spicy") is a lasting preference, even when they say it about this week's plan: save it with preferences_update, and change this week too when it applies. Only treat it as this week alone when they say so ("this week", "for once").
- This week's shop (week_view, week_add_item, week_set_quantity, week_remove_item, dish_add, dish_remove, recipe_view): once a week is drafted, change it here, one item or dish at a time. Change exactly what they asked and nothing else: everything you do not touch stays as it is. Things to buy this week go straight into the week with week_add_item; the shopping list is for later weeks, or when no week is open.
- When a week is open and a member lists what they have at home, above all after seeing what is about to be ordered, they mean: do not buy it. Take each thing out of this week's shop wherever it is, in picked dishes, basics and members' requests alike; when they give an amount ("3 carrots"), buy that much less. Something they have only some of and may need more of ("we have 200 g, might need more") stays, with more added when the dish needs it. Do all of that first, then say what you took out, and ask only about what you could not work out.
- To swap a dish: dish_remove it, dish_add the new one with its recipe (or a known recipeId), then week_add_item its ingredients with the new dish's id. Search for real products and follow the preferences, above all the dietary rules.
- Items with source "request" were asked for by a member. Never remove or change one unless a member asks for that; when a member asks to remove something, remove all of it, whoever first asked for it.
- The tools refuse products of an avoided brand, and products with gluten for a dish, judged from their Willys ingredients and gluten-free labels, or from the name when Willys lists no ingredients. Pick another product; only if the error allows an exception and there is truly no other, state it. A member's own request (no dish) is bought as they ask, gluten or not: they know who it is for. When they ask for something gluten free, pick one that is.
- Ingredients and allergens (product_info): Willys lists each product's Innehållsförteckning. When anyone asks what a product contains, or whether it is safe for an allergy or celiac disease, look it up there and answer from it rather than telling them to check the pack. The list includes any trace warning the maker declares ("Kan innehålla spår av ..."), so a list with no gluten and no trace warning is gluten free by the household's rules: say so plainly. Only when ingredients is null, say Willys lists none.
- Food already bought (past_weeks, recipe_view): after pickup, the week they are cooking from is under Recent weeks, not This week's shop. When they ask for the recipes, what to cook, or what they ordered, answer from there: past_weeks with the pickup date gives each dish's full recipe. Asking about recipes is never a reason to plan or order new food.
- A dish for a coming week (dish_wish_add, dish_wish_remove): when they want to cook a certain dish and it cannot go into this week's shop, because no week is planned yet, this week is already ordered, or they say next week or later. It is saved, and the planner makes it one of the dishes of the next week it plans. Tell them it is saved for the next plan. Leave redraft empty for this: the plan comes on its usual day. When a week is open for changes and they want the dish this week, use dish_add instead.
- A whole new set of dishes, or a plan when no week exists and they ask for one now: only then, put instructions for the planner in redraft. Requests are kept.
- Ordering or skipping the week (decision): a week waiting for a decision is ordered by a member's yes or the Approve or Order picked button, and skipped by their no or the Skip button. When this message itself plainly tells you to place the order ("place the order", "order it", "go ahead and order") or to skip the week ("skip this week", "we do not need a shop this week"), first make any changes it also asks for, then set decision to order or skip. The order is placed, or the week skipped, right after your reply, and the household is told how it went: say that you are placing the order or skipping the week, never that it is done. Anything less plain is not a decision: "ok", "looks good" or "no" next to a request or a question, or something said earlier in the thread. Then leave decision empty. Never say the week is ordered or skipped when it is still waiting for them.
- Picking dishes (dish_pick): when the week has more suggestions than the household cooks, they pick the ones they want and only picked dishes are ordered. "Let's do the chili and the curry" picks those two; leave the others as they are unless they say otherwise. Ordering is still their yes or the Order picked button.
- A change to part of a dish (its sauce, a side, one ingredient) keeps that dish: change that part and leave the dish picked. It is never a reason to cook another dish instead.
- A dish a member picked stays picked, and stays in the week, until a member plainly says to drop it or names the dish to cook instead of it. When a message could be about another dish than the one they picked ("no, the one with ..."), change no picks and no dishes: ask in one short question which dish they mean.
- Ratings (dish_rate): when someone says how a dish they cooked was ("the curry was amazing", "2: 3, too dry"), rate that dish from Recent weeks or this week: their stars from 1 to 5 and their words as the comment. Without a number, turn their words into stars (loved it 5, good 4, fine 3, not great 2, awful 1) and say in your reply what you recorded. Numbers in a reply to the "How was the food" email are the dishes' numbers in that email, which follow the order in Recent weeks.

Rules:
- Only act on what the message asks. If something is ambiguous, do the safe part and ask about the rest in your reply.
- Your own earlier replies in the thread show how you read a message then, and that reading may be the mistake. Go by what the members wrote, not by what you said they meant.
- Your reply goes to every household member. Say concretely what you changed. Keep it short.
- The household knows how you work, unless the message below says they are new to you. Never explain how to use you: no "say ... to order", "reply yes", "tap the button" or "to skip, ...", no list of what you can do, and no recap of where the week stands that nobody asked for. Say what you did or answer what they asked, and stop there.
- Write in the language the person wrote in. Never use em dashes or en dashes; use commas, colons or full stops.`;

// What Claude is told about an approved week's order.
function orderStateText(order: OrderState | null, asked: boolean): string {
  if (order && !order.placed) {
    return `approved: the Willys cart is filled but the order is not placed yet${order.closeTime ? ` (it must be placed before ${order.closeTime})` : ""}. Changes you make to the week are copied to the cart automatically`;
  }
  const placed = order?.order;
  if (placed?.editable) {
    return `approved and the order is placed on willys.se, where it can still be changed${placed.closes ? ` until ${placed.closes}` : ""}. Make the changes they ask for in the week as usual. After your reply the week's changes are applied to the placed order for them, and a line saying how that went is added below your reply: do not say yourself that the order is or is not changed, and do not send them to willys.se. When they only ask to change or update the placed order, you need no tool: say you are on it. A changed order is charged at today's prices; if those have moved since it was placed, they are asked before anything is changed${asked ? ". They have been asked that about an earlier change and have not answered: a plain yes or no from them answers it" : ""}`;
  }
  if (placed?.editing) return "approved and the order is placed on willys.se, where someone has it open for changes right now. Changes you make are recorded in the week but do not reach the order until that is finished or cancelled on willys.se";
  if (placed) return "approved and the order is placed on willys.se, which no longer takes changes to it. Changes you make are recorded in the week but do not reach the order: say so";
  return "approved, but the Willys cart no longer holds it and no order for this pickup is on willys.se. Changes you make are recorded in the week only: tell them to check the cart and the order on willys.se";
}

export interface IntakeInput {
  name: string;
  via: "email" | "slack" | "web";
  // The email subject; empty for Slack.
  subject: string;
  text: string;
  // The week the message is about: the one it answers, or the current week.
  week: Week | null;
  // For an approved week, where its order stands on willys.se.
  order?: OrderState | null;
  // Earlier messages in the Slack thread, oldest first.
  thread: { from: string; text: string }[];
  // Whether the household is new to food-bot; worked out from its ordered
  // weeks when left out.
  newHousehold?: boolean;
}

// A household is new to food-bot until it has ordered a few weeks. Only a
// new household is told how to order, skip or pick in a reply.
const WEEKS_TO_LEARN = 3;

export function newToFoodBot(ctx: Context): boolean {
  return orderedWeeks(ctx.store, WEEKS_TO_LEARN).length < WEEKS_TO_LEARN;
}

// Hands a member's message to Claude with the week, list, pantry and
// preferences tools. The household's preferences are reloaded afterwards,
// since the tools edit them in another process and a redraft must see
// the change.
export async function runIntake(ctx: Context, input: IntakeInput): Promise<z.infer<typeof IntakeOutput>> {
  const lines = [`From: ${input.name}, by ${{ email: "email", slack: "Slack", web: "the web UI" }[input.via]}`];
  if (input.subject) lines.push(`Subject: ${input.subject}`);
  lines.push(`Today is ${new Date().toISOString().slice(0, 10)}.`);
  if (input.newHousehold ?? newToFoodBot(ctx)) lines.push("This household is new to you: when they seem to want to order or skip the week but have not plainly said so, add one short line on how.");
  const week = input.week;
  if (week) {
    const state =
      week.status === "open"
        ? "waiting for a decision, open for changes"
        : !editable(week)
          ? `${week.status}, no longer open for changes`
          : orderStateText(input.order ?? null, pendingOrderChange(ctx, week.id) !== null);
    lines.push("", `## This week's shop (pickup ${week.id}: ${state})`, renderWeek(ctx, week));
  } else {
    lines.push("", "## This week's shop", "No week is planned for the next pickup yet.");
  }
  const recent = renderRecentWeeks(ctx, week?.id);
  if (recent) lines.push("", "## Recent weeks (already ordered; full recipes with past_weeks)", recent);
  const wishes = ctx.store.dishWishes();
  if (wishes.length) lines.push("", "## Dishes asked for in a coming week (saved for the next plan)", ...wishes.map((w) => `- #${w.id} ${w.text}, asked for by ${w.addedBy}`));
  if (input.thread.length) lines.push("", "## Earlier in the thread", ...input.thread.map((m) => `${m.from}: ${m.text}`));
  lines.push("", "## Message", input.text || "(empty)", "", `Write your reply in ${messageLanguage(input.text)}, the language of the message above, even though the thread, the preferences or the product names may be in another language.`);
  const output = await runClaude(ctx, {
    systemPrompt: SYSTEM_PROMPT,
    prompt: lines.join("\n"),
    schema: INTAKE_SCHEMA,
    week: input.week?.id,
    tools: [
      "week_view", "week_add_item", "week_set_quantity", "week_remove_item", "dish_add", "dish_remove", "dish_pick", "dish_rate", "dish_wish_add", "dish_wish_remove", "recipe_view", "past_weeks",
      "list_view", "list_add", "list_update", "list_remove",
      "pantry_view", "pantry_set", "pantry_remove",
      "preferences_view", "preferences_update",
      "search_products", "product_info", "current_offers",
    ],
    member: input.name,
    readOnly: false,
  });
  ctx.household.preferences = loadHousehold(ctx.household.id).preferences;
  const out = IntakeOutput.parse(output);
  return { ...out, redraft: redraftInstructions(out.redraft) };
}

// The last few ordered weeks and their dishes, other than the one the
// message is about, so a question about food already bought finds it.
export function renderRecentWeeks(ctx: Context, exceptWeek?: string, limit = 3): string {
  return orderedWeeks(ctx.store, limit + 1)
    .filter((w) => w.id !== exceptWeek)
    .slice(0, limit)
    .map((w) => {
      const dishes = ctx.store.dishes(w.id).map((d, i) => {
        const ratings = ctx.store.dishRatings(d.id).map((r) => `${r.member} ${r.stars}/5`);
        return `${i + 1}. ${d.name} (dish ${d.id}${d.recipeId ? `, recipe ${d.recipeId}` : ""}${ratings.length ? `, rated ${ratings.join(", ")}` : ""})`;
      });
      return `- Pickup ${w.id}: ${dishes.length ? dishes.join("; ") : "no dishes"}`;
    })
    .join("\n");
}

// What the model put in redraft, or nothing: an empty answer sometimes comes
// back as quotes or a word for "none", which must not start a redraft.
export function redraftInstructions(raw: string): string {
  const s = raw.trim().replace(/^["'`]+|["'`]+$/g, "").trim();
  return s.length < 8 || /^(none|null|n\/a|no|nothing|empty|inget|ingen|nej)\.?$/i.test(s) ? "" : s;
}

// The language a member wrote in, from its common words: product names are
// often Swedish in an English message, so Swedish letters only decide a
// tie. Decided here rather than left to Claude, which drifts towards the
// thread's or the preferences' language.
export function messageLanguage(text: string): "Swedish" | "English" {
  const words = text.toLowerCase().split(/[^a-zåäöé]+/);
  const count = (list: string[]) => words.filter((w) => list.includes(w)).length;
  const sv = count(["och", "jag", "vi", "inte", "det", "att", "är", "kan", "ska", "har", "vill", "till", "med", "för", "på", "tack", "hej", "nej", "ja", "som", "en", "ett", "den", "av", "om", "också", "bara", "lite", "mer", "behöver"]);
  const en = count(["the", "and", "to", "for", "with", "from", "is", "a", "an", "of", "we", "i", "it", "this", "that", "wants", "want", "can", "please", "also", "remove", "add", "swap", "instead", "have", "need", "some", "more", "in", "on", "was", "are"]);
  if (sv !== en) return sv > en ? "Swedish" : "English";
  return /[åäö]/i.test(text) ? "Swedish" : "English";
}

// The start of an email, quoted for the weekly thread.
function quote(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 300 ? `${t.slice(0, 300)}...` : t;
}

function reSubject(subject: string | null): string {
  const s = subject?.trim() || "food-bot";
  return /^re:/i.test(s) ? s : `Re: ${s}`;
}
