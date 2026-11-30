// The title band of the "search / database portal" type (ldas-design-system guideline, section 2):
// a --ds-blue-900 band under the header, with the page title and one short line centred in white.
// It is the second of three steps of emphasis (header band -> title band -> body).
export default function PageHero({ title, sub }: { title: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="bg-[var(--aw-band)] py-7 text-center text-white">
      <div className="container mx-auto px-4">
        <h1 className="text-2xl font-bold leading-snug sm:text-[1.6rem]">{title}</h1>
        {sub && <p className="mx-auto mt-1 max-w-4xl text-sm text-[var(--aw-band-sub)] sm:text-[0.9rem]">{sub}</p>}
      </div>
    </div>
  );
}
