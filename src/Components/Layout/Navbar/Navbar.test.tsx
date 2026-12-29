import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Navbar } from './Navbar';

vi.mock('next/navigation', () => ({ usePathname: () => '/articles/' }));

describe('Navbar', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.theme = 'light';
  });

  it('should change the theme and close the menu to show it', async () => {
    render(<Navbar />);
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));

    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));

    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument();
  });

  it('should mark the page that is open', () => {
    render(<Navbar />);

    expect(screen.getByRole('menuitem', { name: 'Articles' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('menuitem', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });
});
