/**
 * API and Server Action response types
 * Requirements: 32.6, 32.7, 32.9
 */

// Generic API response wrapper
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Server Action result type
export type ActionResult<T = unknown> =
  | { success: true; data: T; error?: never }
  | { success: false; error: string; data?: never };

// Paginated response
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalPages: number;
    totalCount: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}

// Sort options
export interface SortOptions {
  field: string;
  direction: "asc" | "desc";
}

// Filter options
export interface FilterOptions {
  [key: string]: string | number | boolean | undefined;
}

// Query options for data fetching
export interface QueryOptions {
  page?: number;
  pageSize?: number;
  sort?: SortOptions;
  filters?: FilterOptions;
}

// File upload response
export interface FileUploadResponse {
  success: boolean;
  url?: string;
  path?: string;
  error?: string;
}

// Validation error
export interface ValidationError {
  field: string;
  message: string;
}

// Form submission result
export interface FormResult<T = unknown> {
  success: boolean;
  data?: T;
  errors?: ValidationError[];
  message?: string;
}
