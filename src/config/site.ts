export const SITE = {
  name: 'Raven Garcia',
  role: "Founder's Associate",
  tagline: 'Work on ideas worth pursuing.',
  url: 'https://ravengarcia.me',
  defaultTitle: 'Raven Garcia — Founder’s Associate | Work on ideas worth pursuing.',
  defaultDescription:
    "Work on ideas worth pursuing. Hi there! My name is Raven. I’m a Founder’s Associate for early-stage founders who are building and scaling new ventures. I work best with zero-to-one teams that need a hands-on, high-agency generalist to own cross-functional projects and support execution across operations.",
  ogImage: '/og-default.jpg',
  ogImageAlt: 'Raven Garcia — Founder’s Associate. Work on ideas worth pursuing.',
  links: {
    bossKanin:
      'https://torpid-lycra-e7c.notion.site/Boss-Kanin-Case-Study-b99631ca413a8231a9ec019b41316f35',
    alphawave: 'https://www.linkedin.com/company/alpha-wave-inc/about/',
    substack: 'https://ravengarciarg.substack.com',
    substackArticle: 'https://ravengarciarg.substack.com/p/what-is-a-founders-associate',
    calLink: 'https://cal.com/ravengarcia/lets-talk-ideas',
    calEmbed: 'https://cal.com/ravengarcia/lets-talk-ideas?embed=true&theme=light',
    contactForm:
      'https://docs.google.com/forms/d/e/1FAIpQLSdNR-0tCZ4BeG4y4NblY-aB-LvPhkRMXpzmCNh_za3EN29kTA/viewform?usp=publish-editor',
    contactFormEmbed:
      'https://docs.google.com/forms/d/e/1FAIpQLSdNR-0tCZ4BeG4y4NblY-aB-LvPhkRMXpzmCNh_za3EN29kTA/viewform?embedded=true',
    linkedin: 'https://www.linkedin.com/in/raven-garcia/',
    whatsapp: 'https://wa.me/+639954006519',
    email: 'mailto:raven@ravengarcia.me',
  },
  availability:
    'Currently open to fractional and full-time partnerships · Available for Founder’s Office roles',
  availabilityItems: [
    'Currently open to fractional and full-time partnerships',
    'Available for Founder’s Office roles',
  ],
} as const;

export interface NavChildItem {
  label: string;
  href: string;
  description?: string;
}

export interface NavItem {
  label: string;
  href: string;
  description?: string;
  children?: readonly NavChildItem[];
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'How I Work',
    href: '/how-i-work',
    description: 'operating rhythm, strengths, and boundaries',
  },
  {
    label: 'Exp + Side Projects',
    href: '/exp-and-side-projects',
    children: [
      {
        label: 'Boss Kanin Case Study',
        href: '/boss-kanin',
        description: 'simulated cpg startup investigation',
      },
      {
        label: 'Becoming AI-Native',
        href: '/becoming-ai-native',
        description: 'discovering new ways of working',
      },
      {
        label: 'What is a Founder’s Associate?',
        href: '/what-is-a-founders-associate',
        description: 'role breakdown and hiring guide',
      },
      {
        label: 'Essays & Playbooks',
        href: '/playbooks',
        description: 'operator notes and substack archive',
      },
      {
        label: 'Credentials Kit',
        href: '/credentials-kit',
        description: 'skills, certs, and references',
      },
    ],
  },
  {
    label: 'How I Made This',
    href: '/how-i-made-this-website',
    description: 'specs, ai workflow, and build log for this site',
  },
  {
    label: 'About',
    href: '/about',
    description: 'background, mindset, and life outside work',
  },
  {
    label: 'Contact',
    href: '/contact',
    description: 'book a call, use the form, or message directly',
  },
];
