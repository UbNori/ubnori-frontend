import { useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, Spinner } from '@/shared/ui';
import { requestDocumentView, type DocumentView, type VerificationDocument } from './api';

const MAX_TIMEOUT_MS = 2_147_483_647;
const ZOOM_STEPS = [0.5, 0.75, 1, 1.5, 2, 3];

interface DocumentViewerProps {
  requestId: number;
  document: VerificationDocument;
  /** 서버가 이미 파기했다고 알려 오면(상세가 낡았을 때) 상세를 다시 받게 한다. */
  onPurged: () => void;
}

/**
 * 증명서 뷰어. 열람 링크는 **누를 때만** 받는다(받을 때마다 열람 기록이 남는다). 링크는 5분만 유효해서 만료되면 그림을
 * 거두고 다시 열도록 안내한다. 이미지는 확대·축소·회전을 쓸 수 있고, PDF는 브라우저의 PDF 뷰어를 그대로 보여 준다.
 */
export function DocumentViewer({ requestId, document, onPurged }: DocumentViewerProps) {
  const [view, setView] = useState<DocumentView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  // 링크 만료 시각이 되면 거둔다(만료된 링크로 요청이 실패하는 화면을 보여 주지 않는다).
  const expiresAt = view?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const wait = new Date(expiresAt).getTime() - Date.now();
    // setTimeout은 약 24.8일(2^31-1ms)을 넘기면 바로 실행돼 버린다. 서버가 아주 먼 시각을 줘도 곧바로 거두지 않게 막는다.
    const timer = setTimeout(
      () => {
        setView(null);
        setExpired(true);
      },
      Math.min(Math.max(0, wait), MAX_TIMEOUT_MS),
    );
    return () => clearTimeout(timer);
  }, [expiresAt]);

  async function open() {
    setLoading(true);
    setError(null);
    setExpired(false);
    try {
      setView(await requestDocumentView(requestId, document.id));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'DOCUMENT_PURGED') {
        onPurged();
      }
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  if (document.purged) {
    return <p className="adm-empty">보관 기간이 지나 파기된 증명서예요. 더 이상 볼 수 없어요.</p>;
  }

  return (
    <div className="adm-viewer">
      {!view && (
        <div className="ub-stack adm-viewer__closed">
          <p className="adm-hint">
            {expired
              ? '열람 링크의 유효 시간(5분)이 지났어요. 다시 열어 주세요.'
              : '증명서를 열 때마다 누가 언제 열었는지 기록이 남아요.'}
          </p>
          <Button onClick={() => void open()} loading={loading}>
            {expired ? '다시 열기' : '증명서 열기'}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="ub-form-error">
          {error}
        </p>
      )}
      {loading && <Spinner label="증명서를 불러오는 중" />}
      {view &&
        (view.contentType === 'application/pdf' ? (
          <>
            <iframe className="adm-pdf" src={view.url} title="증명서 PDF" />
            <p className="adm-hint">
              확대·회전은 PDF 화면의 도구를 쓰세요.{' '}
              <a href={view.url} target="_blank" rel="noopener noreferrer">
                새 창에서 열기
              </a>
            </p>
          </>
        ) : (
          <ImageViewer url={view.url} />
        ))}
    </div>
  );
}

/** 이미지: 확대·축소(스크롤로 이동)와 90도 회전. */
function ImageViewer({ url }: { url: string }) {
  const [zoomIndex, setZoomIndex] = useState(2);
  const [turns, setTurns] = useState(0);
  const [natural, setNatural] = useState({ w: 1, h: 1 });
  const [containerWidth, setContainerWidth] = useState(600);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setContainerWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const zoom = ZOOM_STEPS[zoomIndex] ?? 1;
  const sideways = turns % 2 === 1;
  // 회전한 모습 기준으로 너비에 맞춘 크기를 구한다(옆으로 눕힌 그림도 영역 밖으로 잘리지 않게 상자를 맞바꾼다).
  const width = containerWidth * zoom * (sideways ? natural.w / natural.h : 1);
  const height = width * (natural.h / natural.w);
  const box = sideways ? { w: height, h: width } : { w: width, h: height };

  return (
    <div className="ub-stack">
      <fieldset className="adm-viewer__tools">
        <legend className="adm-sr-only">증명서 보기 도구</legend>
        <Button
          variant="secondary"
          onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
          disabled={zoomIndex === 0}
          aria-label="축소"
        >
          −
        </Button>
        <span aria-live="polite">{Math.round(zoom * 100)}%</span>
        <Button
          variant="secondary"
          onClick={() => setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          aria-label="확대"
        >
          +
        </Button>
        <Button
          variant="secondary"
          onClick={() => setTurns((t) => (t + 1) % 4)}
          aria-label="오른쪽으로 회전"
        >
          ⟳ 회전
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setZoomIndex(2);
            setTurns(0);
          }}
        >
          원래대로
        </Button>
      </fieldset>
      <div ref={frameRef} className="adm-image-frame">
        <div style={{ width: box.w, height: box.h, position: 'relative' }}>
          <img
            src={url}
            alt="증명서 이미지"
            onLoad={(e) =>
              setNatural({
                w: e.currentTarget.naturalWidth || 1,
                h: e.currentTarget.naturalHeight || 1,
              })
            }
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width,
              height,
              maxWidth: 'none',
              transform: `translate(-50%, -50%) rotate(${turns * 90}deg)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
