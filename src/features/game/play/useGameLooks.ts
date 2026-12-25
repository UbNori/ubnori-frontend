import { useSubmittedSchool } from '@/features/onboarding/useSubmittedSchool';
import { useVerificationStatus } from '@/features/onboarding/statusApi';
import type { SchoolLook } from '@/features/university/api';
import { useGameStore } from '../gameStore';
import type { GameState } from '../reducer';

/**
 * 자리별 학교 모양(위치가 자리 번호). 서버의 스냅샷에는 학교 정보가 없어서 따로 얻는다:
 * 내 학교는 내 학적 인증 현황의 지금 학교(`current`)에서, 상대 학교는 이 판의 짝 알림(`matchFound`)에서.
 * 얻지 못한 쪽은 null이고, 말판이 남색 와펜으로 그린다.
 */
export function useGameLooks(game: Pick<GameState, 'gameId' | 'mySeat'>): (SchoolLook | null)[] {
  const { data } = useVerificationStatus();
  const mine = useSubmittedSchool(data?.current ?? null);
  const matchFound = useGameStore((state) => state.matchFound);

  const seat = game.mySeat;
  if (seat !== 0 && seat !== 1) {
    return [null, null];
  }
  const opponent = matchFound?.gameId === game.gameId ? matchFound.opponent.university : null;
  const looks: (SchoolLook | null)[] = [null, null];
  looks[seat] = mine ?? null;
  looks[1 - seat] = opponent;
  return looks;
}
