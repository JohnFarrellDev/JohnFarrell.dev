import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Document } from '@/Components/icons/Document';
import { House } from '@/Components/icons/House';
import { NewsPaper } from '@/Components/icons/NewsPaper';
import { Person } from '@/Components/icons/Person';
import { Wrench } from '@/Components/icons/Wrench';
import { cn } from '@/Utilities/cn';

const data = [
  {
    id: 1,
    text: 'Home',
    icon: <House />,
    url: '/',
  },
  {
    id: 2,
    text: 'About me',
    icon: <Person />,
    url: '/about-me/',
  },
  {
    id: 3,
    text: 'Projects',
    icon: <Wrench />,
    url: '/projects/',
  },
  {
    id: 4,
    text: 'Articles',
    icon: <NewsPaper />,
    url: '/articles/',
  },
  {
    id: 5,
    text: 'CV',
    icon: <Document />,
    url: '/cv/',
  },
];

interface LinkProps {
  isOpen: boolean;
  onLinkClick?: () => void;
}

export function Links({ isOpen, onLinkClick }: LinkProps) {
  const pathname = usePathname();

  return (
    <ul
      className={cn(
        'justify-end gap-2 min-[300px]:gap-8 md:flex md:items-center',
        isOpen
          ? 'fixed inset-0 top-14 z-10 flex flex-col items-center justify-center gap-6 bg-white dark:bg-dark md:relative md:inset-auto md:top-auto md:gap-8'
          : 'hidden'
      )}
      id="mobile-menu"
      role="menu"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onLinkClick?.();
      }}
    >
      {data.map((link) => (
        <li key={link.id} role="none">
          <Link
            href={link.url}
            onClick={onLinkClick}
            role="menuitem"
            aria-current={isCurrentPage(link.url, pathname) ? 'page' : undefined}
            className={cn(
              'hover:text-primary-600 dark:text-white dark:hover:text-primary-400 flex items-center gap-2 text-xl font-bold tracking-wide text-gray-900 no-underline transition duration-300 md:text-base',
              { 'text-primary-900 dark:text-primary-400': isCurrentPage(link.url, pathname) }
            )}
          >
            <span className="md:hidden">{link.icon}</span>
            <span>{link.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Pages inside of a section, such as an article, count as that section. */
function isCurrentPage(url: string, pathname: string) {
  return url === '/' ? pathname === '/' : `${pathname}/`.startsWith(url);
}
