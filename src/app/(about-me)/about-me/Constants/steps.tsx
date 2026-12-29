import { ReactNode } from 'react';

export type Phase = 'changingCourse' | 'engineer';

export interface Fact {
  title: string;
  description: string;
  /** Shown larger, for numbers that are worth noticing. */
  isFigure?: boolean;
}

interface Step {
  title: string;
  phase: Phase;
  year: number;
  /** Whether to show the year. The other steps in the same year only have it for screen readers. */
  startsYear: boolean;
  summary: string;
  details: ReactNode;
  facts: Fact[];
}

/** Oldest first. The last one is where I am now. */
export const steps: Step[] = [
  {
    title: 'BSc in Biomedical Science',
    phase: 'changingCourse',
    year: 2016,
    startsYear: true,
    summary: 'Finished my degree, decided the medical industry was not for me and changed focus.',
    details: (
      <>
        <p>
          Biology (particularly human biology) and chemistry were major interests of mine during my A-levels, which
          naturally led me to study Biomedical Science. As the degree progressed, I realised my interests were shifting
          away from the biomedical field.
        </p>
        <p>
          While I sometimes wish I had chosen computer science from the start, I don't regret my time at Keele
          University and the path it helped set me on.
        </p>
      </>
    ),
    facts: [{ title: 'Keele University', description: 'Biomedical Science' }],
  },
  {
    title: 'Taught myself to code',
    phase: 'changingCourse',
    year: 2016,
    startsYear: false,
    summary: 'Started learning on my own and set out to become a software engineer.',
    details: (
      <>
        <p>
          Began self-directed learning in programming, starting with Python, and built small projects to practice core
          programming fundamentals.
        </p>
        <p>This was the turning point that led me to pursue formal study and a career in web development.</p>
      </>
    ),
    facts: [{ title: 'Python', description: 'First programming language' }],
  },
  {
    title: 'MSc in Computer Science',
    phase: 'changingCourse',
    year: 2016,
    startsYear: false,
    summary: 'Enrolled in a one-year conversion course to make the move properly.',
    details: (
      <>
        <p>
          Completed a one-year MSc Computer Science conversion at the University of Kent covering Java, algorithms,
          systems design, web development, and machine learning.
        </p>
        <p>
          Group projects provided practical experience with version control, architectural trade-offs, and delivering
          software under time constraints.
        </p>
      </>
    ),
    facts: [{ title: 'University of Kent', description: 'Java, algorithms, web development, machine learning' }],
  },
  {
    title: 'TCS',
    phase: 'engineer',
    year: 2017,
    startsYear: true,
    summary: 'Graduated and started my first professional role as a software engineer.',
    details: (
      <>
        <p>Joined TCS as a software engineer and worked on a large scale cloud industrialisation programme.</p>
        <p>
          The role provided early exposure to enterprise delivery, large organisations, and cloud environments, while
          also highlighting the importance of role fit and seeking hands on development opportunities early in a career.
        </p>
      </>
    ),
    facts: [{ title: 'First engineering role', description: 'Large-scale cloud programme' }],
  },
  {
    title: 'CACI',
    phase: 'engineer',
    year: 2019,
    startsYear: true,
    summary: 'Built full-stack web applications on security-conscious projects at a smaller consultancy.',
    details: (
      <>
        <p>
          Joined CACI IIG and progressed from junior to senior engineer, working primarily as a full stack developer on
          multiple enterprise projects for our clients.
        </p>
        <p>
          Delivered applications including secure device configuration tools, government proposal platforms, internal
          tooling, and integrations with systems such as Jira. Work spanned frontend and backend development on security
          conscious systems.
        </p>
      </>
    ),
    facts: [{ title: 'Junior to senior', description: 'TypeScript, React, Java, Spring, Angular, Postgres' }],
  },
  {
    title: 'Made Tech',
    phase: 'engineer',
    year: 2021,
    startsYear: true,
    summary: 'Built public sector services, led a team and mentored junior engineers.',
    details: (
      <>
        <p>
          I joined Made Tech as a senior engineer, where I worked on a range of public sector projects, mostly focused
          on building modern, user centred digital services.
        </p>
        <p>
          The largest project I worked on was for Hackney's social care services team, where I led a five person
          engineering team. I worked closely with the product owner to understand requirements and communicate progress,
          while also building end to end features across infrastructure, frontend, and backend APIs.
        </p>
        <p>
          I also worked on the Homes for Ukraine service, where I was part of a team building a simple website with
          forms that allowed individuals and organisations to register their interest in housing Ukrainian refugees. The
          service saw over 120,000 successful submissions within the first two weeks of going live.
        </p>
        <p>
          One of my biggest personal wins was a prototype for the Met Office app. I led a lot of the technical decision
          making around the tech stack, CI/CD, and infrastructure, and helped build a PWA prototype of the app. The work
          ultimately contributed to Made Tech winning a £7 million contract over two years with the Met Office.
        </p>
        <p>
          A big part of my role at Made Tech was supporting other engineers. I regularly paired with junior engineers to
          help them develop their skills.
        </p>
      </>
    ),
    facts: [
      { title: '5 engineers', description: "Team I led for Hackney's social care service", isFigure: true },
      { title: '120,000+', description: 'Homes for Ukraine submissions in the first two weeks', isFigure: true },
      { title: '£7 million', description: 'Met Office contract my prototype helped win', isFigure: true },
    ],
  },
  {
    title: 'Aviva',
    phase: 'engineer',
    year: 2022,
    startsYear: true,
    summary: 'Helped develop a new car insurance platform.',
    details: (
      <>
        <p>Worked at Aviva as a senior software engineer supporting a large scale car insurance platform.</p>
        <p>
          Contributed to resolving production issues affecting customers and worked across frontend and backend services
          in a cloud first microservice environment.
        </p>
      </>
    ),
    facts: [{ title: 'Cloud-first microservices', description: 'AWS Lambda and DynamoDB' }],
  },
  {
    title: 'BJSS, now CGI',
    phase: 'engineer',
    year: 2023,
    startsYear: true,
    summary:
      'Full-stack work across many clients, with added responsibility for technical architecture and leadership.',
    details: (
      <>
        <p>
          Joined BJSS as a senior software engineer (later acquired by CGI), working across a wide variety of client
          projects in different domains.
        </p>
        <p>Led development on a major British Airways homepage rebuild and CMS integration.</p>
        <p>Helped to deliver AI enabled tooling for IAG to improve staff scheduling.</p>
        <p>Developed the frontend of an internal AI assisted tool to improve efficiency when bidding for new work.</p>
        <p>
          Worked with a large public exam body to modernise their website by integrating with a new CMS as well as
          building a custom UI library. Responsibilities also included setting up CI/CD and cloud infrastructure, and
          working closely with their junior engineers to up-skill them.
        </p>
      </>
    ),
    facts: [
      { title: 'British Airways', description: 'Led the homepage rebuild and CMS integration' },
      { title: 'IAG', description: 'AI-enabled staff scheduling' },
      { title: 'Qualifications Scotland', description: 'New website, UI library and CI/CD' },
    ],
  },
];
