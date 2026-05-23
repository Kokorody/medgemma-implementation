export type MessageRole = 'user' | 'ai' | 'system_triage' | 'system_info' | 'system_limit';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: Date;
  hasImage?: boolean;
  imageData?: string;
  imageMimeType?: string;
}

export interface PatientContext {
  name: string;
  age: number;
  isPregnant: boolean;
  lmp?: string;
  childCount?: number;
  historyOfCSection?: boolean;
  historyOfMiscarriage?: boolean;
  chiefComplaint: string;
  hasImage?: boolean;
  imageData?: string;
  imageMimeType?: string;
}

