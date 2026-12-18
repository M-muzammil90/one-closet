import brandBannerImg from '../assets/images/muzave_brand_banner_1797411020920.jpg';
import heroCampaignImg from '../assets/images/muzave_hero_campaign_1797411017684.jpg';
import hoodieOliveImg from '../assets/images/muzave_hoodie_olive_1797411018961.jpg';
import menEditorialImg from '../assets/images/muzave_men_editorial_1797411018525.jpg';
import shirtTrousersImg from '../assets/images/muzave_shirt_trousers_1797411019925.jpg';
import womenEditorialImg from '../assets/images/muzave_women_editorial_1797411020084.jpg';

export const STUDIO_ASSETS = {
  brandBanner: brandBannerImg,
  menEditorial: menEditorialImg,
  womenEditorial: womenEditorialImg,
  hoodieOlive: hoodieOliveImg,
  shirtTrousers: shirtTrousersImg,
  heroCampaign: heroCampaignImg,
} as const;

export const FOCAL_PRESET_CLASSES: Record<string, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

export const TONE_PRESET_CLASSES: Record<string, string> = {
  natural: '',
  muted: 'saturate-[0.9] contrast-[0.98]',
  warm: 'sepia-[0.08]',
  cool: 'saturate-[0.92]',
};

export const FOCAL_PRESET_OPTIONS = [
  { value: 'center', label: 'Center' },
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];

export const INITIAL_MEDIA_LIBRARY: any[] = [];
