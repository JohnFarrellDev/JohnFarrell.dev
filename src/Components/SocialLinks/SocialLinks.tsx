import { GitHub } from '@/Components/icons/GitHub';
import { LinkedIn } from '@/Components/icons/LinkedIn';
import { cn } from '@/Utilities/cn';

const data = [
  {
    id: 1,
    icon: <GitHub aria-label="link to github profile" width={32} height={32} />,
    url: 'https://www.github.com/JohnFarrellDev/',
  },
  {
    id: 2,
    icon: <LinkedIn aria-label="link to github profile" width={32} height={32} />,

    url: 'https://linkedin.com/in/johnfarrelldev',
  },
];

interface LinksProps {
  styleLinks?: string;
}

function Links({ styleLinks }: LinksProps) {
  return (
    <>
      {data.map((link) => {
        return (
          <li key={link.id}>
            <a
              href={link.url}
              className={cn(
                'hover:text-primary-600 dark:text-white dark:hover:text-primary-400 inline-block text-gray-900 transition duration-500 w-fit',
                styleLinks
              )}
              target="_blank"
              rel="noreferrer"
            >
              {link.icon}
            </a>
          </li>
        );
      })}
    </>
  );
}

interface SocialLinksProps {
  className?: string;
  styleLinks?: string;
}

export function SocialLinks({ className, styleLinks }: SocialLinksProps) {
  return (
    <ul className={cn('mt-8 flex justify-between', className)}>
      <Links styleLinks={styleLinks} />
    </ul>
  );
}
