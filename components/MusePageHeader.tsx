import type { ReactNode } from 'react';
import Link from 'next/link';
import { MuseIcon } from './MuseIcon';
import { MuseMantra } from './MuseMantra';
import { pageMantra } from '@/lib/page-header';
import { MuseHeaderFrame } from './MuseHeaderFrame';

/** One title and one supporting line; identity copy has a single shared source. */
export function MusePageHeader({ title, description, children, contextWidth, back }: {
  /** For a page opened from another one: a chevron back to it, before the title. */
  back?: { href: string; label: string };
  title: string;
  description?: string;
  children?: ReactNode;
  contextWidth?: 'standard' | 'wide';
}) {
  const fixedMantra = pageMantra(title);
  const support = fixedMantra
    ? <p className="muse-mantra muse-page-mantra">{fixedMantra}</p>
    : title === 'Insights'
      ? <MuseMantra module="insights" />
      : description ? <p className="muse-mantra muse-page-mantra">{description}</p> : null;

  return <MuseHeaderFrame contextWidth={contextWidth} title={<>{back && <Link className="muse-header-back" href={back.href} aria-label={`Back to ${back.label}`} title={back.label}><MuseIcon name="chevron" size={22} /></Link>}<h1>{title}</h1></>} mantra={support}>{children}</MuseHeaderFrame>;
}
