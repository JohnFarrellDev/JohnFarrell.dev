import { heroThemeScript } from '@/Utilities/heroTheme';
import '@/globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script below sets an attribute on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: heroThemeScript }} />
      </head>
      {children}
    </html>
  );
}
