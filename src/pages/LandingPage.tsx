import { ClosingSection } from '@/features/landing/ClosingSection';
import { FeaturesSection } from '@/features/landing/FeaturesSection';
import { HeroHeader, HeroIntro } from '@/features/landing/HeroSection';
import { RankingPreview } from '@/features/landing/RankingPreview';
import { RulesSection } from '@/features/landing/RulesSection';
import { SchoolsSection } from '@/features/landing/SchoolsSection';
import '@/features/landing/landing.css';

export function LandingPage() {
  return (
    <>
      <HeroHeader />
      <main className="ub-page landing">
        <title>윱놀이 · 대학교 대항전 윷놀이</title>
        <HeroIntro />
        <FeaturesSection />
        <RulesSection />
        <SchoolsSection />
        {/* 랭킹 API(백엔드 M4)가 생기면 여기에 상위 학교를 연결한다. */}
        <RankingPreview entries={[]} />
        <ClosingSection />
      </main>
    </>
  );
}
