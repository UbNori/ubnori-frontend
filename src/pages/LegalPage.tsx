import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { legalDocuments } from '@/features/consent/documents';
import { LegalDocumentView } from '@/features/consent/LegalDocumentView';
import type { ConsentType } from '@/features/consent/api';
import { JacketHeader } from '@/shared/ui';

/** 약관 본문 화면. 로그인하지 않아도 볼 수 있다(동의 전에 읽을 수 있어야 한다). */
export function LegalPage({ type }: { type: ConsentType }) {
  const document = legalDocuments[type];
  return (
    <>
      <JacketHeader title={document.title}>
        <p className="legal-date">{`시행일 ${document.effectiveDate}`}</p>
      </JacketHeader>
      <main className="ub-page ub-page--narrow ub-stack">
        <title>{`${document.title} · 윱놀이`}</title>
        <LegalDocumentView document={document} />
        <p className="ub-form-footer">
          <Link to={paths.home}>처음으로</Link>
        </p>
      </main>
    </>
  );
}
