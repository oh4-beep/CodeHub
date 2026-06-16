import type { IncomingMessage } from 'http';
import https from 'https';

export async function searchWeb(query: string): Promise<string> {
  return new Promise((resolve) => {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const req = https.get(
      url,
      { headers: { 'User-Agent': 'CodeHub/2.0' } },
      (res: IncomingMessage) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          const snippets: string[] = [];
          const re = /<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
          let m;
          while ((m = re.exec(data)) !== null && snippets.length < 4) {
            snippets.push(m[1].replace(/<[^>]+>/g, '').trim());
          }
          resolve(snippets.join('\n') || `No results for: ${query}`);
        });
      }
    );
    req.on('error', () => resolve(`Search failed for: ${query}`));
    req.setTimeout(8000, () => {
      req.destroy();
      resolve('');
    });
  });
}
