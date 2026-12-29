import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';

import { alsoUsed, skills } from './Constants/skills';

/**
 * Cards with icons in dark mode, and plain columns underneath a line in light mode. The five of them fill every row, with
 * the first two wider than the rest on large screens.
 */
export function Skills() {
  return (
    <PageWidthContainer as="section">
      <PageContentContainer className="py-[48px] md:py-[64px]">
        <h2 className="mb-[24px] text-3xl font-bold normal-case md:mb-[32px] md:text-4xl">What I work with</h2>
        <ul className="grid list-none grid-cols-1 md:grid-cols-2 md:gap-x-[36px] md:gap-y-[40px] lg:grid-cols-6 dark:gap-[14px] dark:md:gap-[26px]">
          {skills.map(({ title, icon, experience, shortExperience = experience, description }) => (
            <li
              key={title}
              className="dark:bg-dark-raised border-t md:last:col-span-2 lg:col-span-2 lg:nth-[-n+2]:col-span-3 border-(--clr-gray-200) py-[18px] md:border-t-2 md:border-(--clr-heading) md:pb-0 dark:rounded-xl dark:border-none dark:p-[20px] dark:md:p-[26px]"
            >
              <div className="mb-[8px] md:mb-[12px] dark:mb-[14px] dark:flex dark:items-center dark:gap-[14px] dark:md:mb-[12px] dark:md:block">
                <div
                  aria-hidden
                  className="dark:text-primary-300 hidden size-[42px] shrink-0 place-items-center rounded-[8px] bg-(--clr-gray-800) font-bold dark:grid dark:md:mb-[22px] [&>svg]:size-[22px]"
                >
                  {icon}
                </div>
                <div className="flex items-baseline justify-between gap-[12px] md:block dark:block">
                  <h3 className="mb-0 text-xl leading-tight font-bold normal-case md:mb-[6px] dark:mb-[4px]">
                    {title}
                  </h3>
                  <p className="text-primary-900 dark:text-primary-300 mb-0 shrink-0 text-sm">
                    <span className="md:hidden dark:hidden">{shortExperience}</span>
                    <span className="hidden md:inline dark:inline">{experience}</span>
                  </p>
                </div>
              </div>
              <p className="mb-0 text-base leading-relaxed">{description}</p>
            </li>
          ))}
        </ul>
        <div className="mt-[12px] flex flex-wrap items-center gap-x-[18px] gap-y-[10px] md:mt-[40px] dark:mt-[24px] dark:md:mt-[32px]">
          <h3 className="mb-0 text-base font-normal text-(--clr-text) normal-case">Also used</h3>
          <ul className="flex list-none flex-wrap gap-[10px]">
            {alsoUsed.map((name) => (
              <li
                key={name}
                className="rounded-lg border border-(--clr-gray-400) px-[14px] py-[5px] text-sm font-bold dark:border-(--clr-gray-600)"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      </PageContentContainer>
    </PageWidthContainer>
  );
}
