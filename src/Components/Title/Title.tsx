import { cn } from '@/Utilities/cn';

interface TitleProps {
  title: string;
  className?: string;
  /** A page has one `h1`. Use `h2` for the sections of a page. */
  as?: 'h1' | 'h2';
}

export function Title({ title, className, as: Heading = 'h1' }: TitleProps) {
  return (
    <Heading
      className={cn(
        'mb-[24px] font-bold normal-case md:mb-[32px]',
        { 'text-3xl md:text-4xl': Heading === 'h2' },
        className
      )}
    >
      {title}
    </Heading>
  );
}
