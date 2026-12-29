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
    title: 'React',
    icon: <React />,
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description: 'My main framework, usually with Next.js. This site runs on it.',
  },
  {
    title: 'TypeScript',
    icon: 'TS',
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description: 'My default for new work. Bugs get caught by the compiler before users see them.',
  },
  {
    title: 'C# and .NET',
    icon: 'C#',
    experience: 'Used professionally',
    description: 'APIs built on clean architecture, easy for a team to test and maintain.',
  },
  {
    title: 'JavaScript',
    icon: 'JS',
    experience: '7 years, professionally',
    shortExperience: '7 years',
    description: 'The language of the web, and the web is the best way I know to reach millions of users.',
  },
  {
    title: 'Node.js',
    icon: <NodeHexagon />,
    experience: 'Used professionally',
    description: 'One language across the whole stack, so projects start fast and everyone can follow the code.',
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
