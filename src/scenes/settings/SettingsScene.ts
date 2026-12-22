import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import type { Settings } from '../../core/save';
import { LOCALES, MESSAGES } from '../../i18n';
import { screenHeader, slider, toggle } from '../../ui/components';
import { toast } from '../../ui/dialog';
import { h } from '../../ui/dom';
import { offlineStatus, type OfflineStatus } from '../../services/offline/offlineStatus';
import { devMenu } from './devMenu';

const DEV_UNLOCK_TAPS = 7;
const DEVICE_LANGUAGE = '';
/** Survives leaving the screen, not an app restart. */
let devUnlocked = false;

export function createSettingsScene(ctx: AppContext): Scene {
  const { t } = ctx;
  const body = h('div', { className: 'screen-body' });

  const setSetting = (change: Partial<Settings>): void => {
    ctx.update((save) => ({ ...save, settings: { ...save.settings, ...change } }));
  };

  /** Turning reminders on asks the phone first; a refusal leaves the switch off. */
  const setReminders = async (value: boolean): Promise<void> => {
    const allowed = value ? await ctx.services.notifications.requestPermission() : false;
    setSetting({ reminders: allowed });
    ctx.update((save) => ({ ...save, remindersAsked: true }));
    if (value && !allowed) render();
  };

  // Whether the game opens without a connection here, and the ad consent choices that
  // privacy law (GDPR and the like) requires the player to be able to change.
  let offline: OfflineStatus | null = null;
  const { adPrivacy } = ctx.services;
  const offlinePanel = (): HTMLElement => {
    const status = offline ?? 'preparing';
    const note = h('small', {
      text: t(`settings.offline.${status}`),
      attrs: { 'data-testid': 'offline-status', 'data-status': status },
    });
    const panel = h(
      'section',
      { className: 'panel list offline-panel' },
      h(
        'div',
        { className: 'setting' },
        h('span', { className: 'text' }, h('span', { text: t('settings.offline') }), note),
      ),
    );
    if (adPrivacy?.optionsRequired()) {
      panel.append(
        h(
          'div',
          { className: 'setting' },
          h('span', { text: t('settings.adPrivacy') }),
          h('button', {
            className: 'btn btn-small',
            text: t('settings.adPrivacy.open'),
            attrs: { type: 'button', 'data-testid': 'ad-privacy' },
            on: { click: () => void adPrivacy.showOptions().then(() => render()) },
          }),
        ),
      );
    }
    return panel;
  };
  void offlineStatus().then((status) => {
    offline = status;
    render();
  });
  const stopPrivacyWatch = adPrivacy?.onChange(() => render()) ?? (() => undefined);

  const render = (): void => {
    const { settings } = ctx.save;
    const language = h('select', {
      className: 'select',
      attrs: { 'aria-label': t('settings.language'), 'data-testid': 'language' },
    });
    language.append(
      h('option', { text: t('settings.languageAuto'), attrs: { value: DEVICE_LANGUAGE } }),
    );
    for (const locale of LOCALES) {
      language.append(
        h('option', { text: MESSAGES[locale]['language.name'], attrs: { value: locale } }),
      );
    }
    language.value = settings.language ?? DEVICE_LANGUAGE;
    language.addEventListener('change', () => {
      setSetting({ language: language.value === DEVICE_LANGUAGE ? null : language.value });
      ctx.refresh();
    });

    let taps = 0;
    const version = h('button', {
      className: 'version',
      attrs: { type: 'button', 'data-testid': 'version' },
      text: t('settings.version', { v: __APP_VERSION__ }),
      on: {
        click: () => {
          // The phone build has no developer menu to unlock.
          if (__NATIVE__ || devUnlocked) return;
          taps++;
          if (taps < DEV_UNLOCK_TAPS) return;
          devUnlocked = true;
          toast(ctx.root, t('dev.unlocked'));
          render();
        },
      },
    });

    body.replaceChildren(
      h(
        'section',
        { className: 'panel list' },
        toggle(
          t('settings.sound'),
          settings.sound,
          (value) => {
            setSetting({ sound: value });
            ctx.services.audio.setEnabled(value);
            ctx.feedback('button');
          },
          undefined,
          'setting-sound',
        ),
        slider(
          t('settings.soundVolume'),
          settings.soundVolume,
          {
            onInput: (value) => ctx.services.audio.setVolume(value),
            onChange: (value) => {
              setSetting({ soundVolume: value });
              ctx.feedback('button');
            },
          },
          'setting-sound-volume',
        ),
        toggle(
          t('settings.music'),
          settings.music,
          (value) => {
            setSetting({ music: value });
            ctx.services.music.setEnabled(value);
          },
          t('settings.music.desc'),
          'setting-music',
        ),
        slider(
          t('settings.musicVolume'),
          settings.musicVolume,
          {
            onInput: (value) => ctx.services.music.setVolume(value),
            onChange: (value) => setSetting({ musicVolume: value }),
          },
          'setting-music-volume',
        ),
        toggle(
          t('settings.shake'),
          settings.shake,
          (value) => setSetting({ shake: value }),
          t('settings.shake.desc'),
          'setting-shake',
        ),
        toggle(
          t('settings.haptics'),
          settings.haptics,
          (value) => {
            setSetting({ haptics: value });
            ctx.services.haptics.setEnabled(value);
            ctx.services.haptics.fire('light');
          },
          undefined,
          'setting-haptics',
        ),
        toggle(
          t('settings.colorblind'),
          settings.colorblind,
          (value) => setSetting({ colorblind: value }),
          t('settings.colorblind.desc'),
          'setting-colorblind',
        ),
        toggle(
          t('settings.skyClock'),
          settings.skyClock,
          (value) => setSetting({ skyClock: value }),
          t('settings.skyClock.desc'),
          'setting-sky-clock',
        ),
        ...(ctx.services.notifications.available
          ? [
              toggle(
                t('settings.reminders'),
                settings.reminders,
                (value) => void setReminders(value),
                t('settings.reminders.desc'),
                'setting-reminders',
              ),
            ]
          : []),
        h('label', { className: 'setting' }, h('span', { text: t('settings.language') }), language),
      ),
      offlinePanel(),
      ...(!__NATIVE__ && devUnlocked ? [devMenu(ctx, render)] : []),
      version,
    );
  };
  render();

  const element = h(
    'main',
    { className: 'screen' },
    screenHeader(t('settings.title'), () => ctx.navigate({ name: 'home' }), t('common.back')),
    body,
  );
  return { element, destroy: stopPrivacyWatch };
}
