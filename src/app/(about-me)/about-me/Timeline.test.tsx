import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Timeline } from './Timeline';

describe('Timeline', () => {
  it('starts with only the first step open', () => {
    render(<Timeline />);

    expect(screen.getByText(/major interests of mine during my A-levels/)).toBeVisible();
    expect(screen.getByText(/starting with Python/)).not.toBeVisible();
  });

  it('opens a step when it is clicked', async () => {
    render(<Timeline />);

    await userEvent.click(screen.getByRole('heading', { name: 'Taught myself to code' }));

    expect(screen.getByText(/starting with Python/)).toBeVisible();
  });
});
