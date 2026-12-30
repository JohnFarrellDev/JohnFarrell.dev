import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CvBase } from './CvBase';

describe('CvBase', () => {
  it('has no phone number until one is typed in', () => {
    render(<CvBase />);

    expect((screen.getByLabelText(/phone number/i) as HTMLInputElement).value).toBe('');
  });

  it('shows the typed phone number on the CV, and takes it off again when cleared', () => {
    render(<CvBase />);
    const input = screen.getByLabelText(/phone number/i);

    fireEvent.change(input, { target: { value: '07700 900123' } });
    expect(screen.getByText('07700 900123')).toBeTruthy();

    fireEvent.change(input, { target: { value: '' } });
    expect(screen.queryByText('07700 900123')).toBeNull();
  });
});
