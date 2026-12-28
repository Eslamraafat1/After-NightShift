import { sql } from "drizzle-orm";
import { inventory, media, products, variants } from "@/db/schema";

/** Classes delivered online stay on the website: app stores ask for their own payment system for those. */
export const inPerson = sql`not ('online' = any(${products.tags}))`;
/** Pieces of SQL shared by every list of products. Each reads the `products` row of the query around it. */
const address = sql`case when ${media.storageKey} like '/images/%' then ${media.storageKey} else '/api/v1/media/' || ${media.id} end`;
export const image = sql<string | null>`(select ${address} from ${media} where ${media.productId} = ${products.id} and not ${media.isPrivate} and ${media.approved} order by ${media.position}, ${media.createdAt} desc limit 1)`;
/** Every photo, also those our staff have not read yet. Only for the shop itself and for staff. */
export const photos = sql<{ id: string; url: string; approved: boolean }[]>`coalesce((select json_agg(json_build_object('id', ${media.id}, 'url', ${address}, 'approved', ${media.approved}) order by ${media.position}, ${media.createdAt} desc) from ${media} where ${media.productId} = ${products.id} and not ${media.isPrivate}), '[]'::json)`;
/** The cheapest option that can be bought; when all are sold out, the cheapest of them. */
export const fromPrice = sql<number>`(select coalesce(min(${variants.price}) filter (where ${inventory.onHand} > 0), min(${variants.price}))::int from ${variants} inner join ${inventory} on ${inventory.variantId} = ${variants.id} where ${variants.productId} = ${products.id})`;
export const inStock = sql<boolean>`(${products.kind} = 'service' or exists (select 1 from ${variants} inner join ${inventory} on ${inventory.variantId} = ${variants.id} where ${variants.productId} = ${products.id} and ${inventory.onHand} > 0))`;
