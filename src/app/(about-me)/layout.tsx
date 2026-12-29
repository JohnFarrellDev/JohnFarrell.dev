import { ContactFooter } from '@/Components/Layout/ContactFooter/ContactFooter';
import { Navbar } from '@/Components/Layout/Navbar/Navbar';
import '@/globals.css';

export default function AboutMeLayout({ children }: { children: React.ReactNode }) {
  return (
    <body className="flex min-h-svh flex-col bg-gray-50 dark:bg-dark">
      <Navbar />
      <main className="grow">{children}</main>
      <ContactFooter />
    </body>
  );
}
