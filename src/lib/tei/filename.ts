// Save the loaded TEI under a name taken from its URL (".../ho_172.xml" -> "ho_172.xml").
// URLs without a usable last segment (DTS "document?ref=...") fall back to the ref or resource, then "tei.xml".

const clean = (s: string) =>
  s
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120);

const withXml = (name: string) => (/\.(xml|tei)$/i.test(name) ? name : `${name}.xml`);

export function sourceFileName(url: string): string {
  let u: URL;
  try {
    u = new URL(url, 'http://localhost/');
  } catch {
    return 'tei.xml';
  }
  const decode = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  const last = clean(decode(u.pathname.split('/').filter(Boolean).pop() ?? ''));
  if (/\.[a-z0-9]{1,5}$/i.test(last) && !/\.(json|php|aspx?|cgi)$/i.test(last)) return withXml(last);
  // DTS document endpoint and similar: name the file after the requested resource (and ref)
  const tail = (s: string) => s.split(/[/#:]/).filter(Boolean).pop() ?? s;
  const parts = [u.searchParams.get('resource') ?? u.searchParams.get('id'), u.searchParams.get('ref')]
    .filter((v): v is string => !!v)
    .map(tail);
  const named = clean(parts.join('_'));
  if (named) return withXml(named);
  return last ? withXml(last) : 'tei.xml';
}
