/**
 * Supabase Mock Helper
 * Provides utilities for mocking Supabase client in tests
 */

import { vi } from "vitest";

export function createMockSupabaseClient() {
  const mockFrom = vi.fn();
  const mockSelect = vi.fn();
  const mockInsert = vi.fn();
  const mockUpdate = vi.fn();
  const mockDelete = vi.fn();
  const mockEq = vi.fn();
  const mockSingle = vi.fn();
  const mockUpload = vi.fn();
  const mockRemove = vi.fn();
  const mockGetPublicUrl = vi.fn();

  // Chain methods
  mockFrom.mockReturnValue({
    select: mockSelect,
    insert: mockInsert,
    update: mockUpdate,
    delete: mockDelete,
    upload: mockUpload,
    remove: mockRemove,
    getPublicUrl: mockGetPublicUrl,
  });

  mockSelect.mockReturnValue({
    eq: mockEq,
    single: mockSingle,
  });

  mockInsert.mockReturnValue({
    select: mockSelect,
    single: mockSingle,
  });

  mockUpdate.mockReturnValue({
    eq: mockEq,
    select: mockSelect,
    single: mockSingle,
  });

  mockDelete.mockReturnValue({
    eq: mockEq,
  });

  mockEq.mockReturnValue({
    eq: mockEq,
    single: mockSingle,
    select: mockSelect,
  });

  mockSingle.mockResolvedValue({
    data: null,
    error: null,
  });

  mockUpload.mockResolvedValue({
    data: { path: "test-path" },
    error: null,
  });

  mockRemove.mockResolvedValue({
    data: null,
    error: null,
  });

  mockGetPublicUrl.mockReturnValue({
    data: { publicUrl: "https://example.com/test.jpg" },
  });

  const mockClient = {
    from: mockFrom,
    storage: {
      from: vi.fn(() => ({
        upload: mockUpload,
        remove: mockRemove,
        getPublicUrl: mockGetPublicUrl,
      })),
      listBuckets: vi.fn().mockResolvedValue({ data: [], error: null }),
      createBucket: vi.fn().mockResolvedValue({ data: null, error: null }),
    },
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: "test-user-id", email: "test@example.com" } },
        error: null,
      }),
      signUp: vi.fn().mockResolvedValue({
        data: { user: { id: "test-user-id" }, session: {} },
        error: null,
      }),
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: { id: "test-user-id" }, session: {} },
        error: null,
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  };

  return {
    mockClient,
    mockFrom,
    mockSelect,
    mockInsert,
    mockUpdate,
    mockDelete,
    mockEq,
    mockSingle,
    mockUpload,
    mockRemove,
    mockGetPublicUrl,
  };
}
