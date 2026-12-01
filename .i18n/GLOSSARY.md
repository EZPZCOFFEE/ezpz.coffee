# EZPZ French translation guide (fr-CA, Québec)

Audience: business owners in Québec and the rest of Canada. Natural, confident Québec French, the way a
Montréal brand writes, not a literal translation. Use "vous". Keep sentences short and punchy like the English.

## Never translate
EZPZ, EZPZ Coffee, Shopify, Nespresso, Keurig, Canadian Roasting Society, Café Public, Osler Records, Fairmont,
SCA, RTD (you may write "prêt-à-boire (RTD)" once), Instagram, LinkedIn, Google, Meta, brand and company names,
people's names, URLs, email addresses, product SKUs, code.

## Fixed terms
| English | French |
| --- | --- |
| custom coffee bags | sacs de café personnalisés |
| custom bag / your bag | sac personnalisé / votre sac |
| branded coffee | café à votre marque / café de marque |
| white label (coffee) | (café) en marque blanche |
| private label | marque privée |
| zero minimum / no minimum (order) | aucun minimum (de commande) / sans minimum |
| minimum order: 1 bag | minimum de commande : 1 sac |
| design included | design inclus |
| specialty coffee / specialty-grade | café de spécialité / de qualité spécialité |
| roasted in Montréal | torréfié à Montréal |
| roaster / roastery | torréfacteur / brûlerie (or torréfaction) |
| roast profile: light / medium / dark | torréfaction : pâle / moyenne / foncée |
| whole bean / coarse grind / fine grind | grains entiers / mouture grossière / mouture fine |
| get a quote / free quote | obtenir une soumission / soumission gratuite |
| design your bag | créez votre sac |
| dropshipping | dropshipping (keep) |
| ready-to-drink (cans) | (canettes) prêtes à boire |
| freeze-dried instant coffee | café instantané lyophilisé |
| capsules (Nespresso-compatible) | capsules (compatibles Nespresso) |
| wholesale beans | grains en gros / café en gros |
| corporate gifts | cadeaux corporatifs |
| turnaround: 2–3 weeks | délai : 2 à 3 semaines |
| ships across Canada & the USA | livré partout au Canada et aux États-Unis |
| label vs fully printed bag | étiquette ou sac entièrement imprimé |
| case study | étude de cas |
| traceable | traçable |
| cart / checkout | panier / paiement (passer à la caisse) |
| newsletter / join the list | infolettre / inscrivez-vous |

## Formatting
- Money: `$32.50` → `32,50 $`; `$1,250` → `1 250 $`. "CAD" stays.
- Numbers: `10,000` → `10 000`; decimals with a comma (`4.5` → `4,5`). Percent: `15%` → `15 %`.
- Space before `:` `;` `?` `!` and inside « » (use a normal space; the site handles it). Use « » for quotes in prose.
- Dates: "May 12, 2026" → "12 mai 2026". Months and weekdays lowercase.
- City names: Montréal, Québec, Toronto, Vancouver, Ottawa, Calgary... US cities stay as-is (New York → New York;
  write "États-Unis" for the USA). Provinces in French: Ontario, Colombie-Britannique, Alberta, Nouvelle-Écosse.
- Headings ending with the orange dot `<span class="dot">.</span>`: keep that span at the end exactly.
- Keep the same tone and length roughly; mono/eyebrow labels (short uppercase-styled labels) stay short.

## Segments
Each segment you get is one block of text. If it contains HTML tags (`<b>`, `<span class="...">`, `<a href="...">`,
`<br>`), return the same tags with the same attributes in the same order, translating only the text between them.
Never add, drop or reorder tags. Leave `href` values alone (the tool switches /en to /fr itself).
Attribute segments (alt, aria-label, placeholder) are plain text. "meta.title" is the SEO title (≤ 65 characters
where possible); "meta.description" is the meta description (≤ 155 characters). "ld…" segments are structured data
read by Google: plain text, no HTML, keep facts identical.
