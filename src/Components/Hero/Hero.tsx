import { Diorama } from '@/Components/Diorama/Diorama';
import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { SocialLinks } from '@/Components/SocialLinks/SocialLinks';

export function Hero() {
  return (
    <PageWidthContainer
      as="header"
      className="hero-themed bg-primary-100 night:bg-night relative h-[calc(100svh-var(--spacing)*14)] min-h-[620px] md:h-[calc(100svh-var(--spacing)*20)]"
    >
      <Diorama />
      {/* The room fills the hero, so everything on top of it lets the pointer through except for the links. */}
      <PageContentContainer
        as="article"
        className="pointer-events-none relative flex flex-col items-center pt-4 text-center min-[900px]:items-start min-[900px]:justify-center min-[900px]:pt-0 min-[900px]:pb-[8vh] min-[900px]:text-left"
      >
        <h1 className="night:text-white text-5xl font-bold min-[900px]:max-w-[6em] min-[900px]:text-6xl">
          Hello, I'm John
        </h1>
        <h2 className="night:text-gray-300 max-w-[20em] min-[900px]:max-w-[14em] text-base text-gray-600 min-[900px]:text-lg min-[900px]:leading-snug">
          I'm a software developer with a focus on the web
        </h2>
        <div className="mt-2 flex items-center gap-5 min-[900px]:mt-4">
          <a
            href="https://cal.com/johnfarrelldev"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-primary-800 text-primary-100 hover:bg-primary-300 hover:text-primary-1000 pointer-events-auto block rounded-md px-3.5 py-3.5 font-bold tracking-[0.2rem] uppercase no-underline shadow-lg transition-all duration-500"
          >
            Book a Chat
          </a>
          <SocialLinks className="pointer-events-auto mt-0 gap-4" styleLinks="night:text-white" />
        </div>
      </PageContentContainer>
    </PageWidthContainer>
  );
}
