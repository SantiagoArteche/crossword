import type { Locale } from '@tintas/contracts';
import { useEffect } from 'react';
import type { GameSession } from './game-session';

/** The letter a key stands for, or `null`. Accents are dropped and Ñ is a letter in Spanish. */
export function letterOf(key: string, locale: Locale): string | null {
  const letter = key.toUpperCase();
  if (letter === 'Ñ' && locale === 'es') return letter;
  const plain = letter.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /^[A-Z]$/.test(plain) ? plain : null;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Plays with a physical keyboard from anywhere on the page. */
export function useGameKeys(session: GameSession, locale: Locale): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || session.isOver) return;
      const { key } = event;
      const target = event.target as HTMLElement;
      // Space and Enter keep working on buttons and links outside the grid.
      const onControl = target.closest('button, a') && !target.closest('[data-cell]');

      if (ARROWS[key]) session.move(...ARROWS[key]);
      else if (key === 'Backspace' || key === 'Delete') session.erase();
      else if (key === ' ' && !onControl) session.turn();
      else if (key === 'Enter' && !onControl) session.stepWord(event.shiftKey ? -1 : 1);
      else {
        const letter = letterOf(key, locale);
        if (!letter) return;
        session.type(letter);
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, locale]);
}
