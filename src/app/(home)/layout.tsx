import { Footer } from '@/Components/Layout/Footer/Footer';
import { Navbar } from '@/Components/Layout/Navbar/Navbar';
import '@/globals.css';

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <body className="flex min-h-svh flex-col bg-gray-50 dark:bg-dark">
      <Navbar className="hero-colours bg-primary-100 dark:bg-dark" />
      <main className="grow">{children}</main>
      <Footer />
    </body>
  );
}
