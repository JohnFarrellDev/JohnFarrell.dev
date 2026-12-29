interface Project {
  /** The client, or what the project was when it was internal. */
  name: string;
  description: string;
  technology?: string[];
}

interface Job {
  companyName: string;
  position: string;
  startDate: string;
  endDate: string;
  projects: Project[];
}

/** Newest first. The first one is always open. */
export const jobs: Job[] = [
  {
    companyName: 'BJSS/CGI',
    position: 'Senior Software Engineer',
    startDate: 'May 2023',
    endDate: 'present',
    projects: [
      {
        name: 'British Airways',
        description: 'Led the CMS integration and built the new homepage for a site-wide relaunch.',
        technology: ['TypeScript', 'React', 'Next.js'],
      },
      {
        name: 'IAG',
        description: 'Brought AI into the staff scheduling system.',
        technology: ['TypeScript', 'React', 'Next.js', 'Python', 'AWS'],
      },
      {
        name: 'Veterinary Medicines Directorate',
        description: 'Helped develop a platform to manage the licensing and import of veterinary medication.',
      },
      {
        name: 'Qualifications Scotland',
        description: 'Worked on the new website after a rebrand and redesign, including its CMS integration.',
        technology: ['TypeScript', 'React', 'Next.js', 'Azure', 'contentful'],
      },
      {
        name: 'Internal bid team',
        description: 'Built the frontend of an AI tool that helps the team write proposals faster.',
        technology: ['TypeScript', 'React', 'Next.js', 'AWS', 'C#'],
      },
    ],
  },
  {
    companyName: 'Aviva',
    position: 'Senior Software Engineer',
    startDate: 'November 2022',
    endDate: 'May 2023',
    projects: [
      {
        name: 'Car insurance platform',
        description: 'Built features in React and TypeScript for a new platform with carbon offsetting.',
        technology: ['TypeScript', 'React', 'Next.js'],
      },
      {
        name: 'Claims API',
        description: 'Built an API in Go for managing claims, running on AWS Lambda and DynamoDB.',
        technology: ['Go', 'AWS', 'DynamoDB'],
      },
    ],
  },
  {
    companyName: 'Made Tech',
    position: 'Senior Software Engineer',
    startDate: 'February 2021',
    endDate: 'July 2022',
    projects: [
      {
        name: 'Met Office',
        description: 'Built a prototype of the weather app for a bid that won the contract.',
        technology: ['JavaScript', 'TypeScript', 'React', 'next.js', 'vercel'],
      },
      {
        name: 'Homes for Ukraine',
        description: 'Built the forms for UK residents to offer spare bedrooms to Ukrainian refugees.',
        technology: ['Ruby', 'Ruby on Rails'],
      },
      {
        name: 'Hackney Council',
        description: 'Built a web app that supports social care workers in their work within the community.',
        technology: ['JavaScript', 'TypeScript', 'React', 'next.js', 'C#', '.NET', 'AWS'],
      },
    ],
  },
  {
    companyName: 'CACI IIG',
    position: 'Senior Software Engineer',
    startDate: 'April 2019',
    endDate: 'February 2021',
    projects: [
      {
        name: 'Airbus',
        description: 'Developed an app for configuring secure communication devices.',
        technology: ['JavaScript', 'TypeScript', 'React', 'Java', 'Spring', 'SNMP'],
      },
      {
        name: 'National Highways',
        description: 'Developed an online platform for contractors to work on roadworks proposals together.',
        technology: ['JavaScript', 'TypeScript', 'Angular', 'Java', 'Spring', 'SQL'],
      },
      {
        name: 'Project management app',
        description: 'Developed an app that uses the Jira API to manage tickets across multiple teams.',
        technology: ['JavaScript', 'TypeScript', 'React'],
      },
      {
        name: 'Regular expression tester',
        description: 'Designed and built the frontend of a web app that tests how regular expressions perform.',
        technology: ['JavaScript', 'TypeScript', 'React', 'Adobe XD'],
      },
      {
        name: 'Internal security quiz',
        description: 'Developed the web app that all new joiners use to take a required security quiz.',
        technology: ['JavaScript', 'TypeScript', 'Vue', 'Java', 'Spring'],
      },
    ],
  },
  {
    companyName: 'TCS',
    position: 'Software Engineer',
    startDate: 'November 2017',
    endDate: 'October 2018',
    projects: [
      {
        name: 'EDF Energy',
        description:
          'Wrote design specifications and support documentation for a large cloud industrialisation project.',
        technology: ['C#', 'AWS'],
      },
    ],
  },
];
