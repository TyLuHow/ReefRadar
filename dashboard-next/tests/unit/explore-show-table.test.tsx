/**
 * "Show table" on the sound plot's error states (06-11, UI-SPEC "Sound-space states": Error). The Table view is
 * the complete alternative to the plot, so both ways the plot can fail carry the button: a contract that records
 * no explained variance (no plot without its caveat) and a render error caught by SoundPlotBoundary. The
 * boundary reports once, never shows the error's message, and tells the Atlas so it draws no marks over the error.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reportClientError = vi.hoisted(() => vi.fn());
vi.mock('@/features/monitoring', () => ({ reportClientError }));

import { SoundPlot, SoundPlotBoundary } from '@/features/explore/SoundPlot';

const SECRET_MESSAGE = 'secret https://x.example/a?token=1';

class QuietResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function Throws(): never {
  throw new Error(SECRET_MESSAGE);
}

beforeEach(() => {
  reportClientError.mockClear();
  vi.stubGlobal('ResizeObserver', QuietResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SoundPlot error state', () => {
  it('a contract with no explained variance says so and offers Show table', () => {
    const onShowTable = vi.fn();
    render(
      <SoundPlot
        active
        loading={false}
        allSites={[]}
        sites={[]}
        selectedId={null}
        onSelect={() => undefined}
        manifest={undefined}
        onClear={() => undefined}
        onShowTable={onShowTable}
      />,
    );
    expect(screen.getByText('The plot could not be drawn.')).toBeInTheDocument();
    expect(screen.getByText('The table has the same sites.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show table' }));
    expect(onShowTable).toHaveBeenCalledTimes(1);
  });

  it('without a handler the error state has no button', () => {
    render(
      <SoundPlot
        active
        loading={false}
        allSites={[]}
        sites={[]}
        selectedId={null}
        onSelect={() => undefined}
        manifest={undefined}
        onClear={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Show table' })).toBeNull();
  });
});

describe('SoundPlotBoundary', () => {
  it('renders its children when nothing throws', () => {
    render(
      <SoundPlotBoundary>
        <p>the plot</p>
      </SoundPlotBoundary>,
    );
    expect(screen.getByText('the plot')).toBeInTheDocument();
  });

  it('a render error becomes the plot error state with Show table, is reported once and never shown', () => {
    // React logs a caught render error to the console; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onFailed = vi.fn();
    const onShowTable = vi.fn();
    render(
      <SoundPlotBoundary onFailed={onFailed} onShowTable={onShowTable}>
        <Throws />
      </SoundPlotBoundary>,
    );
    expect(screen.getByText('The plot could not be drawn.')).toBeInTheDocument();
    expect(screen.getByText('The table has the same sites.')).toBeInTheDocument();
    expect(screen.queryByText(/secret/)).toBeNull();
    expect(reportClientError).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show table' }));
    expect(onShowTable).toHaveBeenCalledTimes(1);
  });
});
