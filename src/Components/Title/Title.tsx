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
        'mb-[16px] font-bold normal-case',
        { 'mb-[24px] text-3xl md:mb-[32px] md:text-4xl': Heading === 'h2' },
        className
      )}
    >
      {title}
    </Heading>
  );
}
