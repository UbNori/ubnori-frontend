import { Fragment } from 'react';
import type { LegalDocument } from './documents';

/** 약관 본문. `- `로 시작하는 줄은 이어진 것끼리 묶어 목록으로 그린다. */
export function LegalDocumentView({ document }: { document: LegalDocument }) {
  return (
    <article className="ub-legal">
      <h1>{document.title}</h1>
      <p className="ub-legal__date">시행일 {document.effectiveDate}</p>
      {document.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {groupParagraphs(section.body).map((block, index) => (
            <Fragment key={index}>
              {block.kind === 'list' ? (
                <ul>
                  {block.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p>{block.text}</p>
              )}
            </Fragment>
          ))}
        </section>
      ))}
    </article>
  );
}

type Block = { kind: 'p'; text: string } | { kind: 'list'; items: string[] };

function groupParagraphs(lines: string[]): Block[] {
  const blocks: Block[] = [];
  for (const line of lines) {
    if (line.startsWith('- ')) {
      const last = blocks.at(-1);
      if (last?.kind === 'list') {
        last.items.push(line.slice(2));
      } else {
        blocks.push({ kind: 'list', items: [line.slice(2)] });
      }
    } else {
      blocks.push({ kind: 'p', text: line });
    }
  }
  return blocks;
}
