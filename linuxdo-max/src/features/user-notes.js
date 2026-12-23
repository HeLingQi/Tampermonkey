import { ICONS, el, showToast } from '../core/dom.js';
import { getConfig, getUserNote, setUserNote } from '../core/storage.js';

export function openUserNoteModal(username, onSaved) {
  if (!username) return;
  const existing = document.getElementById('ldmax-note-modal');
  if (existing) existing.remove();

  const input = el('input', {
    type: 'text',
    className: 'ldmax-modal-input',
    placeholder: '输入仅本机可见的备注，留空则删除',
    value: getUserNote(username),
    maxLength: 60,
  });

  const close = () => backdrop.remove();
  const save = () => {
    setUserNote(username, input.value);
    showToast(input.value.trim() ? `已保存 @${username} 的备注` : `已清空 @${username} 的备注`, 'success');
    close();
    if (onSaved) onSaved();
    renderAllNotes();
  };

  const modal = el('div', { className: 'ldmax-modal ldmax-ignore-mutation' }, [
    el('div', { className: 'ldmax-modal-head' }, [
      el('div', { className: 'ldmax-modal-title', textContent: `备注 @${username}` }),
      el('button', {
        type: 'button',
        className: 'ldmax-icon-mini',
        innerHTML: ICONS.close,
        onClick: close,
      }),
    ]),
    input,
    el('div', { className: 'ldmax-modal-actions' }, [
      el('button', {
        type: 'button',
        className: 'ldmax-btn',
        textContent: '清空',
        onClick: () => {
          input.value = '';
          save();
        },
      }),
      el('button', {
        type: 'button',
        className: 'ldmax-btn',
        textContent: '取消',
        onClick: close,
      }),
      el('button', {
        type: 'button',
        className: 'ldmax-btn ldmax-btn-primary',
        textContent: '保存',
        onClick: save,
      }),
    ]),
  ]);

  const backdrop = el(
    'div',
    {
      id: 'ldmax-note-modal',
      className: 'ldmax-modal-backdrop ldmax-ignore-mutation',
      onClick: (e) => {
        if (e.target === backdrop) close();
      },
    },
    modal,
  );

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') close();
  });

  document.body.appendChild(backdrop);
  requestAnimationFrame(() => input.focus());
}

function getPostUsername(post) {
  const a = post.querySelector('.names a[data-user-card], .names .username a');
  if (a?.getAttribute('data-user-card')) return a.getAttribute('data-user-card');
  return a?.textContent?.trim() || '';
}

function renderAllNotes() {
  const enabled = getConfig().people.userNotesEnabled;
  const posts = document.querySelectorAll('.topic-post');

  for (const post of posts) {
    const names = post.querySelector('.topic-meta-data .names');
    if (!names) continue;
    const oldPill = names.querySelector('.ldmax-pill-note');
    const oldBtn = names.querySelector('.ldmax-note-btn');

    if (!enabled) {
      if (oldPill) oldPill.remove();
      if (oldBtn) oldBtn.remove();
      continue;
    }

    const username = getPostUsername(post);
    if (!username) continue;
    const note = getUserNote(username);

    if (note) {
      if (oldPill) {
        oldPill.textContent = note;
        oldPill.title = `备注：${note}（点击编辑）`;
      } else {
        names.appendChild(
          el('span', {
            className: 'ldmax-pill ldmax-pill-note ldmax-ignore-mutation',
            textContent: note,
            title: `备注：${note}（点击编辑）`,
            onClick: (e) => {
              e.stopPropagation();
              openUserNoteModal(username);
            },
          }),
        );
      }
      if (oldBtn) oldBtn.remove();
    } else {
      if (oldPill) oldPill.remove();
      if (!oldBtn) {
        names.appendChild(
          el('button', {
            type: 'button',
            className: 'ldmax-note-btn ldmax-ignore-mutation',
            title: `为 @${username} 添加备注`,
            innerHTML: ICONS.note,
            onClick: (e) => {
              e.stopPropagation();
              openUserNoteModal(username);
            },
          }),
        );
      }
    }
  }
}

export function initUserNotes() {
  renderAllNotes();
  return {
    refresh: renderAllNotes,
    onRoute: renderAllNotes,
    onDom: renderAllNotes,
  };
}
