import { ThemeProvider } from '@/components/ThemeProvider'
import { GoogleAnalytics } from '@next/third-parties/google';
import localFont from 'next/font/local';
import { Noto_Sans_JP, Noto_Serif_JP, Source_Sans_3 } from 'next/font/google';

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
});
const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
});

// Design system (@nakamura196/react-ui) の書体トークンに供給する Noto。
const notoSansJP = Noto_Sans_JP({
  subsets: ['latin'],
  variable: '--font-noto-sans',
  display: 'swap',
});
// Latin text comes from Source Sans 3, the design Noto Sans JP's Latin letters are based on, so it looks the same.
// Noto Sans JP draws ō / ū with the macron shifted onto the next letter ("Koī Genji"); Source Sans 3 draws them correctly.
// It has no Japanese glyphs, so Japanese still falls through to Noto Sans JP.
const sourceSans = Source_Sans_3({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-latin-sans',
  display: 'swap',
});
const notoSerifJP = Noto_Serif_JP({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-noto-serif',
  display: 'swap',
});

// Public Measurement ID (G-XXXXXXXXXX). Only set in Vercel's Production
// environment so analytics is not polluted by local dev / preview deploys.
const gaId = process.env.NEXT_PUBLIC_GA_ID;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sourceSans.variable} ${notoSansJP.variable} ${notoSerifJP.variable}`} suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
    </html>
  );
}