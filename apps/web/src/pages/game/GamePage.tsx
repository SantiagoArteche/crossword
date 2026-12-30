import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { errorCode } from '../../api/client';
import { gameQuery } from '../../api/queries';
import { Notice } from '../../components/Notice';
import { useLocale } from '../../i18n/locale';
import { GameView } from './GameView';

export function GamePage() {
  const { t } = useLocale();
  const { id = '' } = useParams();
  const { data: game, error, refetch } = useQuery(gameQuery(id));

  if (error) {
    const code = errorCode(error);
    if (code === 'NOT_FOUND' || code === 'INVALID_INPUT') {
      return <Notice message={t.game.notFound} />;
    }
    return <Notice message={t.errors[code]} onRetry={() => void refetch()} />;
  }
  if (!game) return <Notice message={t.common.loading} />;
  return <GameView key={game.id} initialGame={game} />;
}
