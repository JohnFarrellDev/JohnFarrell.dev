import { themeScript } from '@/Utilities/theme';
import '@/globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script below sets an attribute on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {children}
    </html>
  );
}
