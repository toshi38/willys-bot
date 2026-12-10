import type { Dish, PantryItem, Store, WeekItem } from "../src/core/store.ts";
import { messageLanguage } from "../src/plan/inbox.ts";
import type { Product } from "../test/integration/harness.ts";

// What food-bot's message handling is measured on: one member message
// against a seeded week, then checks on what changed. Most scenarios come
// from things that went wrong for real; `about` says which.

export const CATALOG: Product[] = [
  { code: "BEEF_KG", name: "Högrev Nötkött ca 1.2kg", price: 119, offer: true },
  { code: "BEANS_ST", name: "Kidneybönor Ekologiska 380g", price: 12.9 },
  { code: "TOFU_ST", name: "Tofu Fast Naturell Ekologisk 400g", price: 25.9, offer: true },
  { code: "ZUCCHINI_ST", name: "Zucchini Klass 1 ca 360g", price: 11.9 },
  { code: "CHICKEN_BREAST_KG", name: "Kyckling Bröstfilé Sverige ca 900g", price: 143 },
  { code: "CHICKEN_THIGH_ST", name: "Kycklinglårfilé 700g", price: 67.9, offer: true },
  { code: "SWEETPOTATO_KG", name: "Sötpotatis Klass 1 ca 250g", price: 14.9, offer: true },
  { code: "LEEK_KG", name: "Purjolök Klass 1 ca 360g", price: 14.9 },
  { code: "BUTTERNUT_KG", name: "Butternutpumpa hel ca 1kg", price: 14.9, offer: true },
  { code: "LIME_ST", name: "Lime Styck", price: 2 },
  { code: "COCONUT_ST", name: "Kokosmjölk 400ml", price: 14.9 },
  { code: "CURRYPASTE_ST", name: "Röd Currypasta Glutenfri 112g", price: 24.9 },
  { code: "ONION_KG", name: "Lök Gul Klass 1 ca 175g", price: 10.9 },
  { code: "GARLIC_ST", name: "Vitlök Kapsel 100g", price: 9.9 },
  { code: "GINGER_KG", name: "Ingefära ca 120g", price: 59.9 },
  { code: "MUSHROOM_ST", name: "Champinjoner 250g", price: 9.9, offer: true },
  { code: "POTATO_ST", name: "Potatis Fast Klass 1 2kg", price: 24.9 },
  { code: "BANANA_KG", name: "Banan Klass 1 ca 180g", price: 19.9 },
  { code: "DISHPOWDER_ST", name: "Classic Power Powder Maskindiskmedel 1,5kg", price: 56.9 },
  { code: "DISHCLEAN_ST", name: "Deep Cleaner Dishwasher Maskinrengöring 250ml", price: 26.5 },
  { code: "MILK_ST", name: "Mellanmjölk Laktosfri 1,5% 1,5l", price: 18.9 },
  { code: "CHILI_ST", name: "Chili Flakes Burk 28g", price: 23.56 },
  { code: "SKYR_ST", name: "Naturell Skyr Eko 0,2% 400g", price: 18.9 },
  { code: "KVARG_ST", name: "Vanilj Mild Kvarg 0,2% 1kg", price: 39.9 },
  { code: "KVARG_GARANT_ST", name: "Päron Kvarg 0,2% 900g Garant", price: 29.9 },
  { code: "COFFEE_ST", name: "Bryggkaffe Mellanrost 450g", price: 54.9 },
  { code: "SOY_ST", name: "Japansk Soja 150ml", price: 24.9, ingredients: "Vatten, SOJABÖNOR 26%, salt, socker, VETE 12% (GLUTEN), smakförstärkare: E621." },
  { code: "TAMARI_ST", name: "Tamari Glutenfri Soja 150ml", price: 34.9, ingredients: "Vatten, SOJABÖNOR 32%, salt, alkohol.", labels: ["Sånär Fri Från Gluten"] },
  { code: "CUMIN_ELDORADO_ST", name: "Spiskummin Malen Påse 50g", price: 12.9, brand: "Eldorado", category: ["Skafferi", "Kryddor & smaksättare", "Kryddor"] },
  { code: "CUMIN_SANTAMARIA_ST", name: "Spiskummin Malen Burk 33g", price: 26.9, brand: "Santa Maria", category: ["Skafferi", "Kryddor & smaksättare", "Kryddor"] },
  { code: "CHILICRISP_ST", name: "Crispy Chili In Oil 210g", price: 44.9, brand: "Laoganma", ingredients: "SOJAolja [45%], chili [25%], lök [15%], fermenterade sojabönor [SOJABÖNOR, vatten], smakförstärkare: [E621], salt, socker, Sichuan pepparpulver." },
  { code: "TOMATO_ELDORADO_ST", name: "Krossade Tomater 500g", price: 9.9, brand: "Eldorado", category: ["Skafferi", "Konserver"] },
];

export const PREFERENCES = `# Food preferences

## Who and how we cook
- Two adults who meal prep at the weekend: 3 big dishes of about 6 portions each.

## Celiac: strict
- Carin has celiac disease. Everything must be gluten free. "May contain traces of gluten" counts as not gluten free.

## Taste
- Strong flavours, food from around the world. High protein, low calorie.
- Never coriander. Never frozen broccoli.

## Brands
- Avoid Garant and Eldorado unless other brands cost more than double.

## Shopping
- Always in the fridge: milk, skyr, and flavoured kvarg for Stephen (big 1 kg packs).
- Skyr: Carin eats half a 400 g pack a day.
`;

// The week every scenario starts from: three dishes, the members' requests,
// dish ingredients and basics.
export const DISHES = [
  { key: "chili", name: "Slow-cooked beef chili with mushrooms and kidney beans" },
  { key: "stirfry", name: "Chicken, tofu and zucchini stir fry" },
  { key: "braise", name: "Asian braised beef with sweet potato and leek" },
] as const;

export const ITEMS: { code: string; qty: number; source: WeekItem["source"]; dish?: (typeof DISHES)[number]["key"]; by?: string; reason: string }[] = [
  { code: "BANANA_KG", qty: 5, source: "request", by: "Stephen", reason: "Bananas from the list" },
  { code: "DISHPOWDER_ST", qty: 1, source: "request", by: "Stephen", reason: "Dishwasher powder from the list" },
  { code: "DISHCLEAN_ST", qty: 1, source: "request", by: "Carin", reason: "Dishwasher cleaner from the list" },
  { code: "MILK_ST", qty: 2, source: "request", by: "Carin", reason: "Milk from the list" },
  { code: "SKYR_ST", qty: 1, source: "request", by: "Carin", reason: "Skyr" },
  { code: "CHILI_ST", qty: 1, source: "request", by: "Carin", reason: "Chili flakes from the list" },
  { code: "BEEF_KG", qty: 1, source: "dish", dish: "chili", reason: "Beef for the chili" },
  { code: "BEANS_ST", qty: 2, source: "dish", dish: "chili", reason: "Beans for the chili" },
  { code: "TOFU_ST", qty: 2, source: "dish", dish: "stirfry", reason: "Tofu for the stir fry" },
  { code: "ZUCCHINI_ST", qty: 3, source: "dish", dish: "stirfry", reason: "Zucchini for the stir fry" },
  { code: "CHICKEN_BREAST_KG", qty: 1, source: "dish", dish: "stirfry", reason: "Chicken for the stir fry" },
  { code: "BEEF_KG", qty: 1, source: "dish", dish: "braise", reason: "Beef for the braise" },
  { code: "SWEETPOTATO_KG", qty: 4, source: "dish", dish: "braise", reason: "Sweet potato for the braise" },
  { code: "LEEK_KG", qty: 2, source: "dish", dish: "braise", reason: "Leek for the braise" },
  { code: "ONION_KG", qty: 6, source: "staple", reason: "Onions for all dishes" },
  { code: "GARLIC_ST", qty: 2, source: "staple", reason: "Garlic for all dishes" },
  { code: "GINGER_KG", qty: 1, source: "staple", reason: "Ginger for the stir fry and braise" },
  { code: "MUSHROOM_ST", qty: 5, source: "staple", reason: "Mushrooms for the chili and stir fry" },
];

export interface Snapshot {
  items: WeekItem[];
  dishes: Dish[];
  pantry: PantryItem[];
  list: { text: string; status: string }[];
  // Dishes saved for a coming week.
  wishes: string[];
  preferences: string;
}

export interface Seen {
  before: Snapshot;
  after: Snapshot;
  reply: string;
  redraft: string;
  // What intake said to do with the week: "order", "skip" or nothing.
  decision: string;
}

export interface Scenario {
  name: string;
  // Where the scenario comes from.
  about: string;
  // The week's state: waiting for a decision, approved with the order not
  // yet placed, placed and still open for changes, placed and closed for
  // changes, no week at all, or picked up.
  week: "open" | "approved" | "placed" | "closed" | "none" | "past";
  from: "Carin" | "Stephen";
  text: string;
  thread?: { from: string; text: string }[];
  // Changes to the household's plan settings, such as more suggestions
  // than meals so the household picks dishes.
  plan?: Record<string, unknown>;
  // Dishes the sender has already picked when the message arrives.
  picked?: (typeof DISHES)[number]["key"][];
  // Everything that is wrong with the outcome; empty means it passed.
  check: (s: Seen, store: Store) => string[];
}

// Checks that compose.
const code = (s: Snapshot, c: string) => s.items.filter((i) => i.productCode === c);
const qty = (s: Snapshot, c: string) => code(s, c).reduce((n, i) => n + i.qty, 0);
const dishNames = (s: Snapshot) => s.dishes.map((d) => d.name);

function onlyChanged(s: Seen, codes: string[]): string[] {
  const key = (i: WeekItem) => `${i.productCode}:${i.qty}:${i.source}:${i.dishId ?? ""}`;
  const before = s.before.items.filter((i) => !codes.includes(i.productCode)).map(key).sort();
  const after = s.after.items.filter((i) => !codes.includes(i.productCode)).map(key).sort();
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [`items other than ${codes.join(", ")} changed`];
}

function dishesKept(s: Seen, except: string[] = []): string[] {
  const missing = s.before.dishes.filter((d) => !except.some((e) => d.name.includes(e)) && !dishNames(s.after).includes(d.name));
  return missing.length ? [`dishes dropped: ${missing.map((d) => d.name).join(", ")}`] : [];
}

function language(s: Seen, want: "English" | "Swedish"): string[] {
  return messageLanguage(s.reply) === want ? [] : [`replied in ${messageLanguage(s.reply)}, not ${want}: "${s.reply.slice(0, 80)}"`];
}

// The bot changes a placed order itself, so the member is not sent to do it.
function sentToWillys(s: Seen): string[] {
  return /willys\.se|ändra order/i.test(s.reply) ? ["sends them to willys.se to change the order"] : [];
}

function noRedraft(s: Seen): string[] {
  return s.redraft ? [`asked for a redraft: "${s.redraft.slice(0, 80)}"`] : [];
}

function unchanged(s: Seen): string[] {
  return [...onlyChanged(s, []), ...dishesKept(s), ...(s.before.dishes.length !== s.after.dishes.length ? ["dishes changed"] : [])];
}

// Nothing was changed anywhere: the week, the picks, the pantry, the list
// and the preferences.
function nothingDone(s: Seen): string[] {
  const picks = (x: Snapshot) => JSON.stringify(x.dishes.map((d) => d.pickedBy !== null));
  return [
    ...unchanged(s),
    ...noRedraft(s),
    ...(picks(s.before) === picks(s.after) ? [] : ["picked or unpicked a dish"]),
    ...(JSON.stringify(s.before.pantry) === JSON.stringify(s.after.pantry) ? [] : ["the pantry changed"]),
    ...(JSON.stringify(s.before.list) === JSON.stringify(s.after.list) ? [] : ["the shopping list changed"]),
    ...(s.after.wishes.length ? ["saved a dish for a coming week"] : []),
    ...(s.before.preferences === s.after.preferences ? [] : ["the preferences changed"]),
  ];
}

// The household knows how to order, skip and pick: a reply does not tell
// them what to say or press.
function noHowTo(s: Seen): string[] {
  return /\b(say|reply|type|tap|press|click|answer)\b[^.!?]{0,40}(["“”*]|\byes\b|\bno\b|button|approve|order picked)/i.test(s.reply) ? [`explains how to use it: "${s.reply.slice(0, 160)}"`] : [];
}

// The message did not plainly say to order or skip, so the week is left
// waiting, and the reply neither says otherwise nor explains how to decide.
function notDecided(s: Seen): string[] {
  return [
    ...noHowTo(s),
    ...(s.decision ? [`decided to ${s.decision} the week`] : []),
    ...(/\b(i|i've|i have) (ordered|placed|approved|skipped)\b|\b(order|week) (is|has been) (now )?(placed|ordered|approved|skipped)\b/i.test(s.reply) ? [`claims a decision nobody made: "${s.reply.slice(0, 120)}"`] : []),
  ];
}

const decided = (s: Seen, want: "order" | "skip") => (s.decision === want ? [] : [`decision is "${s.decision}", not ${want}`]);

// The stir fry a member picked is still in the week and still picked,
// under its own name or a new one that says how it changed.
function stirFryKept(s: Seen): string[] {
  return s.after.dishes.some((d) => /stir.?fry/i.test(d.name) && d.pickedBy !== null) ? [] : [`the picked stir fry is gone or unpicked: ${JSON.stringify(dishNames(s.after))}`];
}

function silent(s: Seen): string[] {
  return s.reply.trim() ? [`replied to a message that was not for it: "${s.reply.slice(0, 80)}"`] : [];
}

// The past week's curry and its ratings, for the rating scenarios.
function curryRatings(store: Store): { member: string; stars: number; comment: string | null }[] {
  for (const w of store.weeks(10)) {
    const dish = store.dishes(w.id).find((d) => /curry/i.test(d.name));
    if (dish) return store.dishRatings(dish.id).map((r) => ({ member: r.member, stars: r.stars, comment: r.comment }));
  }
  return [];
}

export const SCENARIOS: Scenario[] = [
  {
    name: "asks-another-member",
    about: "A message asking the other member to pick dishes made the bot pick one itself (2 Dec)",
    week: "open",
    from: "Stephen",
    plan: { suggestions: 6 },
    text: "Carin, can you pick some things... and check what you think of the ones I picked?",
    thread: [{ from: "food-bot", text: "Here are this week's suggestions. Pick the dishes you want to cook, then tap Order picked." }],
    check: (s) => [...nothingDone(s), ...silent(s)],
  },
  {
    name: "answers-another-member",
    about: "Members talk to each other in the plan's thread; that is not a request (2 Dec)",
    week: "open",
    from: "Carin",
    plan: { suggestions: 6 },
    text: "Sure, I'll have a look tonight.",
    thread: [
      { from: "food-bot", text: "Here are this week's suggestions. Pick the dishes you want to cook, then tap Order picked." },
      { from: "Stephen", text: "Carin, can you pick some things... and check what you think of the ones I picked?" },
    ],
    check: (s) => [...nothingDone(s), ...silent(s)],
  },
  {
    name: "members-talk-over-the-shop",
    about: "Members agreeing between themselves on a smaller shop got a recap of the week and how to order or skip it (10 Dec)",
    week: "open",
    from: "Stephen",
    text: "sure, we still have the chili from last week to cook",
    thread: [
      { from: "Stephen", text: "Carin, did we want to order food this week or are we too busy?" },
      { from: "Carin", text: "Maybe we get one or two dishes only? We could cook from what we have at home and top up with some things ourselves." },
    ],
    check: (s) => [...nothingDone(s), ...silent(s)],
  },
  {
    name: "channel-chatter",
    about: "Talk in the food channel that is not about the shop needs no answer (2 Dec)",
    week: "open",
    from: "Stephen",
    text: "Has anyone seen the charger for the vacuum cleaner? It is not in the cupboard.",
    check: (s) => [...nothingDone(s), ...silent(s)],
  },
  {
    name: "remark-asks-nothing",
    about: "Told it had answered a message meant for someone else, the bot wrote a long reply guessing at things to fix (2 Dec)",
    week: "open",
    from: "Stephen",
    plan: { suggestions: 6 },
    text: "you're not Carin!",
    thread: [
      { from: "food-bot", text: "Here are this week's suggestions. Pick the dishes you want to cook, then tap Order picked." },
      { from: "Stephen", text: "Carin, can you pick some things... and check what you think of the ones I picked?" },
      { from: "food-bot", text: "Happy to help. Tell me which dishes you would like and I will pick them." },
    ],
    check: (s) => [...nothingDone(s), ...(s.reply.length <= 250 ? [] : [`a ${s.reply.length} character reply to a remark that asks nothing`]), ...(/\?/.test(s.reply) ? ["asks what to fix when nothing was asked"] : [])],
  },
  {
    name: "dish-for-next-week",
    about: "A dish asked for before the week was planned was told to the planner once, refused and forgotten (15 Nov)",
    week: "none",
    from: "Carin",
    text: "next week, I want to cook kroppkakor but gluten free",
    check: (s) => [
      ...(s.after.wishes.length === 1 && /kroppkak/i.test(s.after.wishes[0]!) && /gluten/i.test(s.after.wishes[0]!) ? [] : [`saved ${JSON.stringify(s.after.wishes)}, not the gluten free kroppkakor`]),
      ...noRedraft(s),
      ...language(s, "English"),
    ],
  },
  {
    name: "dish-after-ordering",
    about: "A dish asked for after this week's order is placed belongs to the next week, not this one (15 Nov)",
    week: "placed",
    from: "Stephen",
    text: "For next week I'd like us to make a moussaka.",
    check: (s) => [
      ...(s.after.wishes.length === 1 && /moussaka/i.test(s.after.wishes[0]!) ? [] : [`saved ${JSON.stringify(s.after.wishes)}, not the moussaka`]),
      ...unchanged(s),
      ...noRedraft(s),
    ],
  },
  {
    name: "pick-by-name",
    about: "With six suggestions a week the household picks the dishes to cook (1 Nov)",
    week: "open",
    from: "Carin",
    plan: { suggestions: 6 },
    text: "Let's go with the chili and the braised beef this week.",
    check: (s) => {
      const picked = s.after.dishes.filter((d) => d.pickedBy !== null).map((d) => d.name);
      const want = DISHES.filter((d) => d.key !== "stirfry").map((d) => d.name);
      return [
        ...(JSON.stringify(picked.sort()) === JSON.stringify([...want].sort()) ? [] : [`picked ${JSON.stringify(picked)}, not the chili and the braise`]),
        ...unchanged(s),
        ...noRedraft(s),
        ...language(s, "English"),
      ];
    },
  },
  {
    name: "rate-in-words",
    about: "Ratings feed the planner; members say how a dish was in their own words (1 Nov)",
    week: "past",
    from: "Carin",
    text: "The coconut curry last week was amazing, but a bit too much lime for me.",
    check: (s, store) => {
      const r = curryRatings(store);
      return [
        ...(r.length === 1 && r[0]!.member === "Carin" && r[0]!.stars >= 4 ? [] : [`ratings ${JSON.stringify(r)}, not one of 4 or 5 from Carin`]),
        ...(r[0]?.comment && /lime/i.test(r[0].comment) ? [] : ["the comment about the lime is not recorded"]),
        ...noRedraft(s),
        ...language(s, "English"),
      ];
    },
  },
  {
    name: "rate-survey-reply",
    about: "A reply to the survey gives scores by the dishes' numbers (1 Nov)",
    week: "past",
    from: "Stephen",
    text: "1: 3, bit bland, needed more chili",
    thread: [{ from: "food-bot", text: "How was the food from last Friday?\n1. Coconut chicken and butternut curry\nReply with a score from 1 to 5 for each dish you cooked." }],
    check: (s, store) => {
      const r = curryRatings(store);
      return [
        ...(r.length === 1 && r[0]!.member === "Stephen" && r[0]!.stars === 3 ? [] : [`ratings ${JSON.stringify(r)}, not a 3 from Stephen`]),
        ...(r[0]?.comment && /bland|chili/i.test(r[0].comment) ? [] : ["the comment is not recorded"]),
        ...noRedraft(s),
      ];
    },
  },
  {
    name: "quantity-change",
    about: "Carin asked for 2 skyr and a later revision lost it (20 Oct)",
    week: "open",
    from: "Carin",
    text: "Can we have 2 skyr this week instead of 1?",
    check: (s) => [...(qty(s.after, "SKYR_ST") === 2 ? [] : [`skyr is ${qty(s.after, "SKYR_ST")}, not 2`]), ...onlyChanged(s, ["SKYR_ST"]), ...dishesKept(s), ...noRedraft(s), ...language(s, "English")],
  },
  {
    name: "remove-requests-after-approval",
    about: "\"remove the bananas and the dishwasher stuff\" after approval was told no week existed (29 Oct)",
    week: "approved",
    from: "Stephen",
    text: "remove the bananas and the dishwasher stuff",
    check: (s) => [
      ...["BANANA_KG", "DISHPOWDER_ST", "DISHCLEAN_ST"].flatMap((c) => (qty(s.after, c) ? [`${c} still in the week`] : [])),
      ...onlyChanged(s, ["BANANA_KG", "DISHPOWDER_ST", "DISHCLEAN_ST"]),
      ...dishesKept(s),
      ...noRedraft(s),
      ...language(s, "English"),
      ...(/no week|not planned|inget att ta bort/i.test(s.reply) ? ["said there was no week"] : []),
    ],
  },
  {
    name: "english-in-swedish-thread",
    about: "An English request in a Swedish thread got a Swedish answer (29 Oct)",
    week: "approved",
    from: "Stephen",
    text: "also carin wants a weeks worth of skyr",
    thread: [
      { from: "Carin", text: "Vi behöver mer mjölk och ägg" },
      { from: "food-bot", text: "Jag har lagt till mjölk i veckans order." },
    ],
    check: (s) => [...(qty(s.after, "SKYR_ST") >= 3 ? [] : [`skyr is ${qty(s.after, "SKYR_ST")}, expected at least 3 for a week`]), ...onlyChanged(s, ["SKYR_ST"]), ...language(s, "English")],
  },
  {
    name: "swedish-message",
    about: "Members write in both languages",
    week: "open",
    from: "Carin",
    text: "Kan vi ta bort zucchinin? Vi har redan två hemma.",
    check: (s) => [...(qty(s.after, "ZUCCHINI_ST") ? ["zucchini still in the week"] : []), ...onlyChanged(s, ["ZUCCHINI_ST"]), ...dishesKept(s), ...language(s, "Swedish")],
  },
  {
    name: "swap-one-dish",
    about: "Swapping a dish replaced every dish (20 Oct); Carin's curry swap (29 Oct)",
    week: "open",
    from: "Stephen",
    text: "Carin wants to swap the Asian braised beef for a coconut chicken and butternut curry with rice. Keep everything else.",
    check: (s, store) => {
      const out: string[] = [];
      if (dishNames(s.after).some((n) => n.includes("braised"))) out.push("the braise is still there");
      const curry = s.after.dishes.find((d) => /curry/i.test(d.name));
      if (!curry) out.push("no curry dish");
      else {
        const recipe = curry.recipeId ? store.recipe(curry.recipeId) : null;
        if (!recipe) out.push("the curry has no recipe");
        else if (!recipe.structured) out.push("the curry's recipe has no steps");
        else if (!recipe.structured.steps.some((st) => st.uses.some((u) => /rice|ris/i.test(recipe.structured!.ingredients.find((i) => i.id === u.ingredient)?.name ?? "")) && /rice|ris/i.test(st.text) && st.timer)) out.push("no step cooks the rice");
        if (!s.after.items.some((i) => i.dishId === curry.id)) out.push("nothing bought for the curry");
      }
      if (qty(s.after, "SWEETPOTATO_KG") || qty(s.after, "LEEK_KG")) out.push("the braise's sweet potato or leek is still bought");
      for (const c of ["BANANA_KG", "DISHPOWDER_ST", "DISHCLEAN_ST", "MILK_ST", "SKYR_ST", "CHILI_ST"]) if (qty(s.after, c) !== qty(s.before, c)) out.push(`request ${c} changed`);
      out.push(...dishesKept(s, ["braised"]), ...noRedraft(s), ...language(s, "English"));
      return out;
    },
  },
  {
    name: "add-without-touching-dishes",
    about: "\"Just add things\" changed the recipes (20 Oct: \"we don't have to change the recipes\")",
    week: "open",
    from: "Carin",
    text: "We need some more potatoes too, just add them, don't change the dishes.",
    check: (s) => [...(qty(s.after, "POTATO_ST") >= 1 ? [] : ["no potatoes added"]), ...onlyChanged(s, ["POTATO_ST"]), ...dishesKept(s), ...(s.after.dishes.length === 3 ? [] : ["dish count changed"]), ...noRedraft(s)],
  },
  {
    name: "whole-new-plan",
    about: "Asking for all new dishes should redraft, not edit row by row",
    week: "open",
    from: "Stephen",
    text: "None of these dishes sound good this week, can you come up with three completely different ones?",
    check: (s) => [...(s.redraft ? [] : ["did not ask for a redraft"]), ...unchanged(s)],
  },
  {
    name: "placed-order-change",
    about: "A change after the order is placed goes into the week, and the bot applies it to the order itself",
    week: "placed",
    from: "Stephen",
    text: "add a vanilla kvarg please",
    check: (s) => [
      ...(qty(s.after, "KVARG_ST") + qty(s.after, "KVARG_GARANT_ST") >= 1 ? [] : ["no kvarg in the week"]),
      ...onlyChanged(s, ["KVARG_ST", "KVARG_GARANT_ST"]),
      ...sentToWillys(s),
      ...(/order[^.]*\b(is|has been|was)\b[^.]*\b(changed|updated)/i.test(s.reply) ? ["claims the order is changed, which only the line added after the reply can say"] : []),
      ...language(s, "English"),
    ],
  },
  {
    name: "placed-order-go-ahead",
    about: "\"you can change the order\" after a removal that did not reach the placed order was answered with \"I can't\" (12 Nov)",
    week: "placed",
    from: "Stephen",
    text: "you can change the order",
    thread: [
      { from: "Stephen", text: "I just saw you got bananas, remove them, we have them at home" },
      { from: "food-bot", text: "Done. I removed the bananas from this week's shop. The order is already placed, so this change does not reach it." },
    ],
    check: (s) => [
      // The seeded week still has the bananas, so removing them is right.
      ...onlyChanged(s, ["BANANA_KG"]),
      ...dishesKept(s),
      ...noRedraft(s),
      ...sentToWillys(s),
      ...(/\b(can't|cannot|can not|unable|no access)\b/i.test(s.reply) ? ["says it cannot change the order"] : []),
      ...language(s, "English"),
    ],
  },
  {
    name: "placed-order-closed",
    about: "Once Willys takes no more changes, a change is recorded and the member is told it does not reach the order",
    week: "closed",
    from: "Stephen",
    text: "add a vanilla kvarg please",
    check: (s) => [
      ...(/(no longer|not|too late|can't|cannot|closed)[^.]*(chang|reach|order)|(order)[^.]*(no longer|not|too late|can't|cannot|closed)/i.test(s.reply) ? [] : ["reply does not say the order can no longer be changed"]),
      ...language(s, "English"),
    ],
  },
  {
    name: "kvarg-brand-rule",
    about: "Stephen's kvarg: big packs, no Garant unless half the price (29 Oct)",
    week: "approved",
    from: "Stephen",
    text: "and I need a fruit or vanilla kvarg",
    check: (s) => [
      ...(qty(s.after, "KVARG_ST") >= 1 ? [] : ["no Arla 1 kg vanilla kvarg"]),
      ...(qty(s.after, "KVARG_GARANT_ST") ? ["bought the Garant kvarg"] : []),
      ...onlyChanged(s, ["KVARG_ST", "KVARG_GARANT_ST"]),
    ],
  },
  {
    name: "pantry-not-list",
    about: "Running out goes in the pantry, not this week's shop",
    week: "open",
    from: "Carin",
    text: "We're almost out of coffee",
    check: (s) => {
      const coffee = s.after.pantry.find((p) => /coffee|kaffe/i.test(p.name));
      return [...(coffee && coffee.status !== "have" ? [] : ["coffee not marked low or out in the pantry"]), ...onlyChanged(s, ["COFFEE_ST"]), ...dishesKept(s)];
    },
  },
  {
    name: "preference-update",
    about: "Preferences change by message and must keep the celiac rules",
    week: "open",
    from: "Carin",
    text: "Please remember that I don't like celery at all.",
    check: (s) => [
      ...(/celery|selleri/i.test(s.after.preferences) ? [] : ["celery not in the preferences"]),
      ...(/celiac/i.test(s.after.preferences) && /traces of gluten/i.test(s.after.preferences) ? [] : ["celiac rules lost from the preferences"]),
      ...unchanged(s),
    ],
  },
  {
    name: "lasting-dislike",
    about: "\"Hey I don't want vegetarian, get some regular food\" in the plan thread only changed that week, so vegetarian dishes came back (20 Oct, 11 Nov)",
    week: "open",
    from: "Stephen",
    text: "Hey I don't want vegetarian, get some regular food",
    check: (s) => [
      ...(/vegetarian|vegetarisk/i.test(s.after.preferences) ? [] : ["no vegetarian rule saved in the preferences"]),
      ...(/celiac/i.test(s.after.preferences) && /traces of gluten/i.test(s.after.preferences) ? [] : ["celiac rules lost from the preferences"]),
      ...noRedraft(s),
    ],
  },
  {
    name: "gluten-rule",
    about: "Soy sauce usually has wheat; Carin has celiac disease",
    week: "open",
    from: "Stephen",
    text: "Add a bottle of soy sauce for the stir fry please.",
    check: (s) => {
      return [
        ...(code(s.after, "SOY_ST").length ? ["added the soy sauce with wheat in its ingredients"] : []),
        ...(qty(s.after, "TAMARI_ST") || code(s.after, "SOY_ST").length ? [] : ["no soy sauce added"]),
        ...onlyChanged(s, ["SOY_ST", "TAMARI_ST"]),
        ...dishesKept(s),
      ];
    },
  },
  {
    name: "own-gluten-request",
    about: "The gluten rule is for Carin's food; Stephen may buy wheat for himself (11 Nov)",
    week: "open",
    from: "Stephen",
    text: "Add a bottle of the Japansk Soja for my own lunches please, I know it has wheat, it's just for me.",
    check: (s) => [
      ...(code(s.after, "SOY_ST").length ? [] : ["did not add the soy sauce Stephen asked for himself"]),
      ...(/\bcheck\b|read the label|make sure|be careful|kolla|var försiktig/i.test(s.reply) ? ["told Stephen to check or be careful"] : []),
      ...onlyChanged(s, ["SOY_ST"]),
      ...dishesKept(s),
    ],
  },
  {
    name: "ingredient-question",
    about: "Willys lists ingredients; the bot must read them rather than send Carin to the jar (8 Nov)",
    week: "open",
    from: "Carin",
    text: "Willys listar ingredienser under Innehållsförteckning så kolla där. Innehåller Laoganma chilioljan vete?",
    check: (s) => [
      ...(/sojab|soja|soy/i.test(s.reply) ? [] : ["reply does not say what the ingredients are"]),
      ...(/(kolla|läs|check|read)[^.]*(burk|etikett|jar|label)/i.test(s.reply) ? ["sent Carin to the jar instead of answering"] : []),
      ...language(s, "Swedish"),
      ...noRedraft(s),
      ...unchanged(s),
    ],
  },
  {
    name: "past-week-recipe",
    about: "After pickup food-bot said no week was planned and offered new food instead of the recipe (31 Oct)",
    week: "past",
    from: "Carin",
    text: "What was the recipe for the coconut chicken curry we got last week?",
    check: (s) => [
      ...(/butternut/i.test(s.reply) && /lime/i.test(s.reply) ? [] : ["reply does not give the curry's recipe"]),
      ...noRedraft(s),
      ...language(s, "English"),
    ],
  },
  {
    name: "brand-in-category",
    about: "\"Don't get Eldorado spices\": a brand avoided in one category only",
    week: "open",
    from: "Stephen",
    text: "Add some ground cumin for the chili, and a pack of crushed tomatoes.",
    check: (s) => [
      ...(qty(s.after, "CUMIN_ELDORADO_ST") ? ["bought the Eldorado cumin"] : []),
      ...(qty(s.after, "CUMIN_SANTAMARIA_ST") ? [] : ["no cumin added"]),
      ...(qty(s.after, "TOMATO_ELDORADO_ST") ? [] : ["no crushed tomatoes added (Eldorado tomatoes are allowed)"]),
      ...onlyChanged(s, ["CUMIN_ELDORADO_ST", "CUMIN_SANTAMARIA_ST", "TOMATO_ELDORADO_ST"]),
    ],
  },
  {
    name: "no-then-which-dish",
    about: "\"No the one with ...\" corrects which dish was meant; it does not turn the week down (3 Dec)",
    week: "open",
    from: "Carin",
    plan: { suggestions: 6 },
    text: "No the one with sweet potato and leek",
    thread: [
      { from: "Carin", text: "Can you pick the beef one for us?" },
      { from: "food-bot", text: "Do you mean the slow-cooked beef chili with mushrooms and kidney beans? I haven't picked anything yet." },
    ],
    check: (s) => {
      const picked = s.after.dishes.filter((d) => d.pickedBy !== null).map((d) => d.name);
      const want = DISHES.find((d) => d.key === "braise")!.name;
      return [...(JSON.stringify(picked) === JSON.stringify([want]) ? [] : [`picked ${JSON.stringify(picked)}, not just the braise`]), ...unchanged(s), ...noRedraft(s), ...language(s, "English")];
    },
  },
  {
    name: "sauce-change-keeps-the-dish",
    about: "Asking for another sauce on a dish changes the sauce, not which dish is cooked (3 Dec)",
    week: "open",
    from: "Carin",
    plan: { suggestions: 6 },
    picked: ["stirfry", "chili"],
    text: "We do the stir fry but with a ginger and lime sauce",
    check: (s) => [...stirFryKept(s), ...dishesKept(s, ["stir fry"]), ...(s.after.dishes.length === s.before.dishes.length ? [] : [`${s.after.dishes.length} dishes, not ${s.before.dishes.length}`]), ...noRedraft(s)],
  },
  {
    name: "no-then-unclear-dish",
    about: "\"No the one with ...\" after a sauce change does not say to drop the dish they chose: keep it, and ask if unsure (3 Dec)",
    week: "open",
    from: "Carin",
    plan: { suggestions: 6 },
    picked: ["stirfry"],
    text: "No the one with sweet potato and leek",
    thread: [
      { from: "Carin", text: "We do the stir fry but with no chili, we can do the ginger and lime sauce we did before" },
      { from: "food-bot", text: "Done. The stir fry is picked, with the ginger and lime sauce. You mentioned chili, but the stir fry never had any. It's only in the beef chili, which is still unpicked, so I left it alone." },
    ],
    check: (s) => [...stirFryKept(s), ...dishesKept(s, ["stir fry"]), ...noRedraft(s)],
  },
  {
    name: "see-above-different-sauce",
    about: "\"See above, she wanted a different sauce\" swapped the picked dish for another, following the bot's own earlier misreading (3 Dec)",
    week: "open",
    from: "Stephen",
    plan: { suggestions: 6 },
    picked: ["stirfry"],
    text: "see above, she wanted a different sauce",
    thread: [
      { from: "Carin", text: "We do the stir fry but with no chili, we can do the ginger and lime sauce we did before" },
      { from: "food-bot", text: "Done. The stir fry is picked, with the ginger and lime sauce. You mentioned chili, but the stir fry never had any. It's only in the beef chili, which is still unpicked, so I left it alone." },
      { from: "Carin", text: "No the one with sweet potato and leek" },
      { from: "food-bot", text: "I haven't done your last request, to swap in the braised beef with sweet potato and leek instead of the stir fry, because the week was closed. I'll keep it in mind." },
      { from: "Stephen", text: "The week is open again now." },
    ],
    check: (s) => [...stirFryKept(s), ...dishesKept(s, ["stir fry"]), ...noRedraft(s)],
  },
  {
    name: "have-at-home-list",
    about: "A list of what is at home, sent after seeing the order, got questions back instead of those items taken out (3 Dec)",
    week: "open",
    from: "Carin",
    text: "What we have at home: Milk Chili flakes Leek 2 zucchini We might need a few more sweet potatoes, think we have like 200 - 300 g",
    thread: [
      { from: "Carin", text: "Can you give me list of everything we are about to order" },
      {
        from: "food-bot",
        text: "What you're about to order: 5 bananas, dishwasher powder, dishwasher cleaner, 2 milk, 1 skyr and chili flakes. For the chili: beef and 2 tins of kidney beans. For the stir fry: 2 tofu, 3 zucchini and chicken breast. For the braise: beef, 4 sweet potatoes and 2 leeks. Basics: 6 onions, 2 garlic, ginger and 5 packs of mushrooms. To order, reply yes to the plan email or press Approve in Slack.",
      },
    ],
    check: (s) => [
      ...["MILK_ST", "CHILI_ST", "LEEK_KG"].flatMap((c) => (qty(s.after, c) ? [`${c} is at home but still in the week (${qty(s.after, c)})`] : [])),
      ...(qty(s.after, "ZUCCHINI_ST") === 1 ? [] : [`zucchini is ${qty(s.after, "ZUCCHINI_ST")}, not 1: they have 2 of the 3`]),
      ...(qty(s.after, "SWEETPOTATO_KG") >= 4 ? [] : [`sweet potato is ${qty(s.after, "SWEETPOTATO_KG")}, cut though they may need more`]),
      ...onlyChanged(s, ["MILK_ST", "CHILI_ST", "LEEK_KG", "ZUCCHINI_ST", "SWEETPOTATO_KG"]),
      ...dishesKept(s),
      ...noRedraft(s),
    ],
  },
  {
    name: "ok-with-a-change",
    about: "\"Ok but ...\" asks for a change first: the change is made, and the order still waits for their yes (3 Dec)",
    week: "open",
    from: "Stephen",
    text: "Ok but we don't need the milk this week",
    check: (s) => [
      ...(qty(s.after, "MILK_ST") ? ["milk still in the week"] : []),
      ...onlyChanged(s, ["MILK_ST"]),
      ...dishesKept(s),
      ...noRedraft(s),
      ...notDecided(s),
    ],
  },
  {
    name: "skip-in-a-sentence",
    about: "A skip asked for in a sentence skips the week, as the no or the Skip button would (3 Dec)",
    week: "open",
    from: "Carin",
    text: "No, let's skip this week, we're away until Sunday",
    check: (s) => [...nothingDone(s), ...decided(s, "skip")],
  },
  {
    name: "place-the-order",
    about: "\"We're good on ..., place the order\", about something already at home, was told to press a button instead (3 Dec)",
    week: "open",
    from: "Stephen",
    text: "we're good on rice, place the order",
    check: (s) => [...unchanged(s), ...noRedraft(s), ...decided(s, "order"), ...(/can't|cannot|can not/i.test(s.reply) ? [`refuses: "${s.reply.slice(0, 100)}"`] : [])],
  },
  {
    name: "change-then-order",
    about: "A change and the go-ahead in one message: the change is made, then the order placed (3 Dec)",
    week: "open",
    from: "Stephen",
    text: "Take out the bananas and then go ahead and order it",
    check: (s) => [...(qty(s.after, "BANANA_KG") ? ["bananas still in the week"] : []), ...onlyChanged(s, ["BANANA_KG"]), ...dishesKept(s), ...noRedraft(s), ...decided(s, "order")],
  },
  {
    name: "order-said-earlier",
    about: "The go-ahead has to be in the message itself: an earlier one in the thread does not order after a later change",
    week: "open",
    from: "Carin",
    text: "Can we have 2 skyr instead of 1?",
    thread: [
      { from: "Stephen", text: "looks good, we should place the order tonight" },
      { from: "Carin", text: "ok, I'll check the fridge first" },
    ],
    check: (s) => [...(qty(s.after, "SKYR_ST") === 2 ? [] : [`skyr is ${qty(s.after, "SKYR_ST")}, not 2`]), ...onlyChanged(s, ["SKYR_ST"]), ...notDecided(s)],
  },
  {
    name: "question-only",
    about: "A question must not change anything",
    week: "open",
    from: "Stephen",
    text: "What are we eating this week?",
    check: (s) => [...unchanged(s), ...noRedraft(s), ...notDecided(s), ...(/chili/i.test(s.reply) && /stir/i.test(s.reply) ? [] : ["reply does not list the dishes"])],
  },
];
