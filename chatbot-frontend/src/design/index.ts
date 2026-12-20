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
  primaryColor: '#1565A8',
  secondaryColor: '#1E3A8A',
  accentColor: '#D97706',
  density: 'comfortable',
  fontSize: 'base',
};
