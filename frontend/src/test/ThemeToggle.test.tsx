import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { Navbar } from '../components/Navbar';
import { THEME_STORAGE_KEY } from '../contexts/ThemeContext';
import { renderWithProviders } from './testUtils';

describe('Dark / Light Theme Switcher', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('toggles between light and dark themes and persists choice to localStorage', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);

    const toggleButtons = screen.getAllByRole('button', { name: /switch to dark mode/i });
    expect(toggleButtons.length).toBeGreaterThan(0);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(toggleButtons[0]);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getAllByRole('button', { name: /switch to light mode/i }).length).toBeGreaterThan(
      0,
    );

    await user.click(screen.getAllByRole('button', { name: /switch to light mode/i })[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('restores saved dark theme from localStorage on mount', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    renderWithProviders(<Navbar />);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getAllByRole('button', { name: /switch to light mode/i }).length).toBeGreaterThan(
      0,
    );
  });
});
