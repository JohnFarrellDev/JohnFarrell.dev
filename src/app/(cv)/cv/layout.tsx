import { Footer } from '@/Components/Layout/Footer/Footer';
import { Navbar } from '@/Components/Layout/Navbar/Navbar';
import '@/globals.css';

export default function CvLayout({ children }: { children: React.ReactNode }) {
  return (
    <body className="flex min-h-svh flex-col bg-gray-50 dark:bg-dark print:bg-white">
      <div className="print:hidden">
        <Navbar />
      </div>
      <main className="grow pb-[48px] md:pb-[64px] print:pb-8">{children}</main>
      <div className="print:hidden">
        <Footer />
      </div>
    </body>
  );
}
