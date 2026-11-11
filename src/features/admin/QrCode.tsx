import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

/**
 * QR 코드를 이 브라우저 안에서 그린다. 등록 주소에는 2단계 인증의 비밀키가 들어 있어서, 외부 QR 생성 서비스에
 * 보내면 안 된다. 라이브러리가 알려 준 점 배치로 숫자만 이어 붙여 SVG를 만들고(사용자 입력이 마크업에 들어가지 않는다)
 * 그림(img)으로 보여 준다.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const src = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    // 둘레에 흰 여백(4칸)을 둬야 인증 앱이 읽는다.
    const margin = 4;
    const total = count + margin * 2;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-margin} ${-margin} ${total} ${total}" shape-rendering="crispEdges">` +
      `<rect x="${-margin}" y="${-margin}" width="${total}" height="${total}" fill="#fff"/>` +
      `<path d="${d}" fill="#000"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [value]);

  return <img className="adm-qr" src={src} alt={label} />;
}
