import { GitHub } from '@/Components/icons/GitHub';
import { LinkedIn } from '@/Components/icons/LinkedIn';
import { cn } from '@/Utilities/cn';

const data = [
  { name: 'GitHub', Icon: GitHub, url: 'https://www.github.com/JohnFarrellDev/' },
  { name: 'LinkedIn', Icon: LinkedIn, url: 'https://linkedin.com/in/johnfarrelldev' },
];

interface SocialLinksProps {
  className?: string;
  /** Smaller icons, with the names next to them. */
  showNames?: boolean;
}

export function SocialLinks({ className, showNames = false }: SocialLinksProps) {
  const iconSize = showNames ? 18 : 32;

  return (
    <ul className={cn('mt-8 flex list-none justify-between', className)}>
      {data.map(({ name, Icon, url }) => (
        <li key={name}>
          <a
            href={url}
            aria-label={showNames ? undefined : name}
            className="hover:text-primary-600 dark:hover:text-primary-400 flex w-fit items-center gap-[8px] text-sm font-bold text-gray-900 no-underline transition duration-500 dark:text-white"
            target="_blank"
            rel="noreferrer"
          >
            <Icon aria-hidden width={iconSize} height={iconSize} />
            {showNames && name}
          </a>
        </li>
      ))}
    </ul>
  );
}
