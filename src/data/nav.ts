// Site menu, grouped the way a manager thinks about the game.
// URLs of the first version are kept unchanged so shared links keep working.

export interface NavLink { href: string; label: string; blurb: string }
export interface NavGroup { heading: string; links: NavLink[] }

export const NAV: NavGroup[] = [
  {
    heading: 'Start here',
    links: [
      { href: '/guides/getting-started/', label: 'Getting started', blurb: 'A checklist for your first week and for every match day.' },
      { href: '/guides/strategy/', label: 'Building your club', blurb: 'Big signings or youth? When to upgrade the gym and academy?' },
      { href: '/guides/glossary/', label: 'Glossary', blurb: 'Every abbreviation in the game, from Rtg to YOD F.' },
    ],
  },
  {
    heading: 'Your players',
    links: [
      { href: '/guides/skills/', label: 'Skills & ratings', blurb: 'The eight skills, the rating scale and bowling type codes.' },
      { href: '/guides/age/', label: 'Age & development', blurb: 'How age shapes progress, and when to buy, keep or sell.' },
      { href: '/guides/experience/', label: 'Experience & captaincy', blurb: 'Why experience matters and how to choose a captain.' },
      { href: '/guides/fitness/', label: 'Fitness & rest', blurb: 'What uses fitness up, how to get it back, and match readiness.' },
      { href: '/guides/wages/', label: 'Wages', blurb: 'How wages are set and paid, and keeping the bill under control.' },
      { href: '/guides/training/', label: 'Training & gym', blurb: 'Academy focuses, rest, and the gym\'s levels and costs.' },
    ],
  },
  {
    heading: 'Your matches',
    links: [
      { href: '/guides/conditions/', label: 'Pitch & weather', blurb: 'Who gains and who suffers on each pitch and in each weather.' },
      { href: '/guides/match-orders/', label: 'Match orders', blurb: 'Batting order, bowling strategies, captain, keeper and toss.' },
    ],
  },
  {
    heading: 'Your club',
    links: [
      { href: '/guides/ground/', label: 'Ground & stadium', blurb: 'Stadium tiers, seat types, attendance and upkeep.' },
      { href: '/guides/academy/', label: 'Academy & youth', blurb: 'Academy levels, squad limit and youth recruitment.' },
      { href: '/guides/transfers/', label: 'Transfer market', blurb: 'Listing, bidding, free agents and the real cost of a signing.' },
      { href: '/guides/leagues-money/', label: 'Leagues & money', blurb: 'Formats, divisions, prize money, sponsorship and costs.' },
    ],
  },
  {
    heading: 'International',
    links: [
      { href: '/guides/national-teams/', label: 'National teams', blurb: 'Coach elections, rankings, the knockout and the World Cup.' },
    ],
  },
  {
    heading: 'Tools',
    links: [
      { href: '/tools/squad/', label: 'Squad analyser', blurb: 'A suggested XI for the day\'s conditions, plus training ideas.' },
      { href: '/tools/bowling/', label: 'Bowling planner', blurb: 'Compare bowling strategies phase by phase before you set orders.' },
      { href: '/tools/payback/', label: 'Upgrade payback', blurb: 'What a gym, academy or stadium upgrade costs over a season, and what new seats must sell.' },
      { href: '/tools/tracker/', label: 'Training tracker', blurb: 'Paste your squad each week and see who improved.' },
      { href: '/tools/finance/', label: 'Finance calculator', blurb: 'Weekly income against costs, and a season projection.' },
    ],
  },
];

export const QUICK_LINKS = [
  { href: 'https://www.cricketmanager.org/club/manual', label: 'Official manual' },
  { href: 'https://www.cricketmanager.org/help/schedule', label: 'Game schedule' },
  { href: 'https://www.cricketmanager.org/club/changelog', label: 'Changelog' },
  { href: 'https://www.cricketmanager.org/forums', label: 'Forums' },
];
