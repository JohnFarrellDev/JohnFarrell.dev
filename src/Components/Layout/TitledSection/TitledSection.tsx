import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { Title } from '@/Components/Title/Title';

interface TitledSectionProps {
  title: string;
  /** Goes on the other side of the title. */
  link?: React.ReactNode;
  children: React.ReactNode;
}

/** For the sections of a page. Gives all of them the same space above and below. */
export function TitledSection({ title, link, children }: TitledSectionProps) {
  return (
    <PageWidthContainer as="section">
      <PageContentContainer className="py-[48px] md:py-[64px]">
        <div className="mb-[24px] flex items-baseline justify-between gap-[16px] md:mb-[32px]">
          <Title title={title} as="h2" className="mb-0 md:mb-0" />
          {link}
        </div>
        {children}
      </PageContentContainer>
    </PageWidthContainer>
  );
}
