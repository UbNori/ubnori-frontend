import type { RejectReason } from './statusApi';

/** 반려 사유를 회원에게 보여 줄 문장. 무엇이 문제였고 어떻게 고치면 되는지를 함께 알려 준다. */
export const rejectReasonText: Record<RejectReason, string> = {
  UNREADABLE:
    '증명서의 글자를 읽을 수 없었어요. 글자가 또렷하게 보이도록 다시 촬영하거나 PDF 원본을 올려 주세요.',
  SCHOOL_MISMATCH:
    '증명서의 학교가 신청한 학교와 달라요. 학교를 확인하고 해당 학교의 증명서로 다시 신청해 주세요.',
  WRONG_DOCUMENT_TYPE:
    '학적 상태에 맞지 않는 서류예요. 재학은 재학증명서, 휴학은 휴학증명서, 졸업은 졸업증명서를 올려 주세요.',
  ISSUE_DATE_EXPIRED: '발급일이 오래된 증명서예요. 최근에 발급받은 증명서를 올려 주세요.',
  SUSPECTED_FORGERY:
    '증명서가 학교에서 발급한 것인지 확인하지 못했어요. 학교에서 직접 발급받은 증명서를 올려 주세요.',
  OTHER: '아래 설명을 확인하고 다시 신청해 주세요.',
};
