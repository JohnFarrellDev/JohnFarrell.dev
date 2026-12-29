import { ChevronDown } from '@/Components/icons/ChevronDown';
import { cn } from '@/Utilities/cn';

import { Fact, Phase, steps } from './Constants/steps';

const PHASES: Record<Phase, { label: string; line: string; year: string }> = {
  changingCourse: {
    label: 'Changing course',
    line: '[--line:var(--clr-amber-800)] dark:[--line:var(--clr-amber-400)]',
    year: 'text-(--clr-amber-800) dark:text-(--clr-amber-400)',
  },
  engineer: {
    label: 'Working as an engineer',
    line: '[--line:var(--clr-primary-900)] dark:[--line:var(--clr-primary-400)]',
    year: 'text-primary-900 dark:text-primary-300',
  },
};

export function Timeline() {
  return (
    <>
      <ul className="mb-[40px] flex list-none flex-col gap-x-[24px] gap-y-[4px] text-sm text-(--clr-text) sm:flex-row lg:mb-[64px]">
        {Object.values(PHASES).map(({ label, line }) => (
          <li key={label} className={cn('flex items-center gap-[8px]', line)}>
            <span aria-hidden className="h-[2px] w-[26px] bg-(--line)" />
            {label}
          </li>
        ))}
      </ul>
      <ol className="list-none">
        {steps.map(({ title, phase, year, startsYear, summary, details, facts }, index) => {
          const isFirst = index === 0;
          const isCurrent = index === steps.length - 1;

          return (
            <li
              key={title}
              className={cn(
                'relative pb-[40px] pl-[36px] lg:grid lg:grid-cols-[146px_minmax(0,1fr)_216px] lg:gap-x-[64px] lg:pb-[56px] lg:pl-0',
                PHASES[phase].line,
                {
                  // From the middle of this dot to the middle of the next one.
                  'before:absolute before:top-[16px] before:bottom-[-16px] before:left-[6px] before:w-[2px] before:bg-(--line) lg:before:top-[24px] lg:before:bottom-[-24px] lg:before:left-[177px]':
                    !isCurrent,
                  'pb-0 lg:pb-0': isCurrent,
                }
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'absolute top-[9px] left-0 size-[14px] rounded-full border-2 border-(--line) lg:top-[17px] lg:left-[171px]',
                  isCurrent
                    ? 'bg-(--line) outline-4 outline-[color-mix(in_srgb,var(--line)_35%,transparent)]'
                    : 'bg-gray-50 dark:bg-dark'
                )}
              />
              <p
                className={cn(
                  'mb-[4px] text-3xl leading-[32px] font-bold lg:mb-0 lg:text-right lg:text-5xl lg:leading-[48px]',
                  PHASES[phase].year,
                  { 'sr-only': !startsYear }
                )}
              >
                {year}
                {isCurrent && <span className="ml-[8px] text-sm lg:ml-0 lg:block lg:leading-normal">to present</span>}
              </p>
              <details className="group lg:col-start-2 lg:pt-[9px]" open={isFirst}>
                <summary
                  className={cn('cursor-pointer list-none [&::-webkit-details-marker]:hidden', {
                    'pt-[3px] lg:pt-0': !startsYear,
                  })}
                >
                  <span className="flex items-start justify-between gap-[16px]">
                    <h2 className="mb-[6px] text-xl leading-[26px] font-bold normal-case lg:text-2xl lg:leading-[30px]">
                      {title}
                    </h2>
                    <ChevronDown className="mt-[4px] size-[18px] shrink-0 transition-transform group-open:rotate-180 lg:mt-[6px]" />
                  </span>
                  <span className="block pr-[34px] text-base text-(--clr-text) lg:pr-0">{summary}</span>
                </summary>
                <div className="dark:bg-dark-raised mt-[16px] grid gap-[12px] rounded-lg bg-(--clr-gray-100) p-[20px] text-base lg:px-[24px] [&>p]:mb-0 [&>p]:text-(--clr-heading)">
                  {details}
                </div>
              </details>
              <Facts facts={facts} />
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="mt-[16px] grid content-start gap-[12px] text-sm lg:col-start-3 lg:mt-0 lg:pt-[13px]">
      {facts.map(({ title, description, isFigure }) => (
        <div key={title}>
          <dt
            className={cn('font-bold', {
              'text-primary-900 dark:text-primary-300 text-2xl leading-tight': isFigure,
            })}
          >
            {title}
          </dt>
          <dd className="text-(--clr-text)">{description}</dd>
        </div>
      ))}
    </dl>
  );
}
