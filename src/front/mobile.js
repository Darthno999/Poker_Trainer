import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export async function setupMobile(pauseMenu) {
  if (!Capacitor.isNativePlatform()) return;

  await App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) pauseMenu.pause();
  });

  if (Capacitor.getPlatform() === 'android') {
    await App.addListener('backButton', () => {
      // Reuse the game's Escape handlers, including the range chart that
      // captures Escape before it reaches the pause menu underneath.
      const guest = document.querySelector('.auth-guest');
      if (guest) {
        guest.click();
      } else if (document.querySelector('.game-menu-btn.visible, .ranges, .stats') ||
                 document.querySelector('.overlay-backdrop')?.getClientRects().length) {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      } else {
        App.minimizeApp();
      }
    });
  }
}
