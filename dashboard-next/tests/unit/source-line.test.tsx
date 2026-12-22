/**
 * The source line and the reference-label cluster (07-08, LISTEN-02 and LISTEN-08). The facts come from the
 * real committed ind_H1 excerpt and the checked citation record, never from typed text.
 */
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ReferenceLabelCluster,
  SourceLine,
  formatRecorderTime,
  sourceLineFacts,
  sourceLineText,
  whyPanelDataFromExcerpt,
} from '@/features/instrument';
import { FeaturedPlayer } from '@/features/listen/FeaturedPlayer';
import { excerptCitationId, getExcerpt } from '@/lib/audio-manifest';
import { CITATIONS } from '@/lib/citations';

const H1 = getExcerpt('ind_H1_20220830_120000');
const SENTENCE =
  'ind_H1 · MARRS · recorded 2022-08-30 12:00 on the recorder clock (timezone unverified) · DOI 10.5522/04/29958062 · CC BY 4.0';

const original = { ...CITATIONS[excerptCitationId()] };
afterEach(() => {
  Object.assign(CITATIONS[excerptCitationId()], original);
});

describe('sourceLineFacts and formatRecorderTime', () => {
  it('returns the five facts in order, with the DOI and licence links', () => {
    const facts = sourceLineFacts(H1);
    expect(Object.keys(facts).slice(0, 4)).toEqual(['siteId', 'dataset', 'datasetHref', 'recorded']);
    expect(facts.siteId).toBe('ind_H1');
    expect(facts.dataset).toBe('MARRS');
    expect(facts.recorded).toBe('2022-08-30 12:00');
    expect(facts.doi).toBe('10.5522/04/29958062');
    expect(facts.doiHref).toBe('https://doi.org/10.5522/04/29958062');
    expect(facts.licence).toBe('CC BY 4.0');
    expect(facts.licenceHref).toMatch(/^https:\/\//);
  });

  it('prints the recorder-clock string as YYYY-MM-DD HH:MM with no timezone conversion', () => {
    expect(formatRecorderTime('2022-08-30T12:00:00')).toBe('2022-08-30 12:00');
    expect(formatRecorderTime('2022-08-30T23:59:59')).toBe('2022-08-30 23:59');
  });
});

describe('SourceLine', () => {
  it('renders the five facts in order joined by " · ", with the DOI and licence linked', () => {
    const { container } = render(<SourceLine excerpt={H1} />);
    const line = container.querySelector('[data-source-line]') as HTMLElement;
    expect(line.textContent).toBe(SENTENCE);
    expect(line.dataset.site).toBe('ind_H1');
    expect(line.dataset.recorded).toBe('2022-08-30 12:00');
    expect(line.dataset.doi).toBe('10.5522/04/29958062');
    expect(line.dataset.licence).toBe('CC BY 4.0');

    const doi = within(line).getByRole('link', { name: '10.5522/04/29958062' });
    expect(doi.getAttribute('href')).toBe('https://doi.org/10.5522/04/29958062');
    expect(doi.getAttribute('rel')).toBe('noopener noreferrer');
    const licence = within(line).getByRole('link', { name: 'CC BY 4.0' });
    expect(licence.getAttribute('href')).toBe(CITATIONS[excerptCitationId()].licence_url);
    expect(within(line).getAllByRole('link')).toHaveLength(2);
  });

  it('shows a missing DOI and an unsafe licence URL as plain text, never dropped and never linked', () => {
    Object.assign(CITATIONS[excerptCitationId()], { doi: null, licence_url: 'javascript:alert(1)' });
    const { container } = render(<SourceLine excerpt={H1} />);
    const line = container.querySelector('[data-source-line]') as HTMLElement;
    expect(line.textContent).toContain('DOI not recorded');
    expect(line.textContent).toContain('CC BY 4.0');
    expect(within(line).queryAllByRole('link')).toHaveLength(0);

    Object.assign(CITATIONS[excerptCitationId()], { licence_url: 'http://example.org/licence' });
    const second = render(<SourceLine excerpt={H1} />);
    expect(within(second.container).queryAllByRole('link')).toHaveLength(0);
  });

  it('renders nothing without an excerpt', () => {
    const { container } = render(<SourceLine />);
    expect(container.innerHTML).toBe('');
  });

  it('adds the source chip, "MARRS · CC BY 4.0", when asked', () => {
    render(<SourceLine excerpt={H1} withChip />);
    expect(screen.getByRole('button', { name: 'MARRS · CC BY 4.0' })).toBeTruthy();
  });
});

describe('sourceLineText', () => {
  it('is the same sentence as plain text', () => {
    expect(sourceLineText(H1)).toBe(SENTENCE);
  });
});

describe('ReferenceLabelCluster', () => {
  it('renders the reference rule, eyebrow, the dataset label verbatim and who assigned it', () => {
    const { container } = render(<ReferenceLabelCluster excerpt={H1} />);
    const cluster = container.querySelector('[data-rlabel="reference"]') as HTMLElement;
    expect(cluster).toBeTruthy();
    expect(within(cluster).getByText('REFERENCE LABEL')).toBeTruthy();
    expect(within(cluster).getByText(H1.label!.label_original)).toBeTruthy();
    // The line and the label chip both say it.
    expect(within(cluster).getAllByText(`Assigned by ${H1.label!.label_assigned_by}`).length).toBeGreaterThan(0);
    expect(cluster.querySelector('[data-status]')).toBeTruthy();
    expect(container.querySelector('[data-rlabel="model"]')).toBeNull();
    expect(screen.queryByText('MODEL READING')).toBeNull();
  });

  it('says Unlabelled and Assigned by not recorded for an excerpt without a label', () => {
    const { container } = render(<ReferenceLabelCluster excerpt={{ ...H1, label: undefined }} />);
    const cluster = container.querySelector('[data-rlabel="reference"]') as HTMLElement;
    expect(within(cluster).getByText('Unlabelled')).toBeTruthy();
    expect(within(cluster).getAllByText('Assigned by not recorded').length).toBeGreaterThan(0);
    expect(cluster.querySelector('[data-status="unknown"]')).toBeTruthy();
  });

  it('keeps the assigner on one wrapping line in the compact form, never truncated', () => {
    const { container } = render(<ReferenceLabelCluster excerpt={H1} compact />);
    const cluster = container.querySelector('[data-rlabel="reference"]') as HTMLElement;
    const row = cluster;
    expect(row.hasAttribute('data-compact')).toBe(true);
    expect(row.className).toContain('flex-wrap');
    expect(within(row).getByText('REFERENCE LABEL')).toBeTruthy();
    const assigner = within(row).getByText(`Assigned by ${H1.label!.label_assigned_by}`);
    expect(assigner.className).not.toMatch(/truncate|line-clamp|overflow-hidden/);
  });
});

describe('whyPanelDataFromExcerpt', () => {
  it('fills the panel from the manifest and the citations only', () => {
    const panel = whyPanelDataFromExcerpt(H1);
    const citation = CITATIONS[excerptCitationId()];
    expect(panel.siteId).toBe('ind_H1');
    expect(panel.status).toBe('healthy');
    expect(panel.assignedBy).toBe(H1.label!.label_assigned_by);
    expect(panel.definition).toBe(H1.label!.label_definition);
    expect(panel.datasetName).toBe('MARRS');
    expect(panel.doi).toBe(citation.doi);
    expect(panel.licence).toBe(citation.licence);
    expect(panel.licenceUrl).toBe(citation.licence_url);
    expect(panel.recordedAt).toBe('2022-08-30T12:00:00');
  });
});

describe('FeaturedPlayer with no clip selected', () => {
  it('says so, offers the next step and renders no source line', () => {
    const { container } = render(<FeaturedPlayer excerptId={null} />);
    expect(screen.getByText('No recording selected.')).toBeTruthy();
    expect(screen.getByText('Choose a recording to listen.')).toBeTruthy();
    expect(container.querySelector('[data-source-line]')).toBeNull();
  });
});
