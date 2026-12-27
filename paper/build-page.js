/** The page that people see: node paper/build-page.js */
import { writeFileSync } from 'node:fs';
import { file, fill, kinds, levels, little, lost, PHOTOS, read13, slips, theo } from './parts.js';

writeFileSync('public/matches.json', JSON.stringify({ theo: PHOTOS.map((_, i) => [theo[2 * i].content, theo[2 * i + 1].content]), losses: Object.fromEntries(read13.map((l) => [l.key, l])), shop: file.said.slice(-2), levels }));
const page = fill('paper/page.html');
writeFileSync('public/paper.html', page);
console.log(`paper.html: ${page.length} characters, ${page.replace(/<(style|script|svg)[^]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length} words. slips ${slips} of ${lost(little).length}, kinds ${JSON.stringify(kinds)}`);
