export interface ScannedNoticeAnalysis {
  title: string;
  category: 'academic' | 'event' | 'facility' | 'advisory';
  department: string;
  summary: string;
  eventDate: string;
  location: string;
  body: string;
}

export interface CommunicationDraftResult {
  subject: string;
  body: string;
  suggestedActionItems: string[];
}
