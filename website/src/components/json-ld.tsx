/** Structured data. "<" is escaped so stored text can never close the script element. */
export const JsonLd = ({ data }: { data: object | object[] }) => <>{(Array.isArray(data) ? data : [data]).map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }} />)}</>;
