import written from "./workspace.json";

const CLIENTS =
  "Meridian Bluepeak Solstice Tidewater Fernhill Lumen Ironbridge Oakline Quarry Pinecrest Redwood Harborview Larkspur Copperfield Stonegate Willowbank Brightwater Foxglove Kestrel Maplewood Nightingale Ridgeway Silverlake Thornbury".split(
    " ",
  );

const PEOPLE = "Ana Marcus Priya Tom Helen Diego Yuki Sofia Omar Clara Felix Nina Peter Lucia Ravi Emma Jonas".split(" ");
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const MONTHS = ["January", "March", "April", "June", "August", "September", "November"];
const METRICS = ["cost per lead", "booked demos", "online sales", "store visits", "new subscribers", "repeat orders"];
const CHANNELS = ["email", "chat", "a phone call", "a shared document"];
const TONES = ["warm and direct", "formal and precise", "playful but clear", "calm and technical", "short and practical"];
const COLORS = ["navy and sand", "forest green and cream", "terracotta and white", "charcoal and yellow", "teal and grey"];
const AUDIENCES = [
  "owners of small clinics",
  "parents of young children",
  "finance managers at mid-sized companies",
  "people renovating their first home",
  "restaurant managers",
  "runners training for a first race",
  "teachers in private schools",
];
const TESTS = ["display ads", "influencer posts", "a referral coupon", "printed flyers", "webinars", "long videos"];
const TOOLS = ["Google Analytics", "HubSpot", "Looker Studio", "Shopify", "Klaviyo", "Airtable", "Search Console"];

const clientMemories = (client: string, index: number) => {
  const pick = <T>(values: readonly T[], shift = 0) => values[(index + shift) % values.length] as T;
  const [lead, approver, finance] = [pick(PEOPLE), pick(PEOPLE, 5), pick(PEOPLE, 11)];
  const budget = 3000 + ((index * 7) % 24) * 500;
  const search = 40 + ((index * 5) % 7) * 5;
  const topics: [topic: string, name: string, description: string, body: string][] = [
    [
      "report",
      "weekly report",
      `How ${client} wants its weekly report`,
      `${client} gets its report every ${pick(DAYS)} before ${9 + (index % 4)} am, sent by ${pick(CHANNELS)}. Start with ${pick(METRICS)} compared with the previous week, then ${pick(METRICS, 2)}. List up to ${3 + (index % 3)} changes made in the period and what comes next. ${lead} forwards it to the board, so write out every acronym. If a number drops more than ${10 + (index % 4) * 5} percent, explain the reason in the first paragraph instead of leaving it for the end.`,
    ],
    [
      "contacts",
      "contacts",
      `Who is who at ${client} and who approves what`,
      `${lead} runs the account day to day and answers faster by ${pick(CHANNELS, 1)}. ${approver} approves anything that goes public and needs ${1 + (index % 3)} business days to look at it. ${finance} takes care of payments. Copy ${lead} in every message to ${approver}. Do not write to the founder directly unless the site is down. In ${pick(MONTHS, 3)} most of the team is on vacation, so ask for approvals before that.`,
    ],
    [
      "budget",
      "budget",
      `Monthly media budget of ${client} and its split`,
      `${client} spends ${budget.toLocaleString("en-US")} dollars a month on media. Search ads take ${search} percent, social ads ${90 - search} percent, and the last 10 percent is for tests. Anything above ${200 + (index % 5) * 100} dollars outside the plan needs a yes from ${approver}. The amount goes up by ${15 + (index % 4) * 5} percent in ${pick(MONTHS)}, the strongest month of the year. Money left over moves to the next month only within the same quarter.`,
    ],
    [
      "brand",
      "brand",
      `Tone, colors and words of the ${client} brand`,
      `The tone is ${pick(TONES)}. Colors are ${pick(COLORS)}, and the logo always sits on a plain background. Titles have up to ${6 + (index % 4)} words. Avoid the words "cheap" and "solution", and never promise a result with a date. ${client} is written as one word with a single capital letter. Photos show real customers whenever possible, never stock images of people shaking hands.`,
    ],
    [
      "contract",
      "contract",
      `Terms and renewal of the ${client} contract`,
      `The contract with ${client} runs for ${pick([6, 12, 18])} months and renews in ${pick(MONTHS, 2)}. Either side can leave with ${pick([30, 45, 60])} days of notice. It covers media, reports and ${2 + (index % 4)} landing pages per quarter. Extra pages are charged separately. ${approver} asked for a review of the scope before the next renewal, because the team wants to include email. Start that talk two months ahead.`,
    ],
    [
      "meetings",
      "meetings",
      `When and how to meet with ${client}`,
      `The regular call with ${client} is on ${pick(DAYS, 2)} at ${1 + (index % 4)} pm and lasts ${pick([25, 30, 45])} minutes. ${lead} always joins, ${approver} comes only once a month. Send the agenda one day before with at most four topics. They record the calls, so avoid talking about other clients. If somebody cancels, send a written update instead of booking a new time in the same week.`,
    ],
    [
      "audience",
      "audience",
      `Who ${client} sells to and what these people care about`,
      `${client} sells mostly to ${pick(AUDIENCES)}. They compare about ${2 + (index % 4)} options and decide within ${pick([3, 7, 14, 30])} days. The main worry is losing time with setup, more than the price. Most of them arrive on the phone, at night. A second group, ${pick(AUDIENCES, 3)}, buys less often but spends about ${20 + (index % 5) * 10} percent more per order. Speak to the first group unless the brief says otherwise.`,
    ],
    [
      "decisions",
      "past decisions",
      `What was tried with ${client} and why it stopped`,
      `In ${pick(MONTHS, 1)} we stopped ${pick(TESTS)} for ${client}, because the cost was ${2 + (index % 3)} times higher than search with no gain in ${pick(METRICS)}. ${approver} does not want to try it again this year. What worked was ${pick(TESTS, 2)}, which stays in the plan. The home page test in ${pick(MONTHS, 4)} had no clear winner, so the old version was kept. Check this list before suggesting something new.`,
    ],
    [
      "tools",
      "tools and access",
      `Tools ${client} uses and how to get access`,
      `${client} keeps its numbers in ${pick(TOOLS)} and its customer list in ${pick(TOOLS, 3)}. Access is given by ${lead} and lasts ${pick([30, 60, 90])} days, then it has to be requested again. Our account can only read. Changes to tags or events go through their developer, who works on ${pick(DAYS, 1)} and ${pick(DAYS, 3)}. The analytics property has a filter for internal visits, so the totals are lower than in the ad platforms.`,
    ],
    [
      "billing",
      "billing",
      `How to invoice ${client}`,
      `Invoices for ${client} go to ${finance} by the ${pick([5, 8, 10])}th day of the month, with a ${pick([15, 21, 30])} day term. Put the project code on the first line, or the payment gets stuck. Media costs are listed apart from the monthly fee. They pay by bank transfer on ${pick(DAYS, 4)}s. If a payment is late, send a reminder to ${finance} first and wait three days before talking to ${lead}.`,
    ],
  ];
  return topics.map(([topic, name, description, body]) => ({
    slug: `${client.toLowerCase()}-${topic}`,
    name: `${client} ${name}`,
    description,
    body,
  }));
};

export const workspace = { ...written, memories: [...written.memories, ...CLIENTS.flatMap(clientMemories)] };
