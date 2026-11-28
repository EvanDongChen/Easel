export interface SizePreset {
  id: string
  label: string
  group: string
  width: number
  height: number
  unit?: string
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig-post', label: 'Instagram Post (4:5)', group: 'Social media', width: 1080, height: 1350 },
  { id: 'ig-square', label: 'Instagram Post (Square)', group: 'Social media', width: 1080, height: 1080 },
  { id: 'story', label: 'Story', group: 'Social media', width: 1080, height: 1920 },
  { id: 'fb-post', label: 'Facebook Post', group: 'Social media', width: 1200, height: 630 },
  { id: 'yt-thumb', label: 'YouTube Thumbnail', group: 'Video', width: 1280, height: 720 },
  { id: 'yt-banner', label: 'YouTube Banner', group: 'Video', width: 2560, height: 1440 },
  { id: 'presentation', label: 'Presentation (16:9)', group: 'Presentations', width: 1920, height: 1080 },
  { id: 'poster', label: 'Poster (18 × 24 in)', group: 'Print', width: 1728, height: 2304 },
  { id: 'flyer', label: 'Flyer (Letter)', group: 'Print', width: 816, height: 1056 },
  { id: 'a4', label: 'A4 Document', group: 'Print', width: 794, height: 1123 },
  { id: 'logo', label: 'Logo', group: 'Branding', width: 500, height: 500 },
  { id: 'card', label: 'Business Card', group: 'Print', width: 1050, height: 600 },
  { id: 'desktop', label: 'Desktop Wallpaper', group: 'Other', width: 1920, height: 1080 },
  { id: 'phone', label: 'Phone Wallpaper', group: 'Other', width: 1080, height: 2340 },
]
