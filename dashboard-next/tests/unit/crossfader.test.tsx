/**
 * Crossfader (04-16, DS-05). The kit Slider named "Mix between A and B" with value words, arrows of
 * 5 and pages of 20. Controlled: the value is a position in [0, 1].
 */
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Crossfader } from '@/features/instrument';

function Harness({ initial = 0.5, onChange }: { initial?: number; onChange?: (value: number) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <Crossfader
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const slider = () => screen.getByRole('slider', { name: 'Mix between A and B' });

describe('Crossfader', () => {
  it('is a slider named "Mix between A and B" at 50% A, 50% B by default', async () => {
    render(<Harness />);
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '50% A, 50% B'));
    expect(slider()).toHaveAttribute('min', '0');
    expect(slider()).toHaveAttribute('max', '100');
  });

  it('writes the value as words', async () => {
    render(<Harness initial={0.7} />);
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '30% A, 70% B'));
  });

  it('arrow keys step 5', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    slider().focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '45% A, 55% B'));
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '55% A, 45% B'));
    expect(onChange).toHaveBeenLastCalledWith(0.45);
  });

  it('PageUp and PageDown step 20 and stop at the ends', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    slider().focus();
    await user.keyboard('{PageUp}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '30% A, 70% B'));
    await user.keyboard('{PageDown}{PageDown}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '70% A, 30% B'));
    await user.keyboard('{PageDown}{PageDown}{PageDown}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '100% A, 0% B'));
    await user.keyboard('{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '0% A, 100% B'));
  });

  it('Home and End go to the ends', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    slider().focus();
    await user.keyboard('{End}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '0% A, 100% B'));
    await user.keyboard('{Home}');
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '100% A, 0% B'));
  });

  it('a disabled crossfader does not move on the page keys', () => {
    const onChange = vi.fn();
    render(<Crossfader value={0.5} onChange={onChange} isDisabled />);
    expect(slider()).toBeDisabled();
    slider().dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('the A and B letters are decorative', () => {
    const { container } = render(<Harness />);
    const letters = Array.from(container.querySelectorAll('[aria-hidden="true"]')).filter((el) => ['A', 'B'].includes(el.textContent ?? ''));
    expect(letters.map((el) => el.textContent)).toEqual(['A', 'B']);
  });
});

describe('Crossfader with three points (07-09, LISTEN-05)', () => {
  function Harness3({ initial = 0.5, onChange }: { initial?: number; onChange?: (value: number) => void }) {
    const [value, setValue] = useState(initial);
    return (
      <Crossfader
        points={3}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    );
  }
  const slider3 = () => screen.getByRole('slider', { name: 'Mix between recordings' });

  it('is one slider named "Mix between recordings", 0 to 100 in steps of 5, with the letters A, B, C under 0, 50 and 100', async () => {
    const { container } = render(<Harness3 />);
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', 'B only'));
    expect(slider3()).toHaveAttribute('min', '0');
    expect(slider3()).toHaveAttribute('max', '100');
    expect(slider3()).toHaveAttribute('step', '5');
    expect(screen.queryByRole('slider', { name: 'Mix between A and B' })).toBeNull();
    const stops = container.querySelector('[data-crossfader-stops]') as HTMLElement;
    expect(stops).toHaveAttribute('aria-hidden', 'true');
    expect(Array.from(stops.children).map((stop) => stop.textContent)).toEqual(['A', 'B', 'C']);
    expect(Array.from(stops.children).map((stop) => (stop as HTMLElement).style.insetInlineStart)).toEqual(['0%', '50%', '100%']);
  });

  it('writes the value as words: the stops alone, and two neighbours between them', async () => {
    const { rerender } = render(<Crossfader points={3} value={0} onChange={() => undefined} />);
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', 'A only'));
    rerender(<Crossfader points={3} value={0.15} onChange={() => undefined} />);
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', '70% A, 30% B'));
    rerender(<Crossfader points={3} value={0.8} onChange={() => undefined} />);
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', '40% B, 60% C'));
    rerender(<Crossfader points={3} value={1} onChange={() => undefined} />);
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', 'C only'));
  });

  it('arrows step 5, PageUp and PageDown step 20, Home goes to A and End to C', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness3 onChange={onChange} />);
    slider3().focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', '90% B, 10% C'));
    expect(onChange).toHaveBeenLastCalledWith(0.55);
    await user.keyboard('{PageUp}');
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', '50% B, 50% C'));
    await user.keyboard('{Home}');
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', 'A only'));
    await user.keyboard('{End}');
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', 'C only'));
    await user.keyboard('{PageDown}{PageDown}{PageDown}');
    await waitFor(() => expect(slider3()).toHaveAttribute('aria-valuetext', '20% A, 80% B'));
  });

  it('a disabled three-point crossfader does not move on the page keys', () => {
    const onChange = vi.fn();
    render(<Crossfader points={3} value={0.5} onChange={onChange} isDisabled />);
    expect(slider3()).toBeDisabled();
    slider3().dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('two points stay the Phase 4 control, and `letters` renames its ends when a row has failed', async () => {
    const { rerender } = render(<Crossfader value={0.5} onChange={() => undefined} />);
    await waitFor(() => expect(slider()).toHaveAttribute('aria-valuetext', '50% A, 50% B'));
    rerender(<Crossfader value={0.3} letters={['A', 'C']} onChange={() => undefined} />);
    const renamed = screen.getByRole('slider', { name: 'Mix between A and C' });
    await waitFor(() => expect(renamed).toHaveAttribute('aria-valuetext', '70% A, 30% C'));
  });
});
