import type { Translate } from '../i18n';
import { h } from './dom';
import { icon, type IconName } from './icons';

export type ButtonTone = 'primary' | 'secondary' | 'cobalt' | 'gold' | 'quiet';

export interface ButtonOptions {
  readonly tone?: ButtonTone;
  readonly icon?: IconName;
  readonly sub?: string;
  readonly wide?: boolean;
  readonly small?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly testId?: string;
}

export function button(
  label: string,
  onClick: () => void,
  options: ButtonOptions = {},
): HTMLButtonElement {
  const classes = ['btn'];
  if (options.tone && options.tone !== 'quiet') classes.push(`btn-${options.tone}`);
  if (options.wide) classes.push('btn-wide');
  if (options.small) classes.push('btn-small');
  if (options.sub) classes.push('btn-stack');
  if (options.className) classes.push(options.className);
  const element = h('button', {
    className: classes.join(' '),
    attrs: { type: 'button', disabled: options.disabled, 'data-testid': options.testId },
    on: { click: onClick },
  });
  if (options.icon) element.insertAdjacentHTML('beforeend', icon(options.icon));
  element.append(h('span', { text: label }));
  if (options.sub) element.append(h('span', { className: 'sub', text: options.sub }));
  return element;
}

export function iconButton(
  name: IconName,
  label: string,
  onClick: () => void,
  testId?: string,
): HTMLButtonElement {
  return h('button', {
    className: 'icon-btn',
    html: icon(name),
    attrs: { type: 'button', 'aria-label': label, title: label, 'data-testid': testId },
    on: { click: onClick },
  });
}

export function coinBadge(t: Translate, coins: number): HTMLElement {
  const badge = h('div', {
    className: 'coin-badge',
    attrs: { 'aria-label': `${t('a11y.coins')}: ${coins}`, 'data-testid': 'coins' },
  });
  badge.insertAdjacentHTML('beforeend', icon('coin'));
  badge.append(h('span', { text: String(coins) }));
  return badge;
}

export function updateCoinBadge(badge: HTMLElement, coins: number): void {
  const label = badge.querySelector('span');
  if (!label || label.textContent === String(coins)) return;
  label.textContent = String(coins);
  badge.classList.remove('bump');
  void badge.offsetWidth;
  badge.classList.add('bump');
}

export function toggle(
  label: string,
  checked: boolean,
  onChange: (value: boolean) => void,
  description?: string,
  testId?: string,
): HTMLElement {
  const control = h('button', {
    className: 'switch',
    attrs: {
      type: 'button',
      role: 'switch',
      'aria-checked': String(checked),
      'aria-label': label,
      'data-testid': testId,
    },
  });
  control.addEventListener('click', () => {
    const next = control.getAttribute('aria-checked') !== 'true';
    control.setAttribute('aria-checked', String(next));
    onChange(next);
  });
  return h(
    'div',
    { className: 'setting' },
    h(
      'div',
      { className: 'text' },
      h('span', { text: label }),
      description ? h('small', { text: description }) : null,
    ),
    control,
  );
}

export function screenHeader(
  title: string,
  onBack: () => void,
  backLabel: string,
  trailing?: HTMLElement,
): HTMLElement {
  return h(
    'header',
    { className: 'screen-header' },
    iconButton('back', backLabel, onBack, 'back'),
    h('h1', { text: title }),
    trailing ?? h('div', { style: { width: '46px' } }),
  );
}

export function shake(element: HTMLElement): void {
  element.classList.remove('shake');
  void element.offsetWidth;
  element.classList.add('shake');
}
