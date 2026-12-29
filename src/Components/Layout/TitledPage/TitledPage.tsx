import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { Title } from '@/Components/Title/Title';

interface TitledPageProps {
  title: string;
  titleClassName?: string;
  as?: 'section' | 'article';
  children: React.ReactNode;
}

/** For pages that start with a title. Gives all of them the same space above and below. */
export function TitledPage({ title, titleClassName, as = 'section', children }: TitledPageProps) {
  return (
    <PageWidthContainer>
      <PageContentContainer as={as} className="pt-[24px] pb-[64px] lg:pt-[48px] lg:pb-[96px]">
        <Title title={title} className={titleClassName} />
        {children}
      </PageContentContainer>
    </PageWidthContainer>
  );
}
