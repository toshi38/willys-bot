import { Recipe, type Ingredient, type Step } from "./recipe.ts";

// Checks on a recipe beyond its shape, so a planner's recipe can be sent
// back with what to fix, and the cooking timeline the site shows.

export interface Timeline {
  // Minutes from starting to the last step done, timers included.
  totalMinutes: number;
  // Minutes the cook is busy: hands-on time and timers they stand over.
  activeMinutes: number;
  // When each step starts and finishes, in minutes from the start.
  steps: Map<string, { start: number; end: number }>;
  // Waits where the cook stands idle although a later step could be done.
  idle: { step: string; waitsFor: string; minutes: number; couldDo: string }[];
  // Passive parts that wait for a step they take nothing from, such as rice
  // that goes on only once the stew is done, with the cook standing idle.
  // Waiting for the oven to heat or to come free is not one of them.
  needless: { step: string; waitsFor: string; minutes: number }[];
  // Passive parts that are done long before the step that needs them, such
  // as rice cooked half an hour before the curry. A hot oven can wait, and
  // so can a part that keeps warm.
  early: { step: string; neededBy: string; minutes: number }[];
}

// Walks the steps in order with one cook: a step starts when the cook is
// free and the steps it is after are finished. A passive step's timer runs
// while the cook goes on; any other timer keeps the cook at the stove.
export function timeline(recipe: Recipe): Timeline {
  const steps = new Map<string, { start: number; end: number }>();
  const idle: Timeline["idle"] = [];
  const needless: Timeline["needless"] = [];
  const byId = new Map(recipe.steps.map((s) => [s.id, s]));
  const measured = new Set(recipe.ingredients.filter((i) => i.qty !== undefined).map((i) => i.id));
  // The measured ingredients a step and everything before it worked on.
  const went = (id: string, into = new Set<string>(), seen = new Set<string>()): Set<string> => {
    if (seen.has(id)) return into;
    seen.add(id);
    const s = byId.get(id);
    for (const u of s?.uses ?? []) if (measured.has(u.ingredient)) into.add(u.ingredient);
    for (const a of s?.after ?? []) went(a, into, seen);
    return into;
  };
  let free = 0;
  let active = 0;
  recipe.steps.forEach((s, i) => {
    const deps = (s.after ?? []).filter((a) => steps.has(a));
    const ready = Math.max(0, ...deps.map((a) => steps.get(a)!.end));
    const start = Math.max(free, ready);
    if (start - free >= 3) {
      const waitsFor = deps.find((a) => steps.get(a)!.end === ready)!;
      const dep = byId.get(waitsFor)!;
      const from = went(waitsFor);
      const shared = dep.kind === "preheat" || dep.kind === "rest" || (s.oven && dep.oven);
      if (s.passive && !shared && !s.uses.some((u) => from.has(u.ingredient))) {
        needless.push({ step: s.id, waitsFor, minutes: start - free });
      }
      // A passive part that would be done long before the wait is over
      // (rice on the hob, in the first minutes of a long stew) is better left
      // for later, unless it keeps warm.
      const tooEarly = (l: Step) => l.passive && !l.keepsWarm && l.kind !== "preheat" && l.kind !== "rest" && free + l.minutes + (l.timer?.minutes ?? 0) + 10 <= start;
      const couldDo = recipe.steps.slice(i + 1).find((l) => l.kind !== "serve" && l.kind !== "assemble" && !tooEarly(l) && (l.after ?? []).every((a) => steps.has(a) && steps.get(a)!.end <= free));
      if (couldDo) idle.push({ step: s.id, waitsFor, minutes: start - free, couldDo: couldDo.id });
    }
    const handsOff = start + s.minutes;
    const wait = s.timer?.minutes ?? 0;
    free = s.passive ? handsOff : handsOff + wait;
    active += s.minutes + (s.passive ? 0 : wait);
    steps.set(s.id, { start, end: handsOff + wait });
  });
  const totalMinutes = Math.max(0, ...[...steps.values()].map((t) => t.end));
  const early: Timeline["early"] = [];
  for (const s of recipe.steps) {
    if (!s.passive || s.keepsWarm || s.kind === "preheat" || s.kind === "rest") continue;
    const needer = recipe.steps.find((l) => l.after?.includes(s.id));
    if (!needer) continue;
    const gap = steps.get(needer.id)!.start - steps.get(s.id)!.end;
    if (gap >= 10) early.push({ step: s.id, neededBy: needer.id, minutes: gap });
  }
  return { totalMinutes, activeMinutes: active, steps, idle, needless, early };
}

// What the cook does at the same time, by step index. `during[i]` is the
// earlier passive steps whose timers are still running when step i starts;
// `meanwhile[j]` is the steps that start while passive step j's timer runs.
export function overlaps(r: Recipe, t: Timeline): { during: number[][]; meanwhile: number[][] } {
  const during: number[][] = r.steps.map(() => []);
  const meanwhile: number[][] = r.steps.map(() => []);
  r.steps.forEach((s, i) => {
    const start = t.steps.get(s.id)!.start;
    r.steps.slice(0, i).forEach((p, j) => {
      if (!p.passive || !p.timer || t.steps.get(p.id)!.end <= start) return;
      during[i]!.push(j);
      meanwhile[j]!.push(i);
    });
  });
  return { during, meanwhile };
}

const HEAT: Step["kind"][] = ["preheat", "cook", "simmer", "bake"];

// The first step on the heat, when it starts 8 minutes or more in and the
// prep before it includes cutting it does not need: the cook could have
// had it cooking while they cut.
export function lateHeat(r: Recipe, t: Timeline): { step: string; minutes: number; cutting: string[] } | null {
  const first = r.steps.findIndex((s) => HEAT.includes(s.kind));
  if (first <= 0) return null;
  const heat = r.steps[first]!;
  const minutes = t.steps.get(heat.id)!.start;
  if (minutes < 8) return null;
  const needed = new Set<string>();
  const need = (id: string) => {
    if (needed.has(id)) return;
    needed.add(id);
    for (const a of r.steps.find((s) => s.id === id)?.after ?? []) need(a);
  };
  for (const a of heat.after ?? []) need(a);
  const goesIn = new Set(heat.uses.map((u) => u.ingredient));
  const cutting = r.steps
    .slice(0, first)
    .filter((s) => s.kind === "prep" && !needed.has(s.id) && !s.uses.some((u) => goesIn.has(u.ingredient)))
    .map((s) => s.id);
  return cutting.length ? { step: heat.id, minutes, cutting } : null;
}

const NEEDS_TIMER: Step["kind"][] = ["preheat", "simmer", "bake", "rest"];

// Whether a step's text names a seasoning: its name or id as a word of its
// own, so "salt" is found in "season with salt" and "salt it", and in the
// Swedish "salta", but not in "unsalted" or "salted butter". Only asked of
// ingredients without an amount (salt, pepper), which a step's text names
// only when it adds them; an ingredient with an amount is often named in a
// step that merely refers to it ("while the onion fries").
function names(i: Ingredient, text: string): boolean {
  return [i.name, i.id.replaceAll("-", " ")].some((n) => new RegExp(`(?<!\\p{L})${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[as]?(?!\\p{L})`, "iu").test(text));
}

// What is wrong with a recipe, each problem a sentence the planner can act
// on. An empty list means it is fine to save and show. Without timing, the
// order of the steps is not judged (idle waits, parts ready early, cutting
// before the heat), only whether the recipe is complete and consistent.
export function recipeProblems(input: unknown, { timing = true }: { timing?: boolean } = {}): string[] {
  const parsed = Recipe.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join(".") || "recipe"}: ${i.message}`);
  const r = parsed.data;
  const problems: string[] = [];
  const ingredients = new Map(r.ingredients.map((i) => [i.id, i]));
  if (ingredients.size !== r.ingredients.length) problems.push("Two ingredients share an id.");
  const seen = new Set<string>();
  const used = new Map<string, number>();
  const preheated: number[] = [];
  for (const s of r.steps) {
    const label = `Step ${s.id}`;
    if (seen.has(s.id)) problems.push(`${label}: another step has the same id.`);
    for (const a of s.after ?? []) {
      if (a === s.id) problems.push(`${label} is after itself.`);
      else if (!seen.has(a)) problems.push(`${label} is after ${a}, which is not an earlier step.`);
    }
    for (const u of s.uses) {
      const ing = ingredients.get(u.ingredient);
      if (!ing) problems.push(`${label} uses ${u.ingredient}, which is not an ingredient.`);
      else used.set(u.ingredient, (used.get(u.ingredient) ?? 0) + (u.qty ?? 0));
    }
    for (const i of r.ingredients) {
      if (i.qty === undefined && !s.uses.some((u) => u.ingredient === i.id) && names(i, s.text)) problems.push(`${label} says to add ${i.id} but does not list it in uses.`);
    }
    if (s.passive && !s.timer) problems.push(`${label} is passive but has no timer.`);
    if (NEEDS_TIMER.includes(s.kind) && !s.timer) problems.push(`${label} (${s.kind}) needs a timer.`);
    if (s.timer?.upTo !== undefined && s.timer.upTo < s.timer.minutes) problems.push(`${label}: the timer's upTo is shorter than its minutes.`);
    if (s.kind === "preheat") {
      if (!s.oven) problems.push(`${label} preheats but gives no oven temperature.`);
      else preheated.push(s.oven.celsius);
    } else if (s.oven && !preheated.includes(s.oven.celsius)) {
      problems.push(`${label} uses the oven at ${s.oven.celsius}°C without an earlier step preheating it to that.`);
    }
    if (s.kind === "preheat" && !s.passive) problems.push(`${label}: preheating is passive, the cook does other steps meanwhile.`);
    seen.add(s.id);
  }
  for (const i of r.ingredients) {
    if (!used.has(i.id)) problems.push(`Ingredient ${i.id} is not used by any step.`);
    else if (i.qty !== undefined && used.get(i.id)! > i.qty * 1.01) problems.push(`The steps' partial amounts of ${i.id} add up to ${used.get(i.id)}, more than the ingredient list has (${i.qty}).`);
  }
  if (!problems.length && timing) {
    const t = timeline(r);
    for (const w of t.needless) {
      problems.push(
        `Step ${w.step} waits ${w.minutes} minutes for ${w.waitsFor}, but uses nothing from it. If it cooks on its own (rice, pasta, potatoes), take ${w.waitsFor} out of its after and start it while ${w.waitsFor} cooks, so both are done together. If it goes into the same pot, list what is in the pot in its uses.`,
      );
    }
    for (const w of t.idle) {
      if (t.needless.some((n) => n.step === w.step)) continue;
      problems.push(`Step ${w.step} waits ${w.minutes} minutes for ${w.waitsFor} while nothing else happens: move step ${w.couldDo} into that wait.`);
    }
    for (const w of t.early) {
      problems.push(`Step ${w.step} is ready ${w.minutes} minutes before step ${w.neededBy} needs it: start it later so it is not left standing.`);
    }
    const late = lateHeat(r, t);
    if (late) {
      problems.push(
        `Nothing is on the heat for the first ${late.minutes} minutes: step${late.cutting.length > 1 ? "s" : ""} ${late.cutting.join(", ")} cut${late.cutting.length > 1 ? "" : "s"} things step ${late.step} does not need. Start step ${late.step} as soon as its own ingredients are ready (passive, when it only needs turning now and then) and do that cutting while it cooks.`,
      );
    }
  }
  return problems;
}
