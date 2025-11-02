export interface CreateBankDto {
  name: string;
  code: string;
  country: string;
  apiUrl?: string;
  isActive?: boolean;
}

export interface UpdateBankDto {
  name?: string;
  country?: string;
  apiUrl?: string;
  isActive?: boolean;
}