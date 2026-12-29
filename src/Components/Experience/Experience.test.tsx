import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Experience } from './Experience';

describe('Experience', () => {
  it('shows the current job without having to open it', () => {
    render(<Experience />);

    expect(screen.getByText('May 2023 to present')).toBeVisible();
    expect(screen.getByText('British Airways')).toBeVisible();
  });

  it('opens a previous job when it is clicked', async () => {
    render(<Experience />);
    expect(screen.getByText('Hackney Council')).not.toBeVisible();

    await userEvent.click(screen.getByText('Made Tech'));

    expect(screen.getByText('Hackney Council')).toBeVisible();
    expect(screen.getByText('EDF Energy')).not.toBeVisible();
  });
});
