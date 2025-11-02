export interface Bank {
  id: string;
  name: string;
  code: string;
  country: string;
  apiUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}