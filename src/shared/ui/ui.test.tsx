import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { Button, Modal, TextField, ToastProvider, useToast } from '.';

describe('Button', () => {
  it('누르면 onClick이 호출된다', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>확인</Button>);

    await userEvent.click(screen.getByRole('button', { name: '확인' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('loading이면 눌러도 호출되지 않고 처리 중으로 알린다', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        저장
      </Button>,
    );
    const button = screen.getByRole('button', { name: '저장' });

    await userEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('brand 종류는 가입 전 화면용 모양을 쓴다', () => {
    render(<Button variant="brand">가입하기</Button>);

    expect(screen.getByRole('button', { name: '가입하기' })).toHaveClass('ub-btn', 'ub-btn--brand');
  });

  it('폼 안에서 기본은 제출 버튼이 아니다', () => {
    render(<Button>취소</Button>);

    expect(screen.getByRole('button', { name: '취소' })).toHaveAttribute('type', 'button');
  });
});

describe('TextField', () => {
  it('라벨로 입력을 찾을 수 있다', () => {
    render(<TextField label="이메일" />);

    expect(screen.getByLabelText('이메일')).toBeInTheDocument();
  });

  it('오류와 도움말을 입력에 연결하고 오류 상태로 알린다', () => {
    render(<TextField label="이메일" hint="학교 메일" error="형식이 올바르지 않습니다" />);
    const input = screen.getByLabelText('이메일');

    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('학교 메일 형식이 올바르지 않습니다');
  });

  it('오류가 없으면 유효하지 않다고 표시하지 않는다', () => {
    render(<TextField label="이메일" />);

    expect(screen.getByLabelText('이메일')).not.toHaveAttribute('aria-invalid');
  });
});

function ModalExample() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>열기</button>
      <Modal
        open={open}
        title="탈퇴할까요?"
        onClose={() => setOpen(false)}
        actions={<button onClick={() => setOpen(false)}>닫기</button>}
      >
        <input aria-label="비밀번호" />
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('닫혀 있으면 아무것도 그리지 않는다', () => {
    render(
      <Modal open={false} title="제목" onClose={() => {}}>
        내용
      </Modal>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('열면 제목으로 이름 붙은 대화상자가 뜨고 첫 입력에 포커스가 간다', async () => {
    render(<ModalExample />);

    await userEvent.click(screen.getByRole('button', { name: '열기' }));

    expect(screen.getByRole('dialog', { name: '탈퇴할까요?' })).toBeInTheDocument();
    expect(screen.getByLabelText('비밀번호')).toHaveFocus();
  });

  it('Esc로 닫히고 포커스가 열었던 버튼으로 돌아간다', async () => {
    render(<ModalExample />);
    await userEvent.click(screen.getByRole('button', { name: '열기' }));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '열기' })).toHaveFocus();
  });

  it('바깥을 누르면 닫히지만 안쪽을 누르면 닫히지 않는다', async () => {
    render(<ModalExample />);
    await userEvent.click(screen.getByRole('button', { name: '열기' }));

    await userEvent.click(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const backdrop = screen.getByRole('dialog').parentElement as HTMLElement;
    await userEvent.click(backdrop);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Tab 이동이 대화상자 안에서만 돈다', async () => {
    render(<ModalExample />);
    await userEvent.click(screen.getByRole('button', { name: '열기' }));

    await userEvent.tab();
    expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByLabelText('비밀번호')).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus();
  });
});

function ToastExample() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.show('저장했어요', 'success')}>성공</button>
      <button onClick={() => toast.show('실패했어요', 'error')}>실패</button>
    </>
  );
}

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('오류는 alert, 나머지는 status로 알린다', async () => {
    render(
      <ToastProvider>
        <ToastExample />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: '성공' }));
    await userEvent.click(screen.getByRole('button', { name: '실패' }));

    expect(screen.getByRole('status')).toHaveTextContent('저장했어요');
    expect(screen.getByRole('alert')).toHaveTextContent('실패했어요');
  });

  it('닫기 버튼으로 지운다', async () => {
    render(
      <ToastProvider>
        <ToastExample />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '성공' }));

    await userEvent.click(screen.getByRole('button', { name: '알림 닫기' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('4초 뒤에 저절로 사라진다', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastExample />
      </ToastProvider>,
    );
    act(() => screen.getByRole('button', { name: '성공' }).click());
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('Provider 밖에서 쓰면 이유를 알려 준다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<ToastExample />)).toThrow('ToastProvider');
  });
});

describe('SchoolTheme', () => {
  it('학교 컬러를 CSS 변수로 입힌다', () => {
    render(
      <SchoolTheme primaryColor="#8b0000">
        <p>안녕</p>
      </SchoolTheme>,
    );

    const wrapper = screen.getByText('안녕').parentElement as HTMLElement;
    expect(wrapper.style.getPropertyValue('--school-primary')).toBe('#8b0000');
    expect(wrapper.style.getPropertyValue('--school-on-primary')).toBe('#ffffff');
  });
});
