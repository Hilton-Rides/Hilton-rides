/**
 * Storage Utilities Tests
 *
 * Tests for vehicle image upload functionality
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  uploadVehicleImage,
  uploadVehicleImages,
  deleteVehicleImage,
  deleteVehicleImages,
  getVehicleImageUrl,
} from "./storage";

// Create mock functions at module level
const mockUpload = vi.fn();
const mockRemove = vi.fn();
const mockGetPublicUrl = vi.fn();
const mockListBuckets = vi.fn();
const mockCreateBucket = vi.fn();

const mockStorageFrom = vi.fn(() => ({
  upload: mockUpload,
  remove: mockRemove,
  getPublicUrl: mockGetPublicUrl,
}));

// Mock Supabase client
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() => ({
    storage: {
      from: mockStorageFrom,
      listBuckets: mockListBuckets,
      createBucket: mockCreateBucket,
    },
  })),
}));

describe("Storage Utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Set default mock implementations
    mockUpload.mockResolvedValue({
      data: { path: "vehicle-123/123456-image.jpg" },
      error: null,
    });

    mockGetPublicUrl.mockReturnValue({
      data: { publicUrl: "https://example.com/image.jpg" },
    });

    mockRemove.mockResolvedValue({
      data: null,
      error: null,
    });

    mockListBuckets.mockResolvedValue({
      data: [{ name: "vehicle-images" }],
      error: null,
    });
  });

  describe("uploadVehicleImage", () => {
    it("should reject files that are too large", async () => {
      const largeFile = new File(
        [new ArrayBuffer(6 * 1024 * 1024)], // 6MB
        "large.jpg",
        { type: "image/jpeg" },
      );

      const result = await uploadVehicleImage("vehicle-123", largeFile);

      expect(result).toHaveProperty("error");
      expect((result as any).error).toContain("exceeds");
    });

    it("should reject invalid file types", async () => {
      const invalidFile = new File(["content"], "file.txt", {
        type: "text/plain",
      });

      const result = await uploadVehicleImage("vehicle-123", invalidFile);

      expect(result).toHaveProperty("error");
      expect((result as any).error).toContain("Invalid file type");
    });

    it("should accept valid image files", async () => {
      const validFile = new File(["content"], "image.jpg", {
        type: "image/jpeg",
      });

      const result = await uploadVehicleImage("vehicle-123", validFile);

      expect(result).toHaveProperty("url");
      expect(result).toHaveProperty("path");
      expect(mockUpload).toHaveBeenCalled();
      expect(mockGetPublicUrl).toHaveBeenCalled();
    });
  });

  describe("uploadVehicleImages", () => {
    it("should upload multiple images", async () => {
      const files = [
        new File(["content1"], "image1.jpg", { type: "image/jpeg" }),
        new File(["content2"], "image2.jpg", { type: "image/jpeg" }),
      ];

      const results = await uploadVehicleImages("vehicle-123", files);

      expect(results).toHaveLength(2);
      expect(results[0]).toHaveProperty("url");
      expect(results[1]).toHaveProperty("url");
      expect(mockUpload).toHaveBeenCalledTimes(2);
    });
  });

  describe("deleteVehicleImage", () => {
    it("should delete an image successfully", async () => {
      mockRemove.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await deleteVehicleImage("vehicle-123/image.jpg");

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(mockRemove).toHaveBeenCalledWith(["vehicle-123/image.jpg"]);
    });

    it("should handle delete errors", async () => {
      mockRemove.mockResolvedValue({
        data: null,
        error: { message: "Delete failed" },
      });

      const result = await deleteVehicleImage("vehicle-123/image.jpg");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Delete failed");
    });
  });

  describe("deleteVehicleImages", () => {
    it("should delete multiple images", async () => {
      mockRemove.mockResolvedValue({
        data: null,
        error: null,
      });

      const paths = ["vehicle-123/image1.jpg", "vehicle-123/image2.jpg"];
      const result = await deleteVehicleImages(paths);

      expect(result.success).toBe(true);
      expect(mockRemove).toHaveBeenCalledWith(paths);
    });
  });

  describe("getVehicleImageUrl", () => {
    it("should return public URL for an image", async () => {
      mockGetPublicUrl.mockReturnValue({
        data: { publicUrl: "https://example.com/image.jpg" },
      });

      const url = await getVehicleImageUrl("vehicle-123/image.jpg");

      expect(url).toBe("https://example.com/image.jpg");
      expect(mockGetPublicUrl).toHaveBeenCalledWith("vehicle-123/image.jpg");
    });
  });
});
