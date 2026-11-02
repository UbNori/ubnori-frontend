import { useParams } from 'react-router';
import { PlaceholderPage } from './PlaceholderPage';

export function GamePage() {
  const { gameId } = useParams();
  return (
    <PlaceholderPage title="게임">
      <p>게임 번호: {gameId}</p>
    </PlaceholderPage>
  );
}
