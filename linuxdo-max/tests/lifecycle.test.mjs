import { describe, expect, test } from 'bun:test';
import { extractPreloadedCurrentUser, isListPage, isTopicPage, parseTopicUrl } from '../src/core/lifecycle.js';

describe('lifecycle', () => {
  test('parseTopicUrl 覆盖常见 Linux.do URL 变体', () => {
    expect(parseTopicUrl('/t/topic/12345')).toEqual({ topicId: '12345', postNumber: null });
    expect(parseTopicUrl('/t/some-slug-title/67890/15')).toEqual({
      topicId: '67890',
      postNumber: 15,
    });
    expect(parseTopicUrl('https://linux.do/t/999/3?u=foo#bar')).toEqual({
      topicId: '999',
      postNumber: 3,
    });
    expect(parseTopicUrl('/latest')).toBeNull();
    expect(parseTopicUrl('/u/alice/summary')).toBeNull();
  });

  test('页面类型判断', () => {
    expect(isTopicPage('/t/hello/123')).toBe(true);
    expect(isListPage('/t/hello/123')).toBe(false);
    expect(isListPage('/')).toBe(true);
    expect(isListPage('/latest')).toBe(true);
    expect(isListPage('/c/develop/4')).toBe(true);
  });

  test('extractPreloadedCurrentUser 解析双重 JSON、对象形式及空/损坏输入', () => {
    const doubleJson = JSON.stringify({
      currentUser: JSON.stringify({
        username: 'NingLee',
        avatar_template: '/user_avatar/linux.do/ninglee/{size}/1_2.png',
        trust_level: 3,
      }),
    });
    expect(extractPreloadedCurrentUser(doubleJson)).toEqual({
      username: 'NingLee',
      avatarTemplate: '/user_avatar/linux.do/ninglee/{size}/1_2.png',
      trustLevel: 3,
    });

    const objJson = JSON.stringify({
      currentUser: { username: 'Alice', trust_level: 2 },
    });
    expect(extractPreloadedCurrentUser(objJson)).toEqual({
      username: 'Alice',
      avatarTemplate: '',
      trustLevel: 2,
    });

    expect(extractPreloadedCurrentUser(JSON.stringify({ site: {} }))).toBeNull();
    expect(extractPreloadedCurrentUser('{bad-json')).toBeNull();
    expect(extractPreloadedCurrentUser('')).toBeNull();
  });
});
