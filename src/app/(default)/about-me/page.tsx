import { TitledPage } from '@/Components/Layout/TitledPage/TitledPage';
import { produceMetaData } from '@/Utilities/produceMetaData';

import { Timeline } from './Timeline';

export const metadata = produceMetaData({
  title: 'About Me | John Farrell',
  description: 'Information about John Farrell',
});

export default function AboutMe() {
  return (
    <TitledPage title="About me">
      <p className="mb-[20px] max-w-[590px] text-lg leading-relaxed">
        I studied Biomedical Science, taught myself to code, and now lead development for clients like British Airways.
        Select any step to read more.
      </p>
      <Timeline />
    </TitledPage>
  );
}
