-- Migration: Create vehicle_videos table and storage bucket
-- Requirements: 10.4, 10.6, 10.12

-- ============================================================================
-- VEHICLE_VIDEOS TABLE
-- ============================================================================
CREATE TABLE vehicle_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicle_videos_vehicle_id ON vehicle_videos(vehicle_id);
CREATE INDEX idx_vehicle_videos_display_order ON vehicle_videos(vehicle_id, display_order);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on vehicle_videos table
ALTER TABLE vehicle_videos ENABLE ROW LEVEL SECURITY;

-- Everyone can view vehicle videos
CREATE POLICY "Anyone can view vehicle videos"
  ON vehicle_videos FOR SELECT
  USING (TRUE);

-- Admins can manage vehicle videos
CREATE POLICY "Admins can manage vehicle videos"
  ON vehicle_videos FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================================================
-- STORAGE BUCKET FOR VEHICLE VIDEOS
-- ============================================================================

-- Create storage bucket for vehicle videos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vehicle-videos',
  'vehicle-videos',
  true,
  52428800, -- 50MB in bytes
  ARRAY['video/mp4', 'video/webm', 'video/quicktime']
)
ON CONFLICT (id) DO NOTHING;

-- Set up storage policies for vehicle videos bucket

-- Allow public read access to vehicle videos
CREATE POLICY "Public read access for vehicle videos"
ON storage.objects FOR SELECT
USING (bucket_id = 'vehicle-videos');

-- Allow authenticated users to upload vehicle videos
CREATE POLICY "Authenticated users can upload vehicle videos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'vehicle-videos'
  AND auth.role() = 'authenticated'
);

-- Allow admins to delete vehicle videos
CREATE POLICY "Admins can delete vehicle videos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'vehicle-videos'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Allow admins to update vehicle videos
CREATE POLICY "Admins can update vehicle videos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'vehicle-videos'
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);
