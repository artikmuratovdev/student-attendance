import { useEffect, useState } from 'react';

export const useTelegram = () => {
  const tg = window.Telegram?.WebApp;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!tg) return;
    tg.ready();
    tg.expand();
    document.documentElement.style.setProperty(
      '--tg-theme-bg-color', tg.themeParams?.bg_color || '#ffffff'
    );
    document.documentElement.style.setProperty(
      '--tg-theme-text-color', tg.themeParams?.text_color || '#1a1a1a'
    );
    setReady(true);
  }, [tg]);

  return {
    tg,
    ready,
    user:        tg?.initDataUnsafe?.user,
    initData:    tg?.initData || '',
    colorScheme: tg?.colorScheme || 'light',
    close:       () => tg?.close(),
    showAlert:   (msg) => tg?.showAlert(msg),
    haptic:      (type = 'light') => tg?.HapticFeedback?.impactOccurred(type),
  };
};
