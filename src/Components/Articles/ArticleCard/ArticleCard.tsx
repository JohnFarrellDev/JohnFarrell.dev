import Image from 'next/image';
import Link from 'next/link';

import { cn } from '@/Utilities/cn';

interface ArticleCardProps {
  title: string;
  description?: string;
  URL: string;
  createdAt: Date;
  lastUpdatedAt?: Date;
  tags: string[];
  imageURL: string;
  imageAlt: string;
  className?: string;
}
export function ArticleCard({ title, description, URL, tags, imageURL, imageAlt, className }: ArticleCardProps) {
  return (
    <li
      className={cn(
        'dark:bg-dark-raised w-full max-w-[800px] overflow-hidden rounded-xl shadow-[0_0_10px_rgba(0,0,0,0.5)] transition-all duration-300 hover:scale-105 has-[:focus-visible]:scale-105 has-[:focus-visible]:shadow-[0_0_20px_rgba(59,130,246,0.6)] md:max-h-[200px]',
        className
      )}
    >
      <Link
        href={URL}
        className="relative flex h-full flex-col text-gray-900 no-underline hover:text-gray-900 dark:text-white dark:hover:text-white focus-visible:outline-none md:flex-row"
      >
        <Image
          src={imageURL}
          alt={imageAlt}
          className="h-[150px] w-full object-cover md:h-full md:w-[150px]"
          width={500}
          height={500}
        />
        <div className="flex grow flex-col overflow-y-auto">
          <h2 className="p-2 text-center text-xl font-semibold md:absolute md:top-0 md:right-0 md:left-0 md:z-10">
            {title}
          </h2>
          <div className="flex grow flex-col gap-2 p-2 md:pt-12">
            {description && <p className="text-lg whitespace-pre-wrap">{description}</p>}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span key={tag} className="rounded-lg bg-gray-200 dark:bg-white/10 px-2 py-1 text-sm font-bold">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}
