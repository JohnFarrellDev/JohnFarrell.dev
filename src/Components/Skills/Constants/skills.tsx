import { ReactNode } from 'react';

import { GitBranch } from '@/Components/icons/GitBranch';
import { NodeHexagon } from '@/Components/icons/NodeHexagon';
import { React } from '@/Components/icons/React';

interface Skill {
  title: string;
  icon: ReactNode;
  experience: string;
  /** For where there is only room for a few words. */
  shortExperience?: string;
  description: ReactNode;
}

export const skills: Skill[] = [
  {
    title: 'React (Next.js)',
    icon: <React />,
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description:
      "My main framework. I've used React and Next.js across multiple personal projects, including this site, and to deliver work for major clients such as British Airways.",
  },
  {
    title: 'TypeScript and JavaScript',
    icon: 'TS',
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description:
      "My default for new work. I've used it for clients including Airbus, Aviva and Qualifications Scotland.",
  },
  {
    title: 'HTML and CSS',
    icon: <span className="text-xs">HTML</span>,
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description:
      "I start with semantic HTML, using the right element before reaching for ARIA or JavaScript. I'm also very comfortable with Tailwind, which I used for this site.",
  },
  {
    title: 'Accessibility (WCAG)',
    icon: <span className="text-xs">A11y</span>,
    experience: 'Used professionally',
    description:
      "I built a WCAG-compliant component library for Qualifications Scotland, in line with the Scottish Government's design system.",
  },
  {
    title: 'Node.js',
    icon: <NodeHexagon />,
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description:
      'I built APIs for the Crown Prosecution Service, including one in GraphQL, and for the Veterinary Medicines Directorate with Nest.js and PostgreSQL.',
  },
  {
    title: 'C# and .NET',
    icon: 'C#',
    experience: 'Used professionally',
    description: "Backend APIs for Hackney Council's social care service, where I led a team of five.",
  },
  {
    title: 'Java and Spring',
    icon: <span className="text-xs">Java</span>,
    experience: 'Used professionally',
    description:
      'Full-stack work for Airbus, on configuring secure communication devices, and for National Highways, on managing roadworks proposals.',
  },
  {
    title: 'AWS',
    icon: <span className="text-xs">AWS</span>,
    experience: 'Used professionally',
    description:
      "Lambda and DynamoDB for Aviva's car insurance platform, and the infrastructure for Hackney Council's social care service. I'm also an AWS Certified Developer – Associate.",
  },
  {
    title: 'Git',
    icon: <GitBranch />,
    experience: 'Every professional project',
    shortExperience: 'Every project',
    description: (
      <>
        I use it for everything I build, at work and at home. Have a look at{' '}
        <a href="https://github.com/JohnFarrellDev/" className="hover:text-link font-bold text-(--clr-heading)">
          my GitHub
        </a>
        .
      </>
    ),
  },
];

export const alsoUsed = ['Angular', 'AngularJS', 'Vue', 'Go', 'Ruby'];
