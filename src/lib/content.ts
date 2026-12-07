export const profile = {
  name: 'Triet Ngo Phu Hoang',
  short: 'Triet Ngo',
  role: 'Software engineer and technical architect',
  pitch:
    'Five years building fast, well-tested web systems — from game tooling for Legends of Runeterra to design systems, cloud pipelines and LLVM research.',
  location: 'Studying in France, open to remote and on-site roles',
  email: 'hoangtrietdev@gmail.com',
  linkedin: 'https://linkedin.com/in/triet-ngo-phu-hoang',
  github: 'https://github.com/hoangtrietdev',
  cv: '/images/TrietNgoCV.pdf',
}

export const intro = [
  'I started out writing tools for game teams, where a slow pipeline means a whole studio waits. That habit stuck: I care about the time between an idea and a safe release.',
  'Most recently I architected the design system at ONE Tech Stop Viet Nam, set the Git and release strategy, and moved testing to Playwright and Vitest. Now I am doing a Master of Technology at ESIGELEC and researching AI-assisted loop parallelization with LLVM.',
  'Off the clock I play guitar — rock, jazz and funk — which is why this page has strings.',
]

export type Pedal = { name: string; group: string }
export const rig: Pedal[] = [
  { name: 'React', group: 'Frontend' },
  { name: 'Next.js', group: 'Frontend' },
  { name: 'TypeScript', group: 'Frontend' },
  { name: 'Three.js', group: 'Frontend' },
  { name: 'Node.js', group: 'Backend' },
  { name: 'NestJS', group: 'Backend' },
  { name: 'Python', group: 'Backend' },
  { name: 'C#', group: 'Backend' },
  { name: 'MySQL', group: 'Data' },
  { name: 'MongoDB', group: 'Data' },
  { name: 'DynamoDB', group: 'Data' },
  { name: 'AWS', group: 'Cloud' },
  { name: 'Docker', group: 'Cloud' },
  { name: 'CI/CD', group: 'Cloud' },
  { name: 'Playwright', group: 'Quality' },
  { name: 'Vitest', group: 'Quality' },
  { name: 'SonarCloud', group: 'Quality' },
  { name: 'LLVM', group: 'Research' },
  { name: 'Groq / Azure AI', group: 'Research' },
]

export type Gig = {
  role: string
  company: string
  city: string
  from: string
  to: string
  notes: string[]
  stack: string[]
}

export const tour: Gig[] = [
  {
    role: 'Software Engineer — Technical Architect',
    company: 'ONE Tech Stop Viet Nam',
    city: 'Da Nang, Vietnam',
    from: 'Jul 2024',
    to: 'Jul 2025',
    notes: [
      "Architected the company's design system; set the Git strategy, release and hotfix workflows.",
      'Migrated testing to Playwright and Vitest — pipelines run 3× faster than with Cypress.',
      'Integrated SonarCloud and Dependabot: over 90% test coverage, every critical security issue closed.',
      'Outstanding Performance Review.',
    ],
    stack: ['React', 'TypeScript', 'Playwright', 'Vitest', 'SonarCloud', 'Docker'],
  },
  {
    role: 'Software Engineer',
    company: 'mesoneer',
    city: 'Ho Chi Minh City, Vietnam',
    from: 'Apr 2023',
    to: 'Jul 2024',
    notes: [
      'Cut API latency by 90% for 200k users by refactoring core logic and indexing for the query planner.',
      'Led the move to Docker; deployments got 40% more efficient.',
      'Rebuilt a Blaze-template front end in React; pages load 30% faster.',
    ],
    stack: ['React', 'Node.js', 'MongoDB', 'Docker'],
  },
  {
    role: 'Software Engineer',
    company: 'Atherlabs — Sipher',
    city: 'Ho Chi Minh City, Vietnam',
    from: 'Jan 2022',
    to: 'Feb 2023',
    notes: [
      'Built cron jobs that land blockchain data in the data lake; releases 30% quicker.',
      'Streamed DynamoDB to OpenSearch with AWS Lambda: search 20% better and over $5,000 a month saved on queries.',
    ],
    stack: ['AWS Lambda', 'DynamoDB', 'OpenSearch', 'Node.js'],
  },
  {
    role: 'Tool and Game Engineer',
    company: 'Gear Game — Riot Games extension team',
    city: 'Da Nang, Vietnam',
    from: 'Apr 2020',
    to: 'Jan 2022',
    notes: [
      'Wrote the migration that repaired data integrity for 1 million player accounts hit by network latency.',
      'Built a game-data version control system to replace Excel workflows: releases 30% faster, adopted by 10+ teams.',
      'Coordinated merges of more than 40,000 files across global teams for Legends of Runeterra.',
    ],
    stack: ['C#', 'Game tooling', 'Version control', 'Migrations'],
  },
]

export const highScores = [
  { score: '90%', what: 'API latency cut', where: 'mesoneer' },
  { score: '3×', what: 'Faster test pipelines', where: 'ONE Tech Stop' },
  { score: '1M', what: 'Player accounts repaired', where: 'Riot Games extension' },
  { score: '$5K', what: 'Saved every month on queries', where: 'Sipher' },
  { score: '90%+', what: 'Test coverage', where: 'Design system' },
  { score: '40K', what: 'Files merged across studios', where: 'Legends of Runeterra' },
]

export type Record_ = { title: string; blurb: string; url: string; kind: 'live' | 'code'; year: string; hue: number }
export const records: Record_[] = [
  {
    title: 'Study Overseas Roadmap',
    year: '2025',
    kind: 'live',
    hue: 330,
    url: 'https://studyaborad.hoangtriet.dev',
    blurb: 'Study-abroad guide in eight stages with a bilingual AI assistant. Next.js, Supabase, Groq, ReactFlow, Google sign-in.',
  },
  {
    title: 'Guitar Training App',
    year: '2025',
    kind: 'live',
    hue: 190,
    url: 'https://guitar-training-app.vercel.app/',
    blurb: 'Exercises and guided practice sessions for technique and rhythm. The B-side of this page.',
  },
  {
    title: 'Parallel Analyzer',
    year: '2025',
    kind: 'code',
    hue: 265,
    url: 'https://github.com/hoangtrietdev/llvm-analyze',
    blurb:
      'LLVM plus an LLM to find loops that can run in parallel, with a six-phase validation pipeline. Robert Bosch TMDK scholarship winner.',
  },
  {
    title: 'Organ Insight 3D',
    year: '2025',
    kind: 'live',
    hue: 0,
    url: 'https://organ-insight3-d.vercel.app/',
    blurb: 'Reads X-ray images with AI and shows organs in interactive 3D. Three.js, TypeScript, Groq.',
  },
  {
    title: 'MasterML',
    year: '2025',
    kind: 'live',
    hue: 45,
    url: 'https://masterml.vercel.app/',
    blurb: 'Learn machine learning with interactive lessons, code you can run, and a personal path.',
  },
  {
    title: 'Multi-Agent Video & Comic Editor',
    year: '2025',
    kind: 'live',
    hue: 210,
    url: 'https://multi-agent-video-editor.vercel.app/',
    blurb: 'Turns a set of images into a short video or a comic, with scenes and panels laid out by agents.',
  },
  {
    title: 'Daily Paper',
    year: '2025',
    kind: 'live',
    hue: 150,
    url: 'https://daily-paper-seven.vercel.app/',
    blurb: 'One academic paper a day, summarised, with recommendations that learn your field.',
  },
  {
    title: 'TFT Coach',
    year: '2024',
    kind: 'live',
    hue: 25,
    url: 'https://tft-coach-nine.vercel.app/',
    blurb: 'Team compositions, meta reads and advice for Teamfight Tactics players.',
  },
  {
    title: 'Truth or Dare',
    year: '2024',
    kind: 'live',
    hue: 300,
    url: 'https://truth-or-dare-five-blue.vercel.app/',
    blurb: 'A party game with custom modes and multiplayer.',
  },
]

export const school = [
  {
    degree: 'Master of Technology, Software Engineering and Digital Transformation',
    place: 'ESIGELEC, France',
    when: 'Feb 2026 — now',
    notes: [] as string[],
  },
  {
    degree: 'MSc Computer Science and Engineering',
    place: 'University of Pécs, Hungary',
    when: 'Sep 2025 — Feb 2026',
    grade: 'GPA 4.5 / 5',
    notes: [
      'Presenter and author, 21st Miklós Iványi PhD & DLA Symposium: "Trustworthy Parallelization Recommendations Through Multi-Layer Validation".',
      'UP FEIT scholarship for scientific and art projects; lead on the LLVM analyzer and a VR/AR healthcare app.',
    ],
  },
  {
    degree: 'BSc Computer Science and Engineering',
    place: 'University of Da Nang, VNUK, Vietnam',
    when: 'Sep 2016 — Apr 2021',
    grade: 'GPA 3.38 / 4',
    notes: ['Top mark (4.0) on the graduation project. Teaching assistant. AWS Cloud Ambassador running campus workshops.'],
  },
]

export const badges = [
  {
    title: 'Solutions Architect — Associate',
    by: 'AWS',
    url: 'https://www.credly.com/badges/7995f1eb-a60a-42c4-9933-0104de5d033c/public_url',
  },
  { title: 'Technology Architect', by: 'AWS', url: 'https://www.credly.com/badges/126cb0f7-c582-4f2c-b267-b9848b7ee663' },
  {
    title: 'Develop Generative AI solutions with Azure OpenAI Service',
    by: 'Microsoft',
    url: 'https://learn.microsoft.com/api/achievements/share/en-us/hoangtriet/W7FZ547N?sharingId=DEC6239F9D330146',
  },
  {
    title: 'Azure AI Fundamentals',
    by: 'Microsoft',
    url: 'https://learn.microsoft.com/api/achievements/share/en-us/hoangtriet/45B84H9K?sharingId=DEC6239F9D330146',
  },
  { title: 'Cloud Ambassador', by: 'AWS Education', url: '' },
]

export const languages = 'Vietnamese (native) and English (IELTS Academic 6.5, full professional).'

/** The six strings, top (high e) to bottom (low E). Each one is a section. */
export const setlist = [
  { id: 'intro', label: 'Intro' },
  { id: 'tour', label: 'Tour' },
  { id: 'riff-run', label: 'Riff Run' },
  { id: 'records', label: 'Records' },
  { id: 'school', label: 'School' },
  { id: 'encore', label: 'Encore' },
] as const
