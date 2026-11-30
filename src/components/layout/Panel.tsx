// A white panel on the grey ground: 1px border, 6px corners, no shadow (ldas-design-system guideline).
// Things inside one panel read as one group; lists go in one panel with divide-y, one item per row.
type Props = {
  as?: 'section' | 'div' | 'ul' | 'ol' | 'nav';
  className?: string;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, 'className' | 'children'>;

export const PANEL = 'rounded-md border border-[var(--aw-panel-border)] bg-[var(--aw-panel)]';

export default function Panel({ as: Tag = 'div', className = '', children, ...rest }: Props) {
  return (
    <Tag className={`${PANEL} ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}
