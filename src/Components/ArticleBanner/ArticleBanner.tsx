import { ArticleTimeStamps } from '@/Components/ArticleTimeStamps/ArticleTimeStamps';
import { FullBleedContainer } from '@/Components/Layout/FullBleed/FullBleed';
import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { Title } from '@/Components/Title/Title';
import { Underline } from '@/Components/Underline/Underline';
import { cn } from '@/Utilities/cn';

interface ArticleBannerProps {
  title: string;
  createdAt?: Date;
  lastUpdated?: Date;
  className?: string;
}

export function ArticleBanner({ title, createdAt, lastUpdated, className }: ArticleBannerProps) {
  return (
    <FullBleedContainer
      as="header"
      className={cn(
        'relative mb-6 bg-linear-to-r from-blue-100 to-blue-200 dark:from-sky-950 dark:to-dark-raised py-8',
        className
      )}
    >
      <div
        className="absolute inset-0 opacity-30 dark:opacity-3"
        style={{
          backgroundImage: `repeating-linear-gradient(
                45deg,
                white,
                white 20px,
                transparent 20px,
                transparent 40px
              )`,
        }}
      />
      <PageWidthContainer>
        <PageContentContainer className="relative mx-auto">
          <Title
            as="h1"
            title={title}
            className="max-w-[55ch] text-center text-3xl text-balance no-underline md:text-4xl"
          />
          <Underline className="mx-auto" />
          {createdAt && (
            <div className="mt-4 text-center">
              <ArticleTimeStamps createdAt={createdAt} lastUpdated={lastUpdated} />
            </div>
          )}
        </PageContentContainer>
      </PageWidthContainer>
    </FullBleedContainer>
  );
}
