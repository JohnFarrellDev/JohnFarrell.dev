import Link from 'next/link';

import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { Title } from '@/Components/Title/Title';
import { ChevronDown } from '@/Components/icons/ChevronDown';

import { jobs } from './Constants/jobs';

const [currentJob, ...previousJobs] = jobs;

type Job = (typeof jobs)[number];

/** The current job is always open, in a card in dark mode and underneath a line in light mode. The others open on click. */
export function Experience() {
  return (
    <PageWidthContainer as="section">
      <PageContentContainer className="py-[48px] md:py-[64px]">
        <div className="mb-[24px] flex items-baseline justify-between gap-[16px] md:mb-[32px]">
          <Title title="Experience" as="h2" className="mb-0 md:mb-0" />
          <Link href="/about-me" className="hover:text-link shrink-0 text-base text-(--clr-heading)">
            More about me
          </Link>
        </div>
        <article className="dark:bg-dark-raised border-t-2 border-(--clr-heading) py-[24px] lg:grid lg:grid-cols-[290px_1fr] dark:mb-[20px] dark:rounded-xl dark:border-none dark:p-[20px] dark:md:p-[32px]">
          <div className="mb-[24px] lg:mb-0">
            <h3 className="mb-[8px] text-2xl leading-tight font-bold normal-case">{currentJob.companyName}</h3>
            <p className="mb-[4px] text-base text-(--clr-heading)">{currentJob.position}</p>
            <p className="text-primary-900 dark:text-primary-300 mb-0 text-sm">{formatDates(currentJob)}</p>
          </div>
          <Projects projects={currentJob.projects} />
        </article>
        {previousJobs.map((job) => (
          <details
            key={job.companyName}
            className="group relative border-t border-(--clr-gray-300) dark:border-(--clr-gray-600)"
          >
            {/* On wide screens an open job looks like the current one, with its details next to the projects. Clicks between them go through to the projects. */}
            <summary className="flex cursor-pointer list-none items-center gap-[12px] py-[18px] lg:group-open:pointer-events-none lg:group-open:absolute lg:group-open:inset-x-0 lg:group-open:top-0 lg:group-open:items-start lg:group-open:justify-between [&::-webkit-details-marker]:hidden">
              <div className="flex grow items-center justify-between gap-[12px] lg:group-open:pointer-events-auto lg:group-open:block lg:group-open:w-[290px] lg:group-open:grow-0">
                <h3 className="mb-0 shrink-0 text-xl leading-tight font-bold normal-case lg:group-open:mb-[8px]">
                  {job.companyName}
                </h3>
                <p className="text-primary-900 dark:text-primary-300 mb-0 text-right text-sm lg:group-open:text-left">
                  <span className="hidden md:inline lg:group-open:mb-[4px] lg:group-open:block lg:group-open:text-base lg:group-open:text-(--clr-heading)">
                    {job.position}
                    <span className="lg:group-open:hidden">, </span>
                  </span>
                  {formatDates(job)}
                </p>
              </div>
              <ChevronDown className="size-[18px] shrink-0 transition-transform group-open:rotate-180 lg:group-open:pointer-events-auto lg:group-open:mt-[3px]" />
            </summary>
            <div className="pb-[24px] lg:min-h-[7.75rem] lg:pt-[18px] lg:pl-[290px] lg:[&_dd]:pr-[30px]">
              <p className="mb-[16px] text-base text-(--clr-heading) md:hidden">{job.position}</p>
              <Projects projects={job.projects} />
            </div>
          </details>
        ))}
      </PageContentContainer>
    </PageWidthContainer>
  );
}

function Projects({ projects }: Pick<Job, 'projects'>) {
  return (
    <dl className="grid gap-[16px] text-base md:gap-0">
      {projects.map(({ name, description }) => (
        <div
          key={name}
          className="border-(--clr-gray-300) md:grid md:grid-cols-[240px_1fr] md:gap-x-[18px] md:border-t md:py-[16px] md:first:border-t-0 md:first:pt-0 md:last:pb-0 dark:border-(--clr-gray-600)"
        >
          <dt className="font-bold">{name}</dt>
          <dd className="text-(--clr-text)">{description}</dd>
        </div>
      ))}
    </dl>
  );
}

function formatDates({ startDate, endDate }: Job) {
  return `${startDate} to ${endDate}`;
}
