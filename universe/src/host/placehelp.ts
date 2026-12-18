// What each of the town mode's sheets, tabs and pages is, in plain words (G2): what it is, what its numbers mean, and
// what you can do there. A "?" on every sheet and on the inspector opens the one for what is shown, as a page of the
// inspector's own, so Back comes to where you were. The same for every town: words only. And the game's words (U6), a
// glossary of what a player meets, each in one plain line: from ≡ and from the foot of every help page, which names a
// few of the words it uses.
import {
  placeAreasRef,
  placeSquadsRef,
  placeBeastsRef,
  placeWildsRef,
  placeBelowRef,
  placeCourtRef,
  placeBoundRef,
  placeCivicRef,
  placeFaithRef,
  placeGateRef,
  placeHelpRef,
  placeHistoryRef,
  placeLegendsRef,
  placeLevelsRef,
  placeMakingRef,
  placeNeighboursRef,
  placeTownRef,
  type PlaceInspectHelp,
  type PlaceInspectTown,
} from "../bridge/index.ts";

type Help = {
  readonly title: string;
  readonly what: string;
  readonly numbers: readonly (readonly [string, string])[];
  readonly can: readonly string[];
};

/** Every topic, by its key: a sheet (`sheet:`), a person's tab (`tab:`), a page (`page:`), and the town itself. */
export const HELP: Readonly<Record<string, Help>> = {
  town: {
    title: "Town mode",
    what: "You are inside one town of the world, watching its people live their day hour by hour. Whatever you do here stays in this town until you leave it.",
    numbers: [
      ["The clock", "The time of day in the town. ⏸ stops it; the other keys run it faster."],
      ["The signs on the right", "Alerts: what needs you now. Red is the worst."],
    ],
    can: [
      "Tap anyone or any building to open its page.",
      "Use the tabs at the foot for the town as a whole.",
      "🏘️ Town at the foot lists the town's own pages: below ground, its legends, its gate and more.",
      "≡ holds the lessons, how the town is run, the game's words, and leaving it.",
      "Hold a finger on any key a moment to read what it does; on a desk, rest the pointer on it.",
    ],
  },
  glossary: {
    title: "The game's words",
    what: "The words the town's pages use, each in one plain line, A to Z.",
    numbers: [],
    can: [
      "‹ Back goes to the page you came from.",
      "Hold a finger on any key a moment to read what it does.",
    ],
  },
  "page:townpages": {
    title: "The town's own pages",
    what: "Everything told of the town as a whole, each a tap away: what lies below it, its legends, who comes to its gate, its bound, its faith, what it lives on, its works and orders, its beasts, its history.",
    numbers: [],
    can: [
      "Tap a row to open that page; ‹ Back comes here again.",
      "🏘️ Town at the foot, or Town in ≡, brings this list back.",
    ],
  },
  "sheet:people": {
    title: "People",
    what: "Everyone who lives in the town, with what each is doing now.",
    numbers: [
      [
        "Mood",
        "From −100 to +100. Below the red tick on a person's page, they stop doing as they are told.",
      ],
      ["The bars", "How hungry, tired, cold and lonely each is: the fuller, the more it presses."],
      [
        "Urgent",
        "What most wants you in each: in want, abed, too unhappy to follow orders, a need near full.",
      ],
      ["41–60 of 212", "Which of all those shown this page holds. A page holds sixty."],
      ["▲ and ▼", "The way the list is ordered: ▲ smallest first (A to Z), ▼ largest first."],
    ],
    can: [
      "Tap a name to open their page.",
      "Pick a trade to see only those who work at it.",
      "Type in Find by name to see only those whose name has it.",
      "Tap Name, Urgent, Trade, Mood or Age over the list to order it by that; tap it again for the other way.",
      "Group puts them under a head each by household, street, trade or skill, with how many are in it.",
      "Idle, Sick or hurt, Unhappy, No home and Under arms show only those; tap again to see everyone.",
      "Pick many, tap rows to pick them (or Pick all on this page), then give one order to all of them: a trade, a draft, stand down, pin, healing first, their hours, an allowed area to keep to. It says how many took it, and why any did not.",
    ],
  },
  "sheet:stocks": {
    title: "Stocks",
    what: "What the town holds in its stores and its granary, and how long each thing will last.",
    numbers: [
      [
        "Lasts",
        "How many days each thing would last at the rate the town uses it today. Red is under a month.",
      ],
      [
        "Held",
        "How much there is: food in months' food (what one person eats in a month), everything else in units.",
      ],
      ["Today", "What came in and went out today."],
    ],
    can: [
      "Hold food back in the granary.",
      "Stop the market from selling something.",
      "Set bills: how much of a thing to keep made.",
    ],
  },
  "sheet:work": {
    title: "Work",
    what: "Who works at what: the fields, the herds, the crafts, hauling, building.",
    numbers: [
      ["Hands", "How many work at each."],
      ["Your aim", "The share of the town's grown people you want at each."],
      [
        "The grid",
        "The big number is a priority: 1 first, 3 last, – never. The small one is skill: 0 new to it, 4 a master.",
      ],
      [
        "Healing and Cooking (⌂)",
        "The town's own work, kept in the town only: who is its healer, and who cooks at each hearth. · is as they would.",
      ],
      [
        "Training and Teaching (⌂)",
        "Also the town's own: which keepers train its beasts to carry, and who teaches its young. Each leaves their own work for it.",
      ],
      ["🕘", "They have hours set: on their page's Work tab."],
    ],
    can: [
      "Move the shares to put more hands where they are needed.",
      "Open the grid to set each person's priorities.",
      "Find someone in the grid by name, and page through it with Prev and Next.",
      "Tap a Healing key to say who is the town's healer first, and a Cooking key to say who cooks at their hearth. 🩺 marks the healer now.",
      "Tap a Training key to set a keeper to train the town's beasts, a Teaching key to choose its teacher. 🩺 marks its teacher now too.",
    ],
  },
  "sheet:build": {
    title: "Build",
    what: "What the town could put up now, what each would take, and what is going up already.",
    numbers: [["What it takes", "The people and the stuff a building needs before it stands."]],
    can: [
      "Ask for a building: its people start on it.",
      "Tap a building going up to see how far it has got.",
    ],
  },
  "sheet:dangers": {
    title: "Dangers",
    what: "What threatens the town now (fire, sickness, war, hunger) and who has been hurt.",
    numbers: [["The hurt", "Those lying abed now, and with what."]],
    can: ["Hold the town to an answer: firebreaks, keeping the sick apart, mustering its people."],
  },
  "sheet:log": {
    title: "Log",
    what: "What has happened in the town since you came in, newest first.",
    numbers: [["The hour", "When on that day it happened."]],
    can: ["Tap a name to open their page, even if they have died or left."],
  },
  "tab:now": {
    title: "Now",
    what: "What this person is doing at this moment and why, how they feel, and what they need.",
    numbers: [
      ["Mood", "From −100 to +100. Below the red tick they stop heeding orders."],
      [
        "The need bars",
        "Hunger, tiredness, cold, want of company and comfort: 0% wants nothing, 100% can bear no more. Past its white tick a need comes before their work.",
      ],
    ],
    can: [
      "Why? ▸ shows every step behind what they do.",
      "Give them orders (Orders ▾).",
      "🎯 Follow keeps the view on them and has their day worked out in full; tap it again to let them go.",
    ],
  },
  "tab:mood": {
    title: "Mood",
    what: "Everything that cheers this person or weighs on them right now, and their mood as it all adds up.",
    numbers: [
      ["The bar", "Their mood, from −100 to +100. Below the red tick they stop heeding orders."],
      ["+ and −", "How much each thing lifts or lowers their mood."],
      ["Days", "How much longer it will last."],
    ],
    can: ["Tap who or what a feeling came from to open them."],
  },
  "tab:health": {
    title: "Health",
    what: "Their wounds and sickness, how each part of them is, and their body: what it is made of, how it lives, what it is written in.",
    numbers: [
      ["Each part", "Whole, hurt, or lost."],
      ["%", "Rough shares of their weight, by what their body is made of."],
    ],
    can: ["See who is tending them, and what they have taken."],
  },
  "tab:skills": {
    title: "Skills",
    what: "What this person is good at and how many hours they have put into each; then their character: traits, wants and mind.",
    numbers: [
      [
        "Hours",
        "Time spent at it: a hand at 200 hours, able at 800, skilled at 2,000, a master at 8,000.",
      ],
      ["★", "Taught at home as they grew: they took to it early."],
      ["Leanings", "Each against most of their people: 100 is as most are."],
    ],
    can: ["Put them to the work they are best at, from Orders."],
  },
  "tab:social": {
    title: "Social",
    what: "Their family, kin and household, then everyone else they know and what they think of each: friends, rivals.",
    numbers: [["Regard", "From hatred to love: how they feel about that person."]],
    can: ["Tap anyone to open them."],
  },
  "tab:gear": {
    title: "Gear",
    what: "What they hold and wear, and what it is made of.",
    numbers: [
      ["Worn", "How used up each thing is: 0% new; at 100% it is worn out and stops working."],
      ["kg", "How heavy all they hold is, by what it is made of."],
    ],
    can: ["Tap a thing to open its page."],
  },
  "tab:life": {
    title: "Life",
    what: "Their story: what has happened to them since you came in, newest first.",
    numbers: [],
    can: ["Their family is on Social, their character on Skills, their body on Health."],
  },
  "tab:work": {
    title: "Work",
    what: "Their trade, where they work and live, their hand at it, and their day: when they work, play and rest.",
    numbers: [
      ["Their hand at it", "How skilled they are at their own work."],
      ["Their day", "Each hour of today: at work, at play, or at home."],
      [
        "Their hours",
        "The hours you set them, kept in the town only: Work, Free, Sleep, or · as they would. What presses still comes first: hunger, cold, a fire.",
      ],
    ],
    can: [
      "Open their home or their workplace.",
      "Set their hours: choose Work, Free, Sleep or As they would, then tap an hour, or drag a finger across many.",
      "Clear their hours to let them keep the town's day again.",
      "Make healer: their healing set first, and they are the town's healer from now, where its land knows herb-lore.",
    ],
  },
  "page:person": {
    title: "A person",
    what: "One of the town's people.",
    numbers: [],
    can: [
      "Use the tabs to read about them; Orders to direct them.",
      "🎯 Follow keeps the view on them and has their day worked out in full.",
    ],
  },
  "page:lot": {
    title: "A building or a lot",
    what: "What stands here, who lives or works in it, and what it holds.",
    numbers: [["Units", "How much of each thing it holds."]],
    can: [
      "Look inside.",
      "Make it a meeting place or keep it clear.",
      "Stop its work, or post the guard here.",
      "On an open lot, raise a home by your hand; on a home or building, Its things ▸ to furnish it.",
    ],
  },
  "page:pick": {
    title: "Where to raise it",
    what: "Every lot of the town it fits is lit on the town: a home on any open lot, a building on lots in step with its size, under no other building.",
    numbers: [
      ["Green", "It fits there and clears no one's home."],
      [
        "Amber",
        "It fits there, but clears the homes of the households on those lots: said before you raise it.",
      ],
      [
        "Days",
        "How long its crew takes at their usual hours, at the least: they also fetch what it is built of.",
      ],
    ],
    can: [
      "Tap a lit lot on the town: its page opens with the raise there, and what it takes, before the key.",
      "Tap a lot not lit: the page says why it does not fit there.",
      "‹ Back or × puts the lights away.",
    ],
  },
  // (U16. The allowed areas: each a few lots, who keeps to which, Indoors while a danger lasts.)
  "page:areas": {
    title: "Allowed areas",
    what: "An area is a few lots of the town you pick and name. Those kept to one go only to its lots and to their own home: where they would go elsewhere, they keep company at its nearest lot, or stay at home, and their work outside it is not done. Indoors is their own home and nowhere else.",
    numbers: [
      [
        "Lots",
        "How many lots the area holds, the first few named. Each area has its own shade on the town.",
      ],
      [
        "Who keeps to it",
        "Everyone, the young, the old, the hurt and sick, a household, or anyone by name. One's own keeping comes first, then their household's, then their group's.",
      ],
      [
        "While the fire burns",
        "A keeping for as long as a danger lasts: let go at the day's turn once it is over.",
      ],
    ],
    can: [
      "➕ New area: name it, then tap lots on the town to put them in or take them out; ✔ Done keeps them.",
      "✏️ Change lots on an area: the same, from the lots it has.",
      "Keep… on an area: choose a group to keep to it. For a household or anyone by name, pick them on People, then 📍 Area.",
      "🏠 Keep the young indoors, while a fire burns or a siege lies: here, or on the alert.",
      "Let go on a row lets that group go where they would; Let go of it lets the area go, with who keeps to it.",
    ],
  },
  "page:furnish": {
    title: "Its things",
    what: "What the town has made for this home or building by your hand, what is being made, and what more it can make.",
    numbers: [
      [
        "+1 mood",
        "What a thing is worth to the mood of those who live or work there, read at each one's day's turn. All of a lot's at most +4.",
      ],
      ["A bed", "A bed more under its roof: one fewer sleeps on the floor, so its room is better."],
      [
        "Takes",
        "What it takes of the town's stores (taken as you give the order) and of its land (fetched by its crew).",
      ],
    ],
    can: [
      "Make: the town's willing grown make it, one thing at a time here.",
      "A person's Why? and Mood tabs say what their home's things give them.",
      "‹ Back goes to the building's page.",
    ],
  },
  "page:inside": {
    title: "Inside",
    what: "The rooms of a building, laid out from above, and who is in them.",
    numbers: [],
    can: ["Tap someone inside to open them."],
  },
  "page:item": {
    title: "A thing",
    what: "One thing someone holds: what it is made of, who made it, how worn it is.",
    numbers: [["Worn", "At 100% it stops working."]],
    can: [],
  },
  "page:fields": {
    title: "The fields",
    what: "The town's fields and flock, and who is out working them.",
    numbers: [],
    can: ["Tap someone in the fields to open them."],
  },
  "page:below": {
    title: "Below the town",
    what: "The ground under the town, what has been dug from it, and where its water comes from. A lode its land works can be dug by the town's own crew; the lode is its land's to decide.",
    numbers: [
      ["mm of rain", "How much rain falls on its land in a year."],
      ["Brought up", "What the town's dig has brought up, kept in its own heap."],
    ],
    can: [
      "⛏️ Dig a lode its land works: a crew of the town's willing grown leaves its own work to dig it.",
      "Give the dig a hand more or less, stop it, or give it up.",
      "Open its ground level by level.",
    ],
  },
  "page:work": {
    title: "A work",
    what: "Something fine the town made and keeps: who made it, and what it shows.",
    numbers: [],
    can: ["Open its maker."],
  },
  "page:legends": {
    title: "Its works and legends",
    what: "The fine things the town keeps, and the stories they tell.",
    numbers: [],
    can: ["Open each work."],
  },
  "page:gate": {
    title: "The gate",
    what: "Who comes to the town: traders, envoys, newcomers, raiders. Each party is seen walking in by the road, and has a page of its own.",
    numbers: [
      ["Today", "The parties of today: where each is now, to come, in the town, or gone on."],
      [
        "A caravan's goods",
        "What it brings and would take back, at the town's market prices, beside what the town holds. Read only.",
      ],
    ],
    can: [
      "Shut the gate to newcomers, or open it.",
      "Tap a party, or one of them walking in the town, to open its page.",
      "Before a party comes: Let in or Turn away, whatever the gate's order. Each answer goes in the History's orders.",
    ],
  },
  "page:family": {
    title: "Family",
    what: "A person's family: parents, partner, children, and the dead among them. Their Social tab shows it too.",
    numbers: [],
    can: ["Tap anyone to open them."],
  },
  "page:bound": {
    title: "The bound",
    what: "Captives and those held by the town's justice.",
    numbers: [],
    can: ["Free someone by your word."],
  },
  "page:faith": {
    title: "Faith and rank",
    what: "The town's faith, its holy places, and those of rank.",
    numbers: [],
    can: [],
  },
  "page:dead": {
    title: "One of the dead",
    what: "Someone who died here, as the town remembers them.",
    numbers: [],
    can: ["Open their family and friends."],
  },
  "page:character": {
    title: "Character",
    what: "A person's traits, best skills, what they want, and how their mind works. Their Skills tab shows it too.",
    numbers: [["The bars", "How they lean, against most of their people: 100 is as most are."]],
    can: [],
  },
  "page:body": {
    title: "Body",
    what: "What a person's body is made of and how it lives, as their world made it. Their Health tab shows it too.",
    numbers: [["%", "Rough shares of their weight, by what their body is made of."]],
    can: [],
  },
  "page:making": {
    title: "What it lives on",
    what: "What the town holds, makes, drinks and burns, and what it is short of.",
    numbers: [["kg", "How much it holds, by what it is made of."]],
    can: [],
  },
  "page:civic": {
    title: "Its works and orders",
    what: "What is being built, what its land may learn next (its land's to decide), the town's own study, and every order you have given it.",
    numbers: [
      ["%", "How far each building has got."],
      [
        "h given",
        "Hours of work the town's teacher has given its young, which they come of age with.",
      ],
    ],
    can: [
      "Open a building going up.",
      "📖 Teach: set one of its most learned to teach the town's young; Let go to stop.",
    ],
  },
  "page:whatnow": {
    title: "What now?",
    what: "The few things most worth doing next in this town, the most pressing first, read off the town as it stands now.",
    numbers: [],
    can: [
      "🎯 Go to: send the eye to where it is.",
      "Open ▸: open its page.",
      "A sheet's key: open the sheet where it is done.",
    ],
  },
  "page:desk": {
    title: "The head's desk",
    what: "Who runs the town in your stead and why them, what weighs on them now with its number, what they will do at their next look, and the matters you took over from them.",
    numbers: [
      [
        "In 100",
        "How hard a danger presses the head, or how much of its needs the land's food meets: out of a hundred.",
      ],
      [
        "Their draw",
        "A number of the head's own for each answer: they take the answer up when its chance is above it.",
      ],
      [
        "Next look",
        "The head looks the town over every hour of its clock, and weighs asking the town for building at the day's turn.",
      ],
    ],
    can: [
      "Give back: hand a matter you took over back to the head; they see to it again from their next look.",
      "🎯 Go to: send the eye to what a decision was of.",
      "Tap the head's name to open their page.",
    ],
  },
  "page:chronicle": {
    title: "Chronicle",
    what: "A day of the town told: what befell its people that day, the rarest first, and below it the stories going on now, its threads, each with its last few beats.",
    numbers: [
      ["The days", "Yesterday, or a day before it as far back as the town's log still keeps."],
    ],
    can: [
      "‹ Day before and Day after ›: read the days either side.",
      "🎯 Go to: send the eye to whom it befell. Open ▸: their page.",
      "In a town watched, the Drama, Love, A family and Work keys on the bar follow these stories.",
    ],
  },
  "page:fight": {
    title: "A fight in the street",
    what: "Two of the town come to blows: who, where and when, how it ended, who saw it and what each did and made of it, and what it cost them all, the case before the town's justice too.",
    numbers: [
      [
        "Mood",
        "How much the fight moved each one's mood who saw it: below nought it weighs on them, above it they were glad.",
      ],
      [
        "Thinks the worse",
        "How far they think the less of one of the two for it, on the way they think of them (−100 to +100).",
      ],
    ],
    can: [
      "Open ▸ a name: their page.",
      "🎯 Go to: send the eye to where they fought.",
      "A tap on two fighting in the street, a fight's line in the Log or the Chronicle, or one on a person's Social tab opens it.",
      "A brawl at the market with those come from another town is laid the same: Open ▸ one come leads to their town on Neighbours.",
    ],
  },
  // (U15.)
  "page:neighbours": {
    title: "Neighbours",
    what: "The towns near this one, as the world reckons them: how each stands to it (at war, at feud, rivals, bound, trading, at peace) and why, and what the town's people think of its folk.",
    numbers: [
      [
        "What they think of its folk",
        "From −100, cannot abide them, to +100: their realms' regard, deepened by blows at the market and blood between their crews.",
      ],
      [
        "Units a year",
        "Goods passing between the two lands in a year: a unit is a month's food, or so much of any other good.",
      ],
    ],
    can: [
      "Tap a town: what stands between them, each a key to its own page.",
      "Open ▸ a raid or a brawl at the market it met: its page.",
      "Only towns it stands against as rivals, at war or at feud can come to blows at its market.",
    ],
  },
  "page:raid": {
    title: "Raiders at the gate",
    what: "Raiders come up the town's road: who and whence, the town's alarm and what its people did, the answers open to it, the fight at its walls, and what the raid cost as the world tells it.",
    numbers: [
      [
        "Mood",
        "How much seeing them come moved each one's mood: afraid, the less bold the more, for a few days.",
      ],
      [
        "Fell",
        "The world's own count of those who fell: of those who rose, the town's share by its people; the soldiers, of their own seat.",
      ],
    ],
    can: [
      "Shut the gate, Stand to arms, Post them at the walls: the town's own orders, given here.",
      "🏠 Keep the young indoors while raiders are at the gate: let go once they are gone and the fight is over.",
      "🎯 Go to: send the eye to the square, where the road comes in.",
      "The fight at the walls: the squads that met them, who led each, who fell and where each stood. How many fell is the world's count; who, by where they stood.",
      "🛡️ The town's squads ▸: post each where it should stand before the next raid.",
    ],
  },
  // (U17.)
  "page:squads": {
    title: "Squads",
    what: "Those the town stands to arms, in squads of neighbours, eight at the most, each led by its boldest or by the one you choose. Each stands where you post it; as raiders come, those at the gate or the walls meet them there.",
    numbers: [
      ["Squad · 6", "How many stand to arms in it, its leader among them."],
      [
        "Who falls",
        "How many of the town fall in a raid is its world's count: its share of its land's dead in the rising. Who falls is by where each stands: those at the walls and the gate first, then the rest under arms, then those out about the gate, out of doors, at home, and those kept indoors the last.",
      ],
    ],
    can: [
      "📍 Post…: at the gate, at the walls, at one of the town's lots, or with the rest (where the town's post puts those under arms).",
      "👥 Who is of it, then 🚩 Lead: make one of it lead the squad. Its post goes with it.",
      "🎯 Go to: the eye to its leader. Leader ▸: their page.",
      "Stand to arms: where none of the town stands to arms, the call to arms, given here.",
    ],
  },
  // (U14.)
  "page:killing": {
    title: "A killing in the town",
    what: "One of the town killed: who did it where the town knows, who died, where and when, why as the town tells it, who saw it, what it cost, and the case at its court.",
    numbers: [
      [
        "Mood",
        "How much seeing it moved each one's mood: far below nought for those who lost their own, less for the rest.",
      ],
      [
        "Thinks the worse",
        "How far they think the less of the one who killed for it, on the way they think of them (−100 to +100).",
      ],
      [
        "Fear in the street",
        "How many feared for days after: those near enough to hear it, the more, and the rest of the town who heard of it.",
      ],
    ],
    can: [
      "Open ▸ a name: their page; the one killed's is among the town's dead.",
      "🎯 Go to: send the eye to where it happened.",
      "A tap on those in it in the street, its line in the Log or the Chronicle, a person's Social tab, or the court's page opens it.",
    ],
  },
  "page:court": {
    title: "The town's court",
    what: "Who judges in the town and how far its justice reaches; each killing and what came of it; its other cases of late.",
    numbers: [
      [
        "Brought, of a hundred",
        "Of those whose wrong is known, how many it brings before it: the rest go free. One taken in the act is always brought.",
      ],
    ],
    can: [
      "Open ▸ a killing: its page, with its witnesses and its verdict.",
      "Open ▸ a case: the page of the one brought.",
      "It is one of the town's own pages, under 🏘️ Town.",
    ],
  },
  "page:history": {
    title: "History",
    what: "How the town has gone: its people, its days of food, their mood, the sick and hurt, those without a roof, and births and deaths, read at each day's turn; and below, the orders given it.",
    numbers: [
      [
        "Each chart",
        "A line over the days, its last value at the top right, its lowest and highest under it.",
      ],
      [
        "The ledger",
        "Each order with its day, yours (✋) or the head's (🏛), and how one number stood before it and in the days after. It says what moved, never why.",
      ],
    ],
    can: [
      "30 days, A year and All: draw the charts over that range.",
      "📈 History in ≡, or 🏘️ Town at the foot, brings this page back.",
    ],
  },
  "page:why": {
    title: "Why?",
    what: "Why this person is doing what they do now, step by step: the reason, with the numbers that decided it, and what lies behind it in the town.",
    numbers: [
      [
        "The numbers",
        "What weighed most when they chose: the higher, the more it pressed on them.",
      ],
    ],
    can: ["Tap a step to open its page.", "🎯 or 📍: send the eye to the person or the place."],
  },
  "page:levels": {
    title: "The ground, level by level",
    what: "The ground under the town from the soil down: its graves and wells, the water, then each depth its mines are dug to.",
    numbers: [["Shaded", "A level deeper than this land can dig yet."]],
    can: ["▲ and ▼: go up or down a level.", "📍: send the eye to where something is dug."],
  },
  "page:wilds": {
    title: "The wild about it",
    what: "The wild beasts of this town's land, seen on the ground about it: which hunt, which are hunted, and which live on the kills. Who lives here and how many are its world's; nothing here is the town's to order.",
    numbers: [
      ["Red mark", "On the ground under a beast that hunts."],
      ["Green mark", "On the ground under a beast that is hunted."],
      [
        "Of what this land first held",
        "How many of a kind its land holds now against what it held before anyone took from it.",
      ],
    ],
    can: [
      "Tap a kind to open its card.",
      "🎯 Go to: send the eye to the nearest of that kind.",
      "Tap any beast on the ground for its card.",
      "Read each hunt, and why the band went out, in the Log.",
    ],
  },
  "page:wild": {
    title: "A wild beast",
    what: "One kind of this land's wild beasts: what it is, what it eats, what hunts it, where it keeps, and how many this land holds. Now and Why say what the beast you tapped is doing this hour and the reason.",
    numbers: [
      ["Now", "What this beast is doing at this hour."],
      [
        "Why",
        "The reason: a hunting band by how long since it last fed, a herd by the band that is after it, the night, or its feeding.",
      ],
      ["Its band's days", "Each run of its band of late: when, at what, and how it ended."],
    ],
    can: [
      "🎯 Go to: send the eye to this beast.",
      "Tap what it hunts, or what hunts it, to open that card.",
      "‹ Back goes to the page before.",
    ],
  },
  "page:beasts": {
    title: "Beasts and power",
    what: "The town's herds and the wild beasts it could keep, who keeps them and how well, its beasts trained to carry, and what drives its work. Its herds and power are its land's to decide.",
    numbers: [
      ["Hours at the herds", "How well a keeper knows the herds, from their hours with them."],
      [
        "Trained",
        "Beasts its keepers trained to carry; each carries a share of its weight for a work by your hand.",
      ],
    ],
    can: [
      "Open a keeper's page.",
      "🐂 Train: set a keeper to train its beasts; they win nothing from the flock meanwhile.",
      "See which kinds of power this land knows, and which it does not yet.",
    ],
  },
};

/**
 * The game's words (U6), each in one plain line: what a player meets on the town's pages and keys, said once here so no
 * page need say it again. Each with its key (the glossary opened at it), and where a help page uses the word, what finds
 * it there (`finds`: only the words a player would stop at; mood, say, is on every page and is linked from none).
 */
export const GLOSSARY: readonly {
  readonly key: string;
  readonly word: string;
  readonly line: string;
  readonly finds?: RegExp;
}[] = [
  {
    key: "abed",
    word: "Abed",
    line: "Lying in bed hurt or sick: they do no work until they are well.",
    finds: /\babed\b/i,
  },
  {
    // (U16.)
    key: "area",
    word: "Allowed area",
    line: "A few lots you pick and name. Those kept to one go only there and home; work outside it is not done.",
    finds: /\ballowed areas?\b|\bkept to (an|one|its) area\b/i,
  },
  {
    // (U17.)
    key: "squad",
    word: "Squad",
    line: "Those standing to arms, eight at the most, neighbours by where they live, under one who leads them. Each stands where you post it.",
    finds: /\bsquads?\b/i,
  },
  {
    // (U17.)
    key: "walls-fight",
    word: "The fight at the walls",
    line: "Raiders met at the gate by the squads that stand there. How many of the town fall is the world's count; who falls is by where each stands.",
    finds: /\bfight at the walls\b|\bat the walls\b/i,
  },
  {
    key: "alert",
    word: "Alert",
    line: "A sign down the right: something wants you. Red is danger, amber is to see to, grey is worth knowing.",
  },
  {
    key: "answers",
    word: "Answers",
    line: "Standing orders the town is held to against a danger: a fire watch, the sick kept apart, grain put by, a call to arms.",
    finds: /an answer|firebreaks|keeping the sick apart/i,
  },
  {
    // (U18.)
    key: "dig",
    word: "Dig",
    line: "A lode its land works, dug by the town's own crew. What they bring up is kept in the town's own heap; the lode and when it gives out are its land's.",
    finds: /\bthe dig\b|\bdig its\b|own heap/i,
  },
  {
    // (U18.)
    key: "landsdecide",
    word: "Its land's to decide",
    line: "What the town's world settles, not you: what its land comes to know, its lodes, its herds, its power. Each page says which is which.",
    finds: /its land's to decide/i,
  },
  {
    key: "bills",
    word: "Bills",
    line: "How much of a good the town keeps made: its makers stop at that, and turn to the next good billed.",
    finds: /\bbills?\b/i,
  },
  {
    key: "bleeding",
    word: "Bleeding",
    line: "A wound not yet dressed loses blood every ten minutes, until a healer or one of their own dresses it.",
  },
  {
    key: "byhand",
    word: "By your hand",
    line: "Raised or made by the town's own people because you picked it: a home on a lot you chose, a thing for a home or building. Kept with the town only.",
    finds: /by your hand/i,
  },
  {
    key: "chronicle",
    word: "Chronicle",
    line: "The town's days told: at each day's turn in a town watched, the day's few most telling happenings, the rarest first, each a tap from where it was.",
    finds: /chronicle/i,
  },
  {
    key: "bound",
    word: "Bound",
    line: "Held by the town: a captive, or one its justice holds. Your word can free one.",
    finds: /\bbound\b|captives/i,
  },
  {
    key: "broken",
    word: "Broken down",
    line: "One whose mood fell past bearing: for a while they lash out, eat all in sight, pray or wander.",
  },
  {
    key: "drafted",
    word: "Drafted",
    line: "Put under arms by name: they stand where you told them, whatever the rest do, until stood down.",
    finds: /\bdraft/i,
  },
  {
    key: "festering",
    word: "Festering",
    line: "A wound gone bad: it worsens without a healer's remedies, and can kill.",
  },
  {
    // (U13.)
    key: "fight",
    word: "A fight in the street",
    line: "Two who cannot abide each other come to blows where they are, those near looking on; tap the fight (👊) for its page.",
    finds: /fights?|blows/i,
  },
  {
    // (U14.)
    key: "killing",
    word: "A killing",
    line: "One of the town killed, as many as its land's killings at its share of the land's people; tap those in it (🔪) for its page.",
    finds: /killings?|killed/i,
  },
  {
    // (U14.)
    key: "court",
    word: "The town's court",
    line: "Where the town's justice hears a wrong: who judges, how far it reaches, each killing and its verdict.",
    finds: /town's court|its court/i,
  },
  {
    // (U15.)
    key: "neighbours",
    word: "Neighbours",
    line: "The towns near this one as the world reckons them: at war, at feud, rivals, bound, trading or at peace, each with why.",
    finds: /neighbours?/i,
  },
  {
    // (U15.)
    key: "raiders",
    word: "Raiders",
    line: "Those risen in the town's land against the realm that holds it, seen coming up its road: fought, not asked at the gate.",
    finds: /raiders?|raids?/i,
  },
  {
    // (U15.)
    key: "fray",
    word: "A brawl at the market",
    line: "Blows at the market between the town's own and those come from a town it stands against, as rivals, at war or at feud.",
    finds: /brawls? at the market|at the market with/i,
  },
  {
    // (U14.)
    key: "dread",
    word: "Fear in the street",
    line: "After a killing those near it, and the rest who hear of it, are afraid for some days: less so the bold.",
    finds: /fear in the street|afraid in the street/i,
  },
  {
    key: "follow",
    word: "Follow (🎯)",
    line: "Keeps the eye with one person as they go, and has their day worked out in full detail.",
  },
  {
    key: "full",
    word: "Worked out in full detail",
    line: "A day the town works out ten minutes at a time, for those you look at, follow or pin; the rest hour by hour or every three hours. Nothing they do is lost.",
    finds: /in full/i,
  },
  {
    key: "gate",
    word: "The gate",
    line: "Where traders, envoys, newcomers and raiders come to the town. It can be shut to newcomers.",
  },
  {
    key: "party",
    word: "A party at the gate",
    line: "Those who come to the gate together: a caravan, an envoy, or those asking to live in the town. Tap one walking in to open its page.",
    finds: /party|parties/i,
  },
  {
    key: "gateanswer",
    word: "Let in, Turn away",
    line: "Your word on one party, given before it comes, whatever the gate's order. Those asking to live in the town are taken in or sent on.",
    finds: /let in|turn away/i,
  },
  {
    key: "barter",
    word: "A caravan's goods",
    line: "What a caravan brings and would take back, at the town's market prices. Read only: the town's own market decides what it buys and sells.",
    finds: /caravan's goods/i,
  },
  {
    key: "granary",
    word: "Granary",
    line: "The town's store of grain: food held back there is kept for leaner days.",
    finds: /granary/i,
  },
  {
    key: "head",
    word: "The head",
    line: "One of the town's own people, who runs it when you choose 🏛: they give the orders a player would, each in the Log with why.",
    finds: /its head|the head/i,
  },
  {
    key: "desk",
    word: "The head's desk",
    line: "The page of a town its head runs: who they are and why, what weighs on them, what they will do next, and Give back for what you took over.",
    finds: /head's desk|their desk/i,
  },
  {
    key: "history",
    word: "History",
    line: "The town's numbers read at each day's turn while it is entered (people, food, mood, the sick, the roofless), drawn day by day.",
    finds: /\bhistory\b/i,
  },
  {
    key: "household",
    word: "Household",
    line: "Those who live under one roof and eat from one pantry.",
  },
  {
    key: "hours",
    word: "Hours at a skill",
    line: "Time spent at a work: a hand at 200 hours, able at 800, skilled at 2,000, a master at 8,000.",
  },
  {
    key: "leanings",
    word: "Leanings",
    line: "How a person leans, against most of their people: 100 is as most are.",
  },
  {
    // (U16.)
    key: "indoors",
    word: "Indoors",
    line: "The ready-made area: one's own home and nowhere else. The young can be kept indoors while a fire burns or a siege lies.",
    finds: /\bindoors\b/i,
  },
  {
    key: "ledger",
    word: "Ledger",
    line: "The orders given the town, each with its day, yours or the head's, and how a number moved after it: what moved, never why.",
    finds: /\bledger\b/i,
  },
  {
    key: "lit",
    word: "Lit lots",
    line: "Where you pick a raise, the lots it fits are lit: green, or amber where it clears homes. Tap one to raise it there; one not lit says why not.",
    finds: /\blit\b/i,
  },
  {
    key: "lot",
    word: "Lot",
    line: "A plot of the town's ground with a number: a home, a workshop, a field's edge, or bare.",
    finds: /\blots?\b/i,
  },
  {
    key: "months",
    word: "Months' food",
    line: "What one person eats in a month: how the town's food is counted.",
    finds: /months' food/i,
  },
  {
    key: "mood",
    word: "Mood",
    line: "How someone feels, from −100 to +100: what cheers them and what weighs on them, added up. Their Mood tab lists each reason, its size and how long it lasts.",
  },
  {
    key: "needs",
    word: "Needs",
    line: "Hunger, tiredness, cold, want of company and comfort: 0% wants nothing, 100% can bear no more. Past a bar's white tick, the need comes before their work.",
  },
  {
    key: "unheeding",
    word: "Not heeding orders",
    line: "Below the red tick on the mood bar a person no longer does as they are told, till their mood comes up.",
    finds: /heeding orders|heed orders|follow orders|doing as they are told/i,
  },
  {
    key: "openlot",
    word: "Open lot",
    line: "A lot of the town's plan with nothing on it: no home, no building, no ash. A home can be raised there by your hand.",
    finds: /open lot|lies open/i,
  },
  {
    key: "overlay",
    word: "Overlay (🗺)",
    line: "A colour laid on the town's lots for one thing (needs, mood, room, work, age, danger), to see where it is worst.",
  },
  {
    key: "pace",
    word: "Pace",
    line: "How fast the town's clock runs: ⏸ stops it; 1 min/s is a minute of its day each second.",
  },
  {
    key: "pin",
    word: "Pin (📌)",
    line: "Keeps someone on the people bar, their day worked out in full, until you let them go.",
    finds: /\bpin\b|pinned/i,
  },
  {
    key: "priorities",
    word: "Priorities",
    line: "What each person turns to first when they are free to choose: 1 first, 3 last, – never. Set on the Work sheet's grid.",
    finds: /priorit/i,
  },
  {
    key: "schedule",
    word: "Schedule (their hours)",
    line: "The hours you set someone, in the town only: at work, free, asleep, or as they would. What presses still comes first.",
    finds: /their hours|\bschedule/i,
  },
  {
    key: "ownwork",
    word: "Town's own work",
    line: "Healing and cooking, set by person in the town only: who is its healer, and who cooks at each hearth. Hunting is its land's foragers'.",
    finds: /town's own work|healing and cooking/i,
  },
  {
    key: "regard",
    word: "Regard",
    line: "How one feels about another, from hatred to love.",
  },
  {
    key: "shares",
    word: "Shares",
    line: "The part of the town's grown people you want at each trade: the fields, the herds, the crafts, hauling.",
    finds: /\bshares\b/i,
  },
  {
    key: "sheet",
    word: "Sheet",
    line: "A list at the foot of the screen: People, Stocks, Work, Build, Dangers, Log.",
  },
  {
    key: "site",
    word: "Site",
    line: "A lot where a building is going up: how far it has got is on its page.",
  },
  {
    // (U13.)
    key: "saw",
    word: "Those who saw it",
    line: "Those near a fight: each runs, steps back, watches, steps in or runs for the watch by their nature and ties, and remembers it.",
    finds: /saw it/i,
  },
  {
    key: "take",
    word: "Taking over",
    line: "An order of yours on a matter the head had set: the head leaves it to you from then, and says so in the Log. Give back on their desk returns it.",
  },
  {
    key: "things",
    word: "Things",
    line: "A bed, chair, rug, hanging, shrine or long table made by your hand for a home or building: a little to the mood of those there, at their day's turn.",
    finds: /its things|furnish/i,
  },
  {
    key: "thread",
    word: "Thread",
    line: "A story of the town read off its log and ties: a feud, a courtship, a household's days, a sickness, a rivalry at work. Who, its last beats, where it stands.",
    finds: /bthreads?b|stories going on/i,
  },
  {
    key: "townpages",
    word: "The town's own pages",
    line: "Pages of the town as a whole: below ground, its legends, its gate, its neighbours, the bound, faith, what it lives on, its works, its beasts, its court, its history.",
  },
  {
    // (U13.)
    key: "thewatch",
    word: "The watch",
    line: "Those standing to arms where a guard's post is given: one who sees a fight may run for them, and they come to part it.",
    finds: /the watch/i,
  },
  {
    key: "arms",
    word: "Under arms",
    line: "Called to arms against a siege or a raid: its grown leave their work to stand with the guard.",
    finds: /under arms|mustering|to arms/i,
  },
  {
    key: "watch",
    word: "Watching",
    line: "A way to play with no orders: the eye is led to what happens, and the line at the foot says who it is with and why.",
  },
  {
    // (U18.)
    key: "teacher",
    word: "Teacher",
    line: "One of the town set to teach its young: they give them hours of the work they know, and do none of their own meanwhile.",
    finds: /\bteach/i,
  },
  {
    // (U18.)
    key: "training",
    word: "Training",
    line: "A keeper set to train the town's beasts to carry. A trained beast carries a share of its weight on a load fetched for a work by your hand.",
    finds: /\btrain(ing|ed)?\b/i,
  },
  {
    key: "zone",
    word: "Zone",
    line: "A building made a meeting place for those near, or kept clear so that no one goes there but to a fire.",
    finds: /meeting place|kept? clear/i,
  },
];
/** How many of the game's words a help page links at most (U6: kept light). */
const GLOSSED_MOST = 3;

/**
 * The town's own pages listed (U3): before, only a tap on its square's open ground led to them. Words and refs alone, the
 * same for every town: nothing of the world is read, and no place is made by asking.
 */
export function placeTownPages(town: string): PlaceInspectTown {
  return {
    kind: "townpages",
    ref: placeTownRef(town),
    name: "The town's own pages",
    icon: "🏘️",
    sub: "Each a tap away; ‹ Back comes here again",
    pages: [
      {
        icon: "⛏️",
        name: "Below ground",
        words: "What lies under the town, what is dug, and the water it draws",
        ref: placeBelowRef(town),
      },
      {
        icon: "🪜",
        name: "Its ground, level by level",
        words: "Each depth of its ground, and what is dug at each",
        ref: placeLevelsRef(town),
      },
      {
        icon: "📜",
        name: "Its legends",
        words: "Its works, its battles, the seldomest of what befell it",
        ref: placeLegendsRef(town),
      },
      {
        icon: "🚪",
        name: "At the gate",
        words: "Who has come to the town, and who comes",
        ref: placeGateRef(town),
      },
      {
        // (U15.)
        icon: "🗺️",
        name: "Neighbours",
        words: "The towns near it, how each stands to it and why, its raids and brawls",
        ref: placeNeighboursRef(town),
      },
      {
        icon: "⛓️",
        name: "The bound",
        words: "Its captives, and those its justice holds",
        ref: placeBoundRef(town),
      },
      {
        icon: "⛩️",
        name: "Faith and rank",
        words: "Its faith, its shrines, and those of rank",
        ref: placeFaithRef(town),
      },
      {
        icon: "⚗️",
        name: "What it lives on",
        words: "What it holds, makes, drinks and burns, and what it is short of",
        ref: placeMakingRef(town),
      },
      {
        icon: "🏛️",
        name: "Its works and orders",
        words: "What it is raising, what it may find next, your standing orders",
        ref: placeCivicRef(town),
      },
      {
        icon: "🐂",
        name: "Beasts and power",
        words: "Who keeps its flock, what pulls for it, what drives its works",
        ref: placeBeastsRef(town),
      },
      {
        icon: "🐾",
        name: "The wild about it",
        words: "The wild beasts of its land: what hunts, what is hunted, and why each does what it does",
        ref: placeWildsRef(town),
      },
      {
        // (U14.)
        icon: "⚖️",
        name: "Its court",
        words: "Who judges, each killing and its verdict, its other cases of late",
        ref: placeCourtRef(town),
      },
      {
        icon: "📈",
        name: "History",
        words: "Its people, food, mood, sick and roofless day by day, and the orders given it",
        ref: placeHistoryRef(town),
      },
      // (U16. Its allowed areas.)
      {
        icon: "📍",
        name: "Allowed areas",
        words: "Lots you pick and name, and who is kept to them: the young indoors in a fire",
        ref: placeAreasRef(town),
      },
      // (U17. Its squads.)
      {
        icon: "🛡️",
        name: "Squads",
        words: "Those under arms in squads: who leads each, where each stands as raiders come",
        ref: placeSquadsRef(town),
      },
    ],
  };
}

/** The topic for what a sheet, a tab or a page is (G2): its own, else the town's. */
export function helpTopic(of: string): string {
  return HELP[of] ? of : "town";
}

/**
 * A help page (G2), for its topic; the glossary's (U6) opened at one of its words where the topic says which
 * ("glossary#bills"). Each page but the glossary names a few of the game's words it uses, each a tap from its line.
 */
export function placeHelp(town: string, topic: string): PlaceInspectHelp {
  const [asked = "", at] = topic.split("#"),
    key = helpTopic(asked),
    h = HELP[key]!;
  if (key === "glossary") {
    const lit = at && GLOSSARY.some((g) => g.key === at) ? at : null;
    return {
      kind: "help",
      ref: placeHelpRef(town, lit ? `${key}#${lit}` : key),
      topic: key,
      name: h.title,
      icon: "📖",
      sub: `${GLOSSARY.length} words, each in a line`,
      what: h.what,
      numbers: [],
      can: h.can,
      words: [...GLOSSARY]
        .sort((a, b) => a.word.localeCompare(b.word))
        .map(({ key, word, line }) => ({ key, word, line })),
      lit,
    };
  }
  const said = [h.what, ...h.numbers.flat(), ...h.can].join(" ");
  return {
    kind: "help",
    ref: placeHelpRef(town, key),
    topic: key,
    name: `What is this? ${h.title}`,
    icon: "❔",
    sub: "In plain words",
    what: h.what,
    numbers: h.numbers,
    can: h.can,
    glossed: GLOSSARY.filter((g) => g.finds?.test(said))
      .slice(0, GLOSSED_MOST)
      .map(({ key, word }) => ({ key, word })),
  };
}
