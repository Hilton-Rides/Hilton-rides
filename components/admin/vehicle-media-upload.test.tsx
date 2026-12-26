/**
 * Vehicle Media Upload Components Tests
 * Tests for ImageUpload and VideoUpload components
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { ImageUpload } from "./image-upload";
import { VideoUpload } from "./video-upload";

// Mock next/image
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe("ImageUpload Component", () => {
  it("renders drag and drop zone", () => {
    const mockOnImagesChange = vi.fn();

    render(
      <ImageUpload
        onImagesChange={mockOnImagesChange}
        existingImages={[]}
        maxFiles={10}
      />,
    );

    expect(
      screen.getByText(/Drop images here or click to browse/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Browse Files/i)).toBeInTheDocument();
  });

  it("displays file type and size information", () => {
    const mockOnImagesChange = vi.fn();

    render(
      <ImageUpload
        onImagesChange={mockOnImagesChange}
        existingImages={[]}
        maxFiles={10}
      />,
    );

    expect(
      screen.getByText(
        /JPEG, PNG, WebP • Max 5MB per image • Up to 10 images/i,
      ),
    ).toBeInTheDocument();
  });

  it("displays existing images count", () => {
    const mockOnImagesChange = vi.fn();
    const existingImages = [
      {
        id: "1",
        vehicle_id: "v1",
        image_url: "https://example.com/image1.jpg",
        display_order: 0,
        is_primary: true,
        created_at: new Date().toISOString(),
      },
      {
        id: "2",
        vehicle_id: "v1",
        image_url: "https://example.com/image2.jpg",
        display_order: 1,
        is_primary: false,
        created_at: new Date().toISOString(),
      },
    ];

    render(
      <ImageUpload
        onImagesChange={mockOnImagesChange}
        existingImages={existingImages}
        maxFiles={10}
      />,
    );

    expect(screen.getByText(/Existing Images \(2\)/i)).toBeInTheDocument();
  });
});

describe("VideoUpload Component", () => {
  it("renders drag and drop zone", () => {
    const mockOnVideosChange = vi.fn();

    render(
      <VideoUpload
        onVideosChange={mockOnVideosChange}
        existingVideos={[]}
        maxFiles={5}
      />,
    );

    expect(
      screen.getByText(/Drop videos here or click to browse/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Browse Files/i)).toBeInTheDocument();
  });

  it("displays file type and size information", () => {
    const mockOnVideosChange = vi.fn();

    render(
      <VideoUpload
        onVideosChange={mockOnVideosChange}
        existingVideos={[]}
        maxFiles={5}
      />,
    );

    expect(
      screen.getByText(/MP4, WebM, MOV • Max 50MB per video • Up to 5 videos/i),
    ).toBeInTheDocument();
  });

  it("displays existing videos count", () => {
    const mockOnVideosChange = vi.fn();
    const existingVideos = [
      {
        id: "1",
        vehicle_id: "v1",
        video_url: "https://example.com/video1.mp4",
        thumbnail_url: null,
        display_order: 0,
        created_at: new Date().toISOString(),
      },
    ];

    render(
      <VideoUpload
        onVideosChange={mockOnVideosChange}
        existingVideos={existingVideos}
        maxFiles={5}
      />,
    );

    expect(screen.getByText(/Existing Videos \(1\)/i)).toBeInTheDocument();
  });
});
