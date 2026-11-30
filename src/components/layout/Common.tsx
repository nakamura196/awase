import Header from '@/components/Header';
import Footer from '@/components/Footer';

// Every page uses the "search / database portal" look of the ldas-design-system guideline:
// dark blue header, grey ground (--aw-page), white panels on it.
// fullScreen: pages that fit the screen height, like the viewer. Lower header, no footer.
// The page itself does not scroll; the panes inside (text, image, apparatus) scroll on their own.
export default function CommonLayout({
  children,
  fullScreen = false,
}: {
  children: React.ReactNode;
  fullScreen?: boolean;
}) {
  if (fullScreen) {
    return (
      <div className="flex h-[100dvh] flex-col overflow-hidden">
        <Header compact />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col bg-[var(--aw-page)]">
      <Header />
      {/* overflow-hidden だとスクロールの枠になり、中の sticky が効かない。clip は切るだけで枠にならない */}
      <main className="flex-1 flex overflow-clip">
        <div className="w-full flex flex-col">
          <div className="flex-1">{children}</div>
          <div className="hidden sm:block">
            <Footer />
          </div>
        </div>
      </main>
      <div className="sm:hidden">
        <Footer />
      </div>
    </div>
  );
}
