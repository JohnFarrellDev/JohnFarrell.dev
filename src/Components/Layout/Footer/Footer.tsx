import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { SocialLinks } from '@/Components/SocialLinks/SocialLinks';

export function Footer() {
  return (
    <PageWidthContainer as="footer">
      <PageContentContainer className="pt-[16px] md:pt-[32px]">
        <div className="flex flex-col gap-[12px] border-t border-(--clr-gray-300) pt-[24px] pb-[32px] md:flex-row md:items-center md:justify-between dark:border-(--clr-gray-600)">
          <p className="mb-0 text-sm first-letter:uppercase">
            copyright&copy;2020-{new Date().getFullYear()} John Farrell all rights reserved
          </p>
          <SocialLinks className="mt-0 justify-start gap-[24px]" showNames />
        </div>
      </PageContentContainer>
    </PageWidthContainer>
  );
}
