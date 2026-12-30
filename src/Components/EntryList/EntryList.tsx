import Link from 'next/link';

interface Entry {
  title: string;
  description?: string;
  URL: string;
  /** A few words on the other side of the title, or underneath on phones. */
  note?: string;
}

interface EntryListProps {
  /** For when a page has more than one list. */
  heading?: string;
  entries: Entry[];
}

export function EntryList({ heading, entries }: EntryListProps) {
  const EntryHeading = heading ? 'h3' : 'h2';

  return (
    <div className="mb-[56px] max-w-[640px] last:mb-0 md:mb-[64px]">
      {heading && (
        <h2 className="text-primary-900 dark:text-primary-300 mb-[20px] text-base leading-normal font-bold">
          {heading}
        </h2>
      )}
      <ul className="grid list-none gap-[28px]">
        {entries.map(({ title, description, URL, note }) => (
          <li key={URL}>
            <Link
              href={URL}
              className="group grid gap-x-[24px] gap-y-[4px] text-(--clr-heading) no-underline hover:text-(--clr-heading) md:grid-cols-[minmax(0,1fr)_auto] md:items-baseline"
            >
              <EntryHeading className="group-hover:text-primary-900 dark:group-hover:text-primary-300 mb-0 text-xl leading-tight font-bold normal-case underline-offset-4 group-hover:underline">
                {title}
              </EntryHeading>
              {description && (
                <p className="mb-0 text-base leading-normal md:col-start-1 md:row-start-2">{description}</p>
              )}
              {note && (
                <p className="text-primary-900 dark:text-primary-300 mb-0 text-sm md:col-start-2 md:row-start-1 md:text-(--clr-text) dark:md:text-(--clr-text)">
                  {note}
                </p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
