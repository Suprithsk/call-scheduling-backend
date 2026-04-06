// Admin module types — expand as business logic is implemented in Phase 2

export interface CreateAdminDto {
  name: string;
  email: string;
  timezone?: string;
}

export interface UpdateAdminDto {
  name?: string;
  timezone?: string;
}

export interface AdminResponse {
  id: string;
  name: string;
  email: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}
