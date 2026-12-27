import { icon } from './icons.js';

export const $ = selector => document.querySelector(selector);
export function el(tag, className, ...content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content.filter(child => child !== undefined && child !== null));
  return node;
}
export function button(action, label, glyph, cls = 'btn') {
  const b = el('button', cls);
  b.type = 'button';
  b.dataset.action = action;
  if (glyph) b.append(icon(glyph));
  if (label) b.append(label);
  return b;
}
export function glyphButton(action, label, glyph) {
  const b = button(action, '', glyph, 'icon');
  b.title = label;
  b.setAttribute('aria-label', label);
  return b;
}
export function checkbox(label, value) {
  const input = el('input');
  input.type = 'checkbox';
  input.value = value;
  input.setAttribute('aria-label', label);
  return input;
}
export function external(url, label, cls = 'link') {
  const link = el('a', cls, label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
export function avatar(person) {
  const wrap = el('span', 'avatar', Array.from(person.name)[0] || 'B');
  if (person.face) {
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = person.face;
    wrap.append(img);
  }
  return wrap;
}
export function clipped(text, className = '') {
  const span = el('span', 'clip ' + className, text);
  span.title = text;
  return span;
}
let timer;
export function toast(text) {
  clearTimeout(timer);
  const node = $('#toast');
  node.textContent = text;
  node.hidden = false;
  timer = setTimeout(() => { node.hidden = true; }, 3500);
}

export const dialog = $('#modal');
export function showDialog(title, body, { submit, danger, onSubmit, cancel = '取消', busy = false } = {}) {
  const heading = el('h2', '', title);
  heading.id = 'dialog-title';
  const header = el('header', '', heading);
  const footer = el('footer');
  if (!busy) {
    const close = glyphButton('cancel', '关闭', 'close');
    close.onclick = () => dialog.close();
    header.append(close);
    const dismiss = button('cancel', submit ? cancel : '知道了', null, submit ? 'btn' : 'btn primary');
    dismiss.onclick = () => dialog.close();
    footer.append(dismiss);
  }
  const message = el('div', 'dialog-error');
  message.setAttribute('role', 'alert');
  if (submit) {
    const confirm = button('confirm', submit, null, danger ? 'btn danger' : 'btn primary');
    confirm.onclick = async () => {
      if (confirm.disabled) return;
      confirm.disabled = true;
      try {
        await onSubmit(message);
      } catch (error) {
        message.textContent = error.message || '操作失败，请稍后重试。';
      } finally {
        confirm.disabled = false;
      }
    };
    footer.append(confirm);
  }
  dialog.oncancel = busy ? event => event.preventDefault() : null;
  dialog.replaceChildren(header, el('div', 'dialog-body', body, message), footer);
  if (!dialog.open) dialog.showModal();
  return footer;
}
