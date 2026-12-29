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
      "My default for new work, because the compiler catches bugs before users do. I've used it for clients including Airbus, Aviva and Qualifications Scotland.",
  },
  {
    title: 'Node.js',
    icon: <NodeHexagon />,
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description:
      'My choice for the backend when the frontend is TypeScript. I built APIs with Nest.js and PostgreSQL for the Veterinary Medicines Directorate.',
  },
  {
    title: 'C# and .NET',
    icon: 'C#',
    experience: 'Used professionally',
    description:
      "Backend APIs for Hackney Council's social care service, where I led a team of five. I favour clean architecture, which keeps code easy to test and maintain.",
  },
  {
    title: 'AWS',
    icon: <span className="text-xs">AWS</span>,
    experience: 'Used professionally',
    description:
      "Lambda and DynamoDB for Aviva's car insurance platform, and the infrastructure for Hackney Council's social care service.",
  },
  {
    title: 'Git',
    icon: <GitBranch />,
    experience: 'Every professional project',
    shortExperience: 'Every project',
    description: (
      <>
        Version control for everything I build, at work and at home. Have a look at{' '}
        <a href="https://github.com/JohnFarrellDev/" className="hover:text-link font-bold text-(--clr-heading)">
          my GitHub
        </a>
        .
      </>
    ),
  },
];

export const alsoUsed = ['Angular', 'Vue'];
