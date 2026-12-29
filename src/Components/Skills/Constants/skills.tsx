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
      'My default for new work. Bugs get caught by the compiler before users see them, and the web is the best way I know to reach millions of users.',
  },
  {
    title: 'Node.js',
    icon: <NodeHexagon />,
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description: 'One language across the whole stack, so projects start fast and everyone can follow the code.',
  },
  {
    title: 'C# and .NET',
    icon: 'C#',
    experience: 'Used professionally',
    description: 'APIs built on clean architecture, easy for a team to test and maintain.',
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
