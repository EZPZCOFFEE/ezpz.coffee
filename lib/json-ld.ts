/** JSON for a <script type="application/ld+json"> block: "<" is escaped so text coming from
 *  Shopify or the URL can never close the script tag early. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
