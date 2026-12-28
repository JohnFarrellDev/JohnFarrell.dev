import { Diorama } from '@/Components/Diorama/Diorama';
import { SocialLinks } from '@/Components/SocialLinks/SocialLinks';

export function Hero() {
  return (
    <header className="hero-themed bg-primary-100 night:bg-night relative h-[calc(100svh-var(--spacing)*14)] min-h-[620px] md:h-[calc(100svh-var(--spacing)*20)]">
      <Diorama
        intro={
          <>
            <h1 className="night:text-white pointer-events-auto mx-auto w-fit cursor-text text-5xl font-bold min-[900px]:text-6xl min-[1800px]:mx-0 min-[1800px]:max-w-[6em]">
              Hello, I'm John
            </h1>
            <h2 className="night:text-gray-300 pointer-events-auto mx-auto mb-0 w-fit cursor-text text-base text-balance text-gray-700 min-[900px]:text-lg min-[1800px]:mx-0 min-[1800px]:max-w-[14em] min-[1800px]:leading-snug">
              I'm a software developer with a focus on the web
            </h2>
          </>
        }
        links={
          <div className="flex items-center justify-center gap-5 min-[1800px]:justify-start">
            <a
              href="https://cal.com/johnfarrelldev"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-primary-800 text-primary-100 hover:bg-primary-300 hover:text-primary-1000 pointer-events-auto block rounded-md px-3.5 py-3.5 font-bold tracking-[0.2rem] uppercase no-underline transition-all duration-500"
            >
              Book a Chat
            </a>
            <SocialLinks className="pointer-events-auto mt-0 gap-4" styleLinks="night:text-white" />
          </div>
        }
      />
    </header>
  );
}
