import { ConfigProvider, theme as antdTheme } from 'antd';
import { Outlet, createSearchParams, usePrefersColor, useSearchParams } from 'dumi';
import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ThemeName } from '../common/ThemeSwitch';
import ThemeSwitch from '../common/ThemeSwitch';
import type { SiteContextProps } from '../slots/SiteContext';
import SiteContext from '../slots/SiteContext';

type Entries<T> = { [K in keyof T]: [K, T[K]] }[keyof T][];
type SiteState = Partial<Omit<SiteContextProps, 'updateSiteContext'>>;
const RESPONSIVE_MOBILE = 768;

const getAlgorithm = (themes: ThemeName[] = []) =>
  themes.map((theme) => {
    if (theme === 'dark') {
      return antdTheme.darkAlgorithm;
    }
    if (theme === 'compact') {
      return antdTheme.compactAlgorithm;
    }
    return antdTheme.defaultAlgorithm;
  });

const GlobalLayout: FC = () => {
  const [, , setPrefersColor] = usePrefersColor();

  const [{ theme, isMobile }, setSiteState] = useState<SiteState>({
    isMobile: false,
    theme: ['light']
  });
  const [searchParams, setSearchParams] = useSearchParams();

  const updateSiteConfig = useCallback(
    (props: SiteState) => {
      setSiteState((prev) => ({
        ...prev,
        ...props
      }));
      const oldSearchStr = searchParams.toString();

      let nextSearchParams: URLSearchParams = searchParams;
      (Object.entries(props) as Entries<SiteContextProps>).forEach(([key, value]) => {
        if (key === 'theme') {
          // @ts-ignore
          nextSearchParams = createSearchParams({
            ...nextSearchParams,
            theme: value.filter((t) => t !== 'light')
          });

          setPrefersColor(value.indexOf('dark') > -1 ? 'dark' : 'light');
        }
      });

      if (nextSearchParams.toString() !== oldSearchStr) {
        setSearchParams(nextSearchParams);
      }
    },
    [searchParams, setSearchParams, setPrefersColor]
  );

  const updateMobileMode = useCallback(() => {
    updateSiteConfig({
      isMobile: typeof window === 'undefined' ? false : window.innerWidth < RESPONSIVE_MOBILE
    });
  }, [updateSiteConfig]);

  useEffect(() => {
    const _theme = searchParams.getAll('theme') as ThemeName[];

    if (_theme.length === 0) {
      const prefersDark =
        typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
      setSiteState((prev) => ({
        ...prev,
        theme: prefersDark ? ['dark'] : ['light']
      }));
      setPrefersColor(prefersDark ? 'dark' : 'light');
    } else {
      setSiteState((prev) => ({
        ...prev,
        theme: _theme
      }));
    }

    let mq: MediaQueryList | null = null;
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      if (!searchParams.has('theme')) {
        const newTheme: ThemeName[] = e.matches ? ['dark'] : ['light'];
        setSiteState((prev) => ({ ...prev, theme: newTheme }));
        setPrefersColor(e.matches ? 'dark' : 'light');
      }
    };

    if (typeof window !== 'undefined') {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', handleSystemThemeChange);
      window.addEventListener('resize', updateMobileMode);
    }

    updateMobileMode();

    return () => {
      if (typeof window !== 'undefined') {
        mq?.removeEventListener('change', handleSystemThemeChange);
        window.removeEventListener('resize', updateMobileMode);
      }
    };
  }, [searchParams, updateMobileMode, setPrefersColor]);

  const siteContextValue = useMemo(
    () => ({
      isMobile: isMobile!,
      theme: theme!,
      updateSiteConfig
    }),
    [isMobile, theme, updateSiteConfig]
  );

  return (
    <SiteContext.Provider value={siteContextValue}>
      <ConfigProvider
        theme={{
          algorithm: getAlgorithm(theme)
        }}
      >
        <Outlet />
        <ThemeSwitch
          value={theme}
          onChange={(nextTheme) => updateSiteConfig({ theme: nextTheme })}
        />
      </ConfigProvider>
    </SiteContext.Provider>
  );
};

export default GlobalLayout;
