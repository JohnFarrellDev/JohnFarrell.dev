'use client';

import Link from 'next/link';

import { useState } from 'react';

import { Button } from '@/Components/Button/Button';
import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { Title } from '@/Components/Title/Title';
import { ChevronRight } from '@/Components/icons/ChevronRight';
import { cn } from '@/Utilities/cn';

import { jobs } from './Constants/jobs';

export function Experience() {
  const [value, setValue] = useState(0);
  const { position, startDate, endDate, responsibilities } = jobs[value];

  return (
    <PageWidthContainer className="bg-white dark:bg-dark-raised">
      <PageContentContainer as="section" className="py-8">
        <Title title="experience" as="h2" />
        <div className="mt-6 lg:grid lg:grid-cols-[200px_1fr] lg:gap-16">
          <div className="mb-8 flex flex-row flex-wrap justify-center gap-8 overflow-auto lg:flex-col lg:justify-start lg:gap-4">
            {jobs.map((job, index) => (
              <button
                key={job.id}
                onClick={() => setValue(index)}
                className={cn(
                  'hover:text-primary-900 dark:hover:text-primary-300 [--line:var(--clr-primary-900)] dark:[--line:var(--clr-primary-400)] cursor-pointer border-none bg-transparent px-0 py-1 text-xl leading-none tracking-(--spacing) capitalize transition-all hover:shadow-[0_2px_var(--line)] lg:hover:shadow-[-2px_0_var(--clr-primary-600)]',
                  {
                    'text-primary-900 dark:text-primary-300 shadow-[0_2px_var(--line)] lg:shadow-[-2px_0_var(--clr-primary-600)]':
                      index === value,
                  }
                )}
              >
                {job.companyName}
              </button>
            ))}
          </div>
          <article>
            <h3 className="font-normal">{position}</h3>
            <p className="tracking-(--spacing)">{`${startDate} - ${endDate}`}</p>
            <div className="grid grid-cols-1 gap-4">
              {responsibilities.map((item) => (
                <div key={item.id} className="flex items-center gap-8">
                  <ChevronRight className="text-primary-600 shrink-0" />
                  <p className="mb-0 text-gray-600 dark:text-gray-300">{item.description}</p>
                </div>
              ))}
            </div>
          </article>
        </div>
        <Button asChild className="mx-auto mt-6 block w-48 rounded-lg text-center uppercase no-underline">
          <Link href="/about-me">More Info About Me</Link>
        </Button>
      </PageContentContainer>
    </PageWidthContainer>
  );
}
