import { Footer } from '@/Components/Layout/Footer/Footer';
import { Navbar } from '@/Components/Layout/Navbar/Navbar';
import '@/globals.css';

export default function DefaultPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <body className="flex min-h-svh flex-col bg-gray-50 dark:bg-dark">
      <Navbar />
      <main className="grow pb-[48px] md:pb-[64px]">{children}</main>
      <Footer />
    </body>
  );
}
