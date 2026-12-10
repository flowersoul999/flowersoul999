import { readFile, writeFile } from 'node:fs/promises';

const start = '<!-- BLOG-POST-LIST:START -->';
const end = '<!-- BLOG-POST-LIST:END -->';
const response = await fetch('https://jojocode.cn/rss.xml', { signal: AbortSignal.timeout(20000) });
if (!response.ok) throw new Error('博客订阅读取失败：' + response.status);
const xml = await response.text();
function decode(value) {
  return value.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (all, key) => {
      const chars = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
      if (key[0] !== '#') return chars[key.toLowerCase()] ?? all;
      const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    });
}
const posts = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)].slice(0,5).map(([,item]) => {
  const tag = name => decode(item.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>'))?.[1]?.trim() ?? '');
  const title = tag('title').replace(/[\r\n]+/g, ' ').replace(/[&<>]/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[x])).replace(/[\\[\]*_`]/g, x => '\\' + x);
  const url = new URL(tag('link'));
  if (url.protocol !== 'https:' || url.hostname !== 'jojocode.cn') throw new Error('文章地址不属于博客');
  const date = new Date(tag('pubDate'));
  if (!title || Number.isNaN(date.getTime())) throw new Error('文章信息不完整');
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Shanghai', year:'numeric',month:'2-digit',day:'2-digit' }).format(date);
  return '- [' + title + '](<' + url.href + '>) · ' + day;
});
if (!posts.length) throw new Error('订阅没有文章，保留原列表');
const readme = await readFile('README.md','utf8');
const first = readme.indexOf(start), last = readme.indexOf(end);
if (first < 0 || last < first || readme.indexOf(start,first+start.length) !== -1 || readme.indexOf(end,last+end.length) !== -1) throw new Error('文章标记缺失或重复');
const next = readme.slice(0, first+start.length) + '\n' + posts.join('\n') + '\n' + readme.slice(last);
await writeFile('README.md', next);
console.log('已更新 ' + posts.length + ' 篇博客文章');
