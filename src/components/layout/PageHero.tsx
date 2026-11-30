// The title band of the "search / database portal" type (ldas-design-system guideline, section 2):
// a --ds-blue-900 band under the header, with the page title and one short line centred in white.
// It is the second of three steps of emphasis (header band -> title band -> body).
// back: a link to the list the page belongs to (detail pages), shown small above the title.
export default function PageHero({
  title,
  sub,
  back,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  back?: React.ReactNode;
}) {
  return (
    <div className="bg-[var(--aw-band)] py-7 text-center text-white">
      <div className="container mx-auto px-4">
        {back && (
          <p className="mb-2 text-left text-sm text-[var(--aw-band-sub)] [&_a:hover]:text-white [&_a:hover]:underline">
            {back}
          </p>
        )}
        <h1 className="text-2xl font-bold leading-snug sm:text-[1.6rem]">{title}</h1>
        {sub && <div className="mx-auto mt-1 max-w-4xl text-sm text-[var(--aw-band-sub)] sm:text-[0.9rem]">{sub}</div>}
      </div>
    </div>
  );
}
