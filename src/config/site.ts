export const SITE = {
  name: 'Raven Garcia',
  role: "Founder's Associate",
  tagline: "Founder's Associate & Founder-Side Generalist",
  url: 'https://ravengarcia.me',
  defaultTitle: "Raven Garcia — Founder's Associate & Founder-Side Generalist",
  defaultDescription:
    "Proof-led portfolio of Raven Garcia, a Founder's Associate who turns ambiguous, cross-functional founder work into framed problems, coordinated execution, and documented handoffs.",
  ogImage: '/og-default.svg',
  links: {
    bossKanin:
      'https://torpid-lycra-e7c.notion.site/Boss-Kanin-Case-Study-b99631ca413a8231a9ec019b41316f35',
    substackArticle: 'https://ravengarciarg.substack.com/p/what-is-a-founders-associate',
    calLink: 'https://cal.com/ravengarcia/lets-talk-ideas',
    contactForm:
      'https://docs.google.com/forms/d/e/1FAIpQLSdNR-0tCZ4BeG4y4NblY-aB-LvPhkRMXpzmCNh_za3EN29kTA/viewform?usp=publish-editor',
    contactFormEmbed:
      'https://docs.google.com/forms/d/e/1FAIpQLSdNR-0tCZ4BeG4y4NblY-aB-LvPhkRMXpzmCNh_za3EN29kTA/viewform?embedded=true',
  },
  availability: 'Currently open to Founder’s Associate roles and bounded founder-side engagements.',
} as const;

export const NAV_ITEMS = [
  { label: 'Work', href: '/#featured-work' },
  { label: 'How I Work', href: '/how-i-work' },
  { label: 'How I Made This', href: '/how-i-made-this-website' },
  { label: 'Contact', href: '/contact' },
] as const;
