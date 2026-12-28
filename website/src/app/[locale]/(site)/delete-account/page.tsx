import type { Metadata } from "next";
import { Legal, legalMetadata } from "@/components/pages/legal";
import type { Locale } from "@/i18n/routing";

type Props = { params: Promise<{ locale: Locale }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => legalMetadata("delete-account", (await params).locale);
export default async function Page({ params }: Props) { return <Legal doc="delete-account" locale={(await params).locale} />; }
