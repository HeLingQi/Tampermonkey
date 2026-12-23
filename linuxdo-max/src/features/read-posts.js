import { parseTopicUrl } from '../core/lifecycle.js';
import { getConfig, getReadPosts, markPostRead } from '../core/storage.js';

let readSet = new Set();

function reloadReadSet() {
  readSet = new Set(getReadPosts());
}

function recordCurrentIfVisible() {
  if (!getConfig().reading.readPosts) return;
  if (document.visibilityState !== 'visible') return;
  const parsed = parseTopicUrl(location.pathname);
  if (!parsed) return;
  markPostRead(parsed.topicId);
  readSet.add(parsed.topicId);
}

function applyReadMarks() {
  const enabled = getConfig().reading.readPosts;
  const rows = document.querySelectorAll('tr.topic-list-item');
  for (const row of rows) {
    if (!enabled) {
      row.classList.remove('ldmax-read');
      continue;
    }
    let tid = row.getAttribute('data-topic-id');
    if (!tid) {
      const link = row.querySelector('a.title[href], a.raw-topic-link[href]');
      const parsed = link ? parseTopicUrl(link.getAttribute('href')) : null;
      tid = parsed?.topicId || '';
    }
    if (tid && readSet.has(String(tid))) {
      row.classList.add('ldmax-read');
    } else {
      row.classList.remove('ldmax-read');
    }
  }
}

export function initReadPosts() {
  reloadReadSet();
  recordCurrentIfVisible();
  applyReadMarks();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      recordCurrentIfVisible();
    }
  });

  return {
    refresh() {
      reloadReadSet();
      recordCurrentIfVisible();
      applyReadMarks();
    },
    onRoute() {
      recordCurrentIfVisible();
      applyReadMarks();
    },
    onDom() {
      applyReadMarks();
    },
  };
}
