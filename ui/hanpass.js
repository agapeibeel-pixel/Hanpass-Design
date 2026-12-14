// Only shared presentation code belongs here. This bundle is public on the landing page.
import '@seed-design/css/base.layered.css';
import { actionButton } from '@seed-design/css/recipes/action-button';
import { badge } from '@seed-design/css/recipes/badge';
import { chip } from '@seed-design/css/recipes/chip';
import { segmentedControl } from '@seed-design/css/recipes/segmented-control';

function style(el, classes) {
  el.classList.add(...classes.split(' '));
  return el;
}

export function actionStyle(el, variant = 'brandSolid', size = 'medium', layout = 'withText') {
  return style(el, actionButton({ variant, size, layout }));
}

export function badgeStyle(el, tone = 'brand') {
  const slots = badge({ tone, variant: 'weak' });
  return style(el, slots.root + ' hp-badge');
}

export function applyTheme(root = document) {
  for (const el of root.querySelectorAll('[data-action]'))
    actionStyle(el, el.dataset.action, el.dataset.size, el.dataset.layout);
  for (const el of root.querySelectorAll('[data-badge]')) badgeStyle(el, el.dataset.badge);
  const filters = chip({ variant: 'outlineWeak', size: 'medium' });
  for (const el of root.querySelectorAll('[data-filter]')) {
    style(el, filters.root);
    style(el.querySelector('span'), filters.label);
    const icon = el.querySelector('i');
    if (icon) style(icon, filters.prefixIcon);
  }
  const segment = segmentedControl();
  for (const group of root.querySelectorAll('[data-segments]')) {
    style(group, segment.root);
    for (const item of group.querySelectorAll('button')) style(item, segment.item);
  }
}
