export interface FeedbackMessage {
  id: string;
  senderName: string;
  senderPhone?: string;
  senderEmail?: string;
  subject: string; // e.g. "עדכון פרטי חתונה", "הודעת ביטול", "הערה כללית"
  content: string;
  createdAt: string;
  isRead: boolean;
  replyText?: string;
  replySentAt?: string;
  replyDraftText?: string;
  replyRequestId?: string;
}
