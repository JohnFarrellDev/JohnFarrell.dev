'use client';

import { useState } from 'react';

import { DEFAULT_CV } from './CvVariants';
import { CvViewer } from './CvViewer';
import { DownloadPdf } from './DownloadPdf';

export function CvBase() {
  const { personalInformation, skills, employmentHistory } = DEFAULT_CV;
  const [phone, setPhone] = useState(personalInformation.phone);

  return (
    <div>
      <div className="flex flex-col gap-2 mb-4 print:hidden">
        <div className="flex gap-2"></div>
        <p className="text-xs text-gray-500 dark:text-gray-300 m-0">
          In the print dialog: uncheck <strong>Headers and footers</strong> to remove the URL and timestamp. The CV will
          also look better in chrome.
        </p>
        <div className="mb-[8px]">
          <label htmlFor="cv-phone" className="mb-[4px] block text-sm font-bold text-(--clr-heading)">
            Phone number (optional)
          </label>
          <input
            id="cv-phone"
            type="tel"
            autoComplete="tel"
            aria-describedby="cv-phone-hint"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="block w-full max-w-[320px] rounded border border-(--clr-gray-500) bg-transparent px-[12px] py-[8px] text-base text-(--clr-heading)"
          />
          <p id="cv-phone-hint" className="mt-[4px] mb-0 text-xs text-gray-500 dark:text-gray-300">
            Added to the CV below and the PDF. It isn&apos;t saved or sent anywhere.
          </p>
        </div>
        <DownloadPdf />
      </div>

      <CvViewer
        personalInformation={{ ...personalInformation, phone: phone.trim() }}
        skills={skills}
        employmentHistory={employmentHistory}
      />
    </div>
  );
}
