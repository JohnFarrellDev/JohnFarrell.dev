import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { produceMetaData } from '@/Utilities/produceMetaData';

import { Timeline } from './Timeline';

export const metadata = produceMetaData({
  title: 'About Me | John Farrell',
  description: 'Information about John Farrell',
});

export default function AboutMe() {
  return (
    <PageWidthContainer>
      <PageContentContainer className="pt-[24px] pb-[64px] lg:pt-[48px] lg:pb-[96px]">
        <h1 className="mb-[16px] font-bold normal-case">About me</h1>
        <p className="mb-[20px] max-w-[590px] text-lg leading-relaxed">
          I studied Biomedical Science, taught myself to code, and now lead development for clients like British
          Airways. Select any step to read more.
        </p>
        <Timeline />
      </PageContentContainer>
    </PageWidthContainer>
  );
}
