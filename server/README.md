# Server pro klíč ke Claude

Aplikace pak zná jen heslo k tomuhle serveru, klíč zůstane v Cloudflare. Rukopis přes server jen projde, nikam se neukládá.

1. V Cloudflare: Workers & Pages → Create → Worker, název `mezi-radky`, a vlož do něj obsah `worker.js`.
2. Settings → Variables and Secrets:
   - `ANTHROPIC_API_KEY`, typ Secret: klíč z platform.claude.com
   - `HESLO`, typ Secret: dlouhé náhodné heslo, aspoň 20 znaků
   - `ADRESA_APLIKACE`, typ Text: `https://lucieannabartova-prog.github.io`
3. V aplikaci: Nastavení → Čím se píše → Claude přes můj server. Vlož adresu serveru a heslo.
4. V konzoli Anthropic nastav měsíční limit útraty. Server sám útratu nehlídá.

Když heslo unikne, změň `HESLO`. Klíč zůstává stejný.
