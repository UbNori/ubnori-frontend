import { useState, type FormEvent } from 'react';
import { errorMessage } from '@/shared/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { Button, Spinner, TextField } from '@/shared/ui';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { useUniversitySearch, type University } from '@/features/university/api';
import { academicStatusOptions, type AcademicStatus, type SchoolSelection } from './academicStatus';
import { OnboardingHeader } from './OnboardingHeader';
import './onboarding.css';

interface SchoolStepProps {
  /** 이전 단계에서 돌아왔을 때 고른 값을 되살린다. */
  initial?: SchoolSelection;
  onNext: (selection: SchoolSelection) => void;
}

/** 학적 인증 두 번째 단계: 소속 학교(검색)와 학적 상태(재학·휴학·졸업) 고르기. */
export function SchoolStep({ initial, onNext }: SchoolStepProps) {
  const [query, setQuery] = useState('');
  const [school, setSchool] = useState<University | null>(initial?.school ?? null);
  const [academicStatus, setAcademicStatus] = useState<AcademicStatus | null>(
    initial?.academicStatus ?? null,
  );
  const [showErrors, setShowErrors] = useState(false);
  const search = useUniversitySearch(useDebouncedValue(query, 250));

  const noSchool = showErrors && !school;
  const noStatus = showErrors && !academicStatus;
  const document = academicStatusOptions.find((o) => o.value === academicStatus)?.document;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!school || !academicStatus) {
      setShowErrors(true);
      return;
    }
    onNext({ school, academicStatus });
  }

  return (
    <>
      <OnboardingHeader title="어느 학교 대표인가요?" step={1} schoolColor={school?.primaryColor} />
      <main className="ub-page ub-page--narrow">
        <title>학교와 학적 상태 · 윱놀이</title>
        <p>소속 학교를 찾아 고르고, 지금의 학적 상태를 알려 주세요.</p>
        <SchoolTheme primaryColor={school?.primaryColor ?? ''}>
          <form className="ub-stack" onSubmit={submit} noValidate>
            <fieldset
              className="onb-fieldset"
              aria-describedby={noSchool ? 'school-error' : undefined}
            >
              <legend className="onb-legend">학교</legend>
              <TextField
                label="학교 이름 검색"
                type="search"
                autoComplete="off"
                hint="학교 이름이나 줄임말로 찾아요"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div aria-live="polite" className="onb-results">
                {search.isPending && <Spinner label="학교를 찾는 중" />}
                {search.isError && (
                  <p role="alert" className="ub-form-error">
                    {errorMessage(search.error)}
                    <Button variant="secondary" onClick={() => void search.refetch()}>
                      다시 시도
                    </Button>
                  </p>
                )}
                {search.data && search.data.length === 0 && (
                  <p className="onb-empty">
                    {query.trim()
                      ? `"${query.trim()}"에 맞는 학교가 없어요. 아직 참여하지 않은 학교일 수 있어요.`
                      : '참여 중인 학교가 아직 없어요.'}
                  </p>
                )}
                {search.data && search.data.length > 0 && (
                  <ul className="onb-schools" aria-label="학교 목록">
                    {search.data.map((u) => (
                      <li key={u.id}>
                        <label className="onb-school">
                          <input
                            type="radio"
                            name="school"
                            checked={school?.id === u.id}
                            onChange={() => setSchool(u)}
                          />
                          <SchoolBadge school={u} />
                          <span className="onb-school__text">
                            <span className="onb-school__name">{u.name}</span>
                            <span className="onb-school__mascot">
                              {u.mascot ? `마스코트 ${u.mascot.name}` : '마스코트 준비 중'}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {school && (
                <p className="onb-picked">
                  선택한 학교: <strong>{school.name}</strong>
                </p>
              )}
              {noSchool && (
                <p id="school-error" role="alert" className="ub-field__error">
                  학교를 골라 주세요.
                </p>
              )}
            </fieldset>

            <fieldset
              className="onb-fieldset"
              aria-describedby={noStatus ? 'status-error' : undefined}
            >
              <legend className="onb-legend">학적 상태</legend>
              <div className="onb-status">
                {academicStatusOptions.map((o) => (
                  <label key={o.value} className="onb-status__option">
                    <input
                      type="radio"
                      name="academicStatus"
                      value={o.value}
                      checked={academicStatus === o.value}
                      onChange={() => setAcademicStatus(o.value)}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              {document && (
                <p className="onb-doc" aria-live="polite">
                  올려야 하는 서류: <strong>{document}</strong>
                </p>
              )}
              {noStatus && (
                <p id="status-error" role="alert" className="ub-field__error">
                  학적 상태를 골라 주세요.
                </p>
              )}
            </fieldset>

            <Button type="submit" fullWidth>
              다음: 증명서 올리기
            </Button>
          </form>
        </SchoolTheme>
      </main>
    </>
  );
}
