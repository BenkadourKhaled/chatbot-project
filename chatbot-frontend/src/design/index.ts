import tokensCss from './tokens.css?raw';

export const designTokens = tokensCss;

export type ThemeConfig = {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  density: 'compact' | 'comfortable' | 'tablet';
  fontSize: 'sm' | 'base' | 'lg';
};

export const defaultTheme: ThemeConfig = {
  primaryColor: '#0F766E',
  secondaryColor: '#4338CA',
  accentColor: '#D97706',
  density: 'comfortable',
  fontSize: 'base',
};
