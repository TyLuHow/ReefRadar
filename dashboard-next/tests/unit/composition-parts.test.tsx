/**
 * InstrumentHeader and AttributionFooter (04-21, DS-05): the two parts every composition shares.
 * The footer's text is the canonical citations module's own, and the header's contract chip is built
 * from props the caller computed, never from a typed number.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  AttributionFooter,
  INSTRUMENT_DESTINATIONS,
  INSTRUMENT_HREFS,
  InstrumentHeader,
  type InstrumentDestination,
} from '@/features/instrument';
import { formatCitation, getCitation } from '@/lib/citations';

describe('InstrumentHeader', () => {
  it('renders the wordmark, the four destinations as real links and a computed contract chip', () => {
    render(<InstrumentHeader current="Explore" contractVersion={3} siteCount={12} />);
    expect(screen.getByText('ReefRadar')).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Listen', 'Explore', 'Analyze', 'Methods']);
    expect(INSTRUMENT_DESTINATIONS).toEqual(['Listen', 'Explore', 'Analyze', 'Methods']);
    expect(INSTRUMENT_HREFS).toEqual({
      Listen: '/experience/',
      Explore: '/explore/',
      Analyze: '/dashboard/analyze/',
      Methods: '/about/',
    });
    // next/link applies next.config.js trailingSlash through a build-time define that jsdom does not have, so
    // here the rendered href is compared without its trailing slash; the e2e spec asserts the slashed form.
    const bare = (href: string | null) => (href ?? '').replace(/\/$/, '');
    for (const link of links) {
      expect(bare(link.getAttribute('href'))).toBe(bare(INSTRUMENT_HREFS[link.textContent as InstrumentDestination]));
    }
    expect(screen.getByText('Contract v3 · 12 sites')).toBeTruthy();
  });

  it.each(['Explore', 'Listen'] as const)('marks only %s with aria-current and the accent underline when it is current', (current) => {
    render(<InstrumentHeader current={current} contractVersion={1} siteCount={2} />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const marked = within(nav).getByRole('link', { name: current });
    expect(marked.getAttribute('aria-current')).toBe('page');
    expect(marked.className).toContain('text-accent');
    expect(marked.className).toContain('underline');
    for (const name of INSTRUMENT_DESTINATIONS.filter((destination) => destination !== current)) {
      const other = within(nav).getByRole('link', { name });
      expect(other.hasAttribute('aria-current')).toBe(false);
      expect(other.className).not.toContain('text-accent');
    }
  });

  it('says "1 site" for one and loading text while the contract has not arrived', () => {
    const { rerender } = render(<InstrumentHeader current="Listen" contractVersion={1} siteCount={1} />);
    expect(screen.getByText('Contract v1 · 1 site')).toBeTruthy();
    rerender(<InstrumentHeader current="Listen" />);
    expect(screen.getByText('Contract loading')).toBeTruthy();
  });

  it('does not rely on a heading level of its own', () => {
    render(<InstrumentHeader current="Listen" contractVersion={1} siteCount={5} />);
    expect(screen.queryByRole('heading')).toBeNull();
  });
});

describe('InstrumentHeader: the mobile Menu (ATLAS-08)', () => {
  // jsdom has no media queries, so the inline links and the Menu button are both in the DOM here; which
  // one shows at which width is the e2e spec's to assert. These tests cover the attributes and behaviour.
  const bare = (href: string | null) => (href ?? '').replace(/\/$/, '');

  function Harness() {
    return (
      <>
        <InstrumentHeader current="Explore" contractVersion={3} siteCount={12} />
        <div data-testid="after" />
      </>
    );
  }

  it('has a Menu button that is a dialog popup and reports expanded false, then true after a press', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const menu = screen.getByRole('button', { name: 'Menu' });
    expect(menu.getAttribute('aria-haspopup')).toBe('dialog');
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(menu.className).toContain('size-11');
    await user.click(menu);
    await screen.findByRole('dialog', { name: 'Menu' });
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    const controls = menu.getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls as string)).not.toBeNull();
  });

  it('opens a dialog named Menu with the four links, the current one marked, the chip text and a Methods and limits link', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    const nav = within(dialog).getByRole('navigation', { name: 'Primary' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Listen', 'Explore', 'Analyze', 'Methods']);
    for (const link of links) {
      expect(bare(link.getAttribute('href'))).toBe(bare(INSTRUMENT_HREFS[link.textContent as InstrumentDestination]));
      expect(link.className).toContain('min-h-14');
    }
    expect(within(nav).getByRole('link', { name: 'Explore' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'Listen' }).hasAttribute('aria-current')).toBe(false);
    expect(within(dialog).getByText('Contract v3 · 12 sites')).toBeTruthy();
    const limits = within(dialog).getByRole('link', { name: 'Methods and limits' });
    expect(bare(limits.getAttribute('href'))).toBe('/about');
  });

  it('closes the sheet when a link is pressed, before navigation', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const menu = screen.getByRole('button', { name: 'Menu' });
    await user.click(menu);
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    // Stop jsdom from following the link; the sheet must already be closing when the press ends.
    dialog.addEventListener('click', (event) => event.preventDefault());
    await user.click(within(dialog).getByRole('link', { name: 'Methods' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(menu.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape and returns focus to the Menu button', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const menu = screen.getByRole('button', { name: 'Menu' });
    await user.click(menu);
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(menu).toHaveFocus());
    expect(menu.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('AttributionFooter', () => {
  it('prints "Audio: " then the canonical APA citation without its trailing URL, then the licence', () => {
    const { container } = render(<AttributionFooter />);
    const text = container.textContent ?? '';
    const apa = formatCitation('marrs', 'apa').replace(/\s*https:\/\/\S+$/, '');
    expect(text.startsWith(`Audio: ${apa}`)).toBe(true);
    expect(text).toContain(getCitation('marrs').licence);
    expect(text).not.toMatch(/https:\/\//);
  });

  it('links the DOI to doi.org and the licence to its own page', () => {
    render(<AttributionFooter />);
    const doi = getCitation('marrs').doi as string;
    const doiLink = screen.getByRole('link', { name: `doi.org/${doi}` });
    expect(doiLink.getAttribute('href')).toBe(`https://doi.org/${doi}`);
    const licence = screen.getByRole('link', { name: getCitation('marrs').licence });
    expect(licence.getAttribute('href')).toBe(getCitation('marrs').licence_url);
  });

  it('reads another dataset from the same module', () => {
    const { container } = render(<AttributionFooter citationId="coralsoundexplorer" />);
    expect(container.textContent).toContain(getCitation('coralsoundexplorer').licence);
  });

  it('throws for an unknown citation id rather than inventing one', () => {
    expect(() => render(<AttributionFooter citationId="nope" />)).toThrow(/Unknown citation id/);
  });
});
