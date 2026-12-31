import type { Game } from '@tintas/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { api } from '../../api/client';
import { gamesQuery, statsQuery } from '../../api/queries';
import { useLocale } from '../../i18n/locale';
import { Board } from './Board';
import { ClueList } from './ClueList';
import { GameSession, type GameNotice } from './game-session';
import styles from './GameView.module.css';
import { Keyboard } from './Keyboard';
import { Result } from './Result';
import { Toolbar } from './Toolbar';
import { useGameKeys } from './use-game-keys';

export function GameView({ initialGame }: { initialGame: Game }) {
  const { t } = useLocale();
  const client = useQueryClient();
  const [session] = useState(() => new GameSession(initialGame, api));
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const { game } = state;
  const isOver = game.completedAt !== null;
  const activeWord = game.words[session.activeWord]!;

  useGameKeys(session, game.locale);

  // The clock only runs while the page is in sight.
  useEffect(() => {
    const update = () => (document.hidden ? session.pause() : session.resume());
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      session.pause();
      void session
        .flush()
        .then(() => client.invalidateQueries({ queryKey: gamesQuery.queryKey, exact: true }));
      void client.invalidateQueries({ queryKey: statsQuery.queryKey });
    };
  }, [session, client]);

  const notice = (
    <p className={styles.notice} role="status">
      {state.notice && <NoticeText notice={state.notice} />}
    </p>
  );

  return (
    <div className={styles.game}>
      <Toolbar session={session} state={state} />

      <div className={styles.play}>
        {isOver ? (
          <>
            <Result game={game} />
            {notice}
          </>
        ) : (
          <div className={styles.clue} data-testid="active-clue">
            <button type="button" aria-label={t.game.previous} onClick={() => session.stepWord(-1)}>
              <Chevron />
            </button>
            <p aria-live="polite">
              <b>
                {activeWord.number} {t.game[activeWord.direction]}
                {activeWord.theme && ` · ${t.themes[activeWord.theme]}`}
              </b>
              <span lang={game.locale}>{activeWord.clue}</span>
            </p>
            <button type="button" aria-label={t.game.next} onClick={() => session.stepWord(1)}>
              <Chevron next />
            </button>
            {notice}
          </div>
        )}
        <div className={styles.board} style={{ '--ratio': game.cols / game.rows } as CSSProperties}>
          <Board session={session} state={state} />
        </div>
      </div>

      <div className={styles.clues}>
        <ClueList session={session} state={state} direction="across" />
        <ClueList session={session} state={state} direction="down" />
      </div>

      {!isOver && <Keyboard session={session} locale={game.locale} />}
    </div>
  );
}

function NoticeText({ notice }: { notice: GameNotice }) {
  const { t } = useLocale();
  switch (notice.kind) {
    case 'all-right':
      return t.game.allRight;
    case 'some-wrong':
      return t.game.someWrong(notice.count);
    case 'full-but-wrong':
      return t.game.fullButWrong;
    case 'offline':
      return t.game.offline;
    case 'error':
      return t.errors[notice.code];
  }
}

function Chevron({ next = false }: { next?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        d={next ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
    </svg>
  );
}
