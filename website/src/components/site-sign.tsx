/** A sign with bulbs round it, hung above the page. Used by the site and by the preview in the admin desk. */
export const SignFace = ({ text, link }: { text: string; link: boolean }) => <span className="site-sign"><i className="site-bulbs" aria-hidden="true" /><b>{text}</b>{link && <span aria-hidden="true" className="rtl:-scale-x-100">→</span>}</span>;
