'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useEffect, useState } from 'react';

import { Links } from '@/Components/Layout/Links/Links';
import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { cn } from '@/Utilities/cn';

import { ThemeButton } from './ThemeButton';

export function Navbar({ className }: { className?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  function toggleMenu() {
    setIsOpen(!isOpen);
  }

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.querySelectorAll('main, footer').forEach((el) => {
        el.setAttribute('inert', '');
      });
    } else {
      document.body.style.overflow = '';
      document.querySelectorAll('main, footer').forEach((el) => {
        el.removeAttribute('inert');
      });
    }
    return () => {
      document.body.style.overflow = '';
      document.querySelectorAll('main, footer').forEach((el) => {
        el.removeAttribute('inert');
      });
    };
  }, [isOpen]);

  return (
    <PageWidthContainer
      className={cn('h-14 items-center bg-transparent md:h-20', className, {
        'bg-white dark:bg-dark': isOpen,
      })}
      as="nav"
      aria-label="Main navigation"
    >
      <PageContentContainer>
        <div className="flex items-center justify-end">
          <Link
            href="/"
            className="hover:text-primary-600 dark:text-white dark:hover:text-primary-400 mr-auto text-base font-bold tracking-wide text-gray-900 no-underline transition duration-300 max-md:order-first"
          >
            John Farrell
          </Link>
          <button
            onClick={toggleMenu}
            className="flex flex-col items-center cursor-pointer justify-center md:hidden p-[8px] mr-[-8px]"
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
          >
            <Hamburger isOpen={isOpen} />
          </button>
          <Links isOpen={isOpen} />
          <ThemeButton
            className="max-md:order-first max-md:mr-2 md:mr-[-10px] md:ml-6"
            onToggle={() => setIsOpen(false)}
          />
        </div>
      </PageContentContainer>
    </PageWidthContainer>
  );
}

function Hamburger({ isOpen }: { isOpen: boolean }) {
  return (
    <>
      <span
        className={cn(
          'mb-1 block h-0.5 w-6 bg-gray-600 dark:bg-white transition-transform',
          isOpen ? 'translate-y-1.5 rotate-45' : ''
        )}
      />
      <span className={cn('mb-1 block h-0.5 w-6 bg-gray-600 dark:bg-white', isOpen ? 'opacity-0' : '')} />
      <span
        className={cn(
          'block h-0.5 w-6 bg-gray-600 dark:bg-white transition-transform',
          isOpen ? '-translate-y-1.5 -rotate-45' : ''
        )}
      />
    </>
  );
}
