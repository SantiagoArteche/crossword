import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App';

it('shows the name of the game', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Tintas Cruzadas' })).toBeDefined();
});
