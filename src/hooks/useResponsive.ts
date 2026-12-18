import { useMediaQuery, useTheme } from '@mui/material';

/** Mobile < 768px, tablet 768–1023px, desktop ≥ 1024px */
export const useResponsive = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'), { noSsr: true });
  return { isMobile, isTablet: !isMobile && !isDesktop, isDesktop };
};
