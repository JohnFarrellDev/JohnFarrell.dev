import { Button } from '@/Components/Button/Button';
import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { GitHub } from '@/Components/icons/GitHub';
import { LinkedIn } from '@/Components/icons/LinkedIn';

const socialLinks = [
  { name: 'GitHub', Icon: GitHub, url: 'https://www.github.com/JohnFarrellDev/' },
  { name: 'LinkedIn', Icon: LinkedIn, url: 'https://linkedin.com/in/johnfarrelldev' },
];

/** A footer that asks visitors to get in touch. */
export function ContactFooter() {
  return (
    <PageWidthContainer as="footer">
      <PageContentContainer>
        <div className="border-t border-(--clr-gray-300) pt-[40px] md:flex md:items-center md:justify-between md:gap-[24px] md:pt-[56px] dark:border-(--clr-gray-600)">
          <div>
            <h2 className="mb-[8px] text-2xl leading-tight font-bold normal-case md:text-3xl">
              Got something to build?
            </h2>
            <p className="mb-[20px] text-base md:mb-0">Pick a time and tell me about it.</p>
          </div>
          <Button
            asChild
            className="bg-primary-900 dark:bg-primary-400 dark:hover:bg-primary-300 dark:hover:text-(--clr-dark) block px-[22px] py-[12px] text-center text-base tracking-normal text-white no-underline shadow-none md:shrink-0 dark:text-(--clr-dark)"
          >
            <a href="https://cal.com/johnfarrelldev" target="_blank" rel="noopener noreferrer">
              Book a chat
            </a>
          </Button>
        </div>
        <ul className="mt-[24px] flex list-none justify-center gap-[32px] md:hidden">
          {socialLinks.map(({ name, Icon, url }) => (
            <li key={name}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-link flex items-center gap-[8px] py-[4px] text-base text-(--clr-heading) no-underline"
              >
                <Icon aria-hidden width={18} height={18} />
                {name}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-[40px] mb-[32px] text-center text-sm md:mt-[64px] md:mb-[48px] md:text-left">
          &copy; 2020–{new Date().getFullYear()} John Farrell
        </p>
      </PageContentContainer>
    </PageWidthContainer>
  );
}
