import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';

function isValidHex(hex: string): boolean {
  return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(hex);
}

function normalizeHex(hex: string): string {
  hex = hex.trim();
  if (!hex.startsWith('#')) hex = '#' + hex;
  if (/^#[0-9A-Fa-f]{3}$/.test(hex)) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  return hex;
}

function hexToHSL(rawHex: string): string | null {
  const hex = normalizeHex(rawHex);
  if (!isValidHex(hex)) return null;

  const r = parseInt(hex.substring(1, 3), 16) / 255;
  const g = parseInt(hex.substring(3, 5), 16) / 255;
  const b = parseInt(hex.substring(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

const THEME_VARS = [
  '--background', '--foreground',
  '--card', '--card-foreground',
  '--popover', '--popover-foreground',
  '--primary', '--accent', '--secondary',
  '--border', '--input',
];

export function useDynamicTheme() {
  const theme = useAppStore(s => s.theme);

  const { data: themeConfig } = useQuery({
    queryKey: ['theme-config'],
    queryFn: async () => {
      const res = await fetch('/api/theme-config');
      if (!res.ok) return {};
      return res.json();
    },
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!themeConfig || Object.keys(themeConfig).length === 0) return;

    const root = document.documentElement;
    const isDark = theme === 'dark';

    const bgHex = themeConfig[isDark ? 'theme_dark_bg' : 'theme_light_bg'];
    const textHex = themeConfig[isDark ? 'theme_dark_text' : 'theme_light_text'];
    const cardHex = themeConfig[isDark ? 'theme_dark_card' : 'theme_light_card'];
    const accentHex = themeConfig[isDark ? 'theme_dark_accent' : 'theme_light_accent'];
    const borderHex = themeConfig[isDark ? 'theme_dark_border' : 'theme_light_border'];

    const bgHsl = bgHex ? hexToHSL(bgHex) : null;
    const textHsl = textHex ? hexToHSL(textHex) : null;
    const cardHsl = cardHex ? hexToHSL(cardHex) : null;
    const accentHsl = accentHex ? hexToHSL(accentHex) : null;
    const borderHsl = borderHex ? hexToHSL(borderHex) : null;

    if (bgHsl) {
      root.style.setProperty('--background', bgHsl);
    }

    if (textHsl) {
      root.style.setProperty('--foreground', textHsl);
      root.style.setProperty('--card-foreground', textHsl);
      root.style.setProperty('--popover-foreground', textHsl);
    }

    if (cardHsl) {
      root.style.setProperty('--card', cardHsl);
      root.style.setProperty('--popover', cardHsl);
    }

    if (accentHsl) {
      root.style.setProperty('--accent', accentHsl);
      root.style.setProperty('--primary', accentHsl);
      root.style.setProperty('--secondary', accentHsl);
    }

    if (borderHsl) {
      root.style.setProperty('--border', borderHsl);
      root.style.setProperty('--input', borderHsl);
    }

    return () => {
      THEME_VARS.forEach(v => root.style.removeProperty(v));
    };
  }, [themeConfig, theme]);
}
