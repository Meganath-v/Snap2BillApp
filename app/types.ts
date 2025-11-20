export interface InvoiceData {
  id?: string;
  userId: string;
  vendor: string;
  amount: string;
  date: string;
  timestamp?: number;
  imageUrl?: string;
  rawText?: string;
  confidence?: string;
  aiReasoning?: string;
  autoExtracted?: boolean;
}