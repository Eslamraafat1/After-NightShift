CREATE TABLE "payment_tries" (
	"id" text PRIMARY KEY NOT NULL,
	"payment_id" text NOT NULL,
	"provider" text NOT NULL,
	"provider_ref" text NOT NULL,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carts" DROP CONSTRAINT "carts_token_hash_unique";--> statement-breakpoint
DROP INDEX "carts_user_idx";--> statement-breakpoint
ALTER TABLE "carts" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "created_at" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "created_at" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "created_at" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "price" bigint;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "tell_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "approved" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "merchants" ADD COLUMN "address_line" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "merchants" ADD COLUMN "referral_terms" jsonb;--> statement-breakpoint
ALTER TABLE "order_events" ADD COLUMN "key" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "locale" text DEFAULT 'ar' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refund_owed" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "reminded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "state" "review_state" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "state_reason" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "duplicate" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "payouts" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "referrals" ADD COLUMN "dispute_reason" text;--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "merchant_back" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "seller_back" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sellers" ADD COLUMN "state_reason" text;--> statement-breakpoint
ALTER TABLE "payment_tries" ADD CONSTRAINT "payment_tries_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_tries_ref_idx" ON "payment_tries" USING btree ("provider","provider_ref");--> statement-breakpoint
CREATE INDEX "payment_tries_payment_idx" ON "payment_tries" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "bookings_user_idx" ON "bookings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "conversations_merchant_idx" ON "conversations" USING btree ("merchant_id");--> statement-breakpoint
CREATE INDEX "merchant_documents_merchant_idx" ON "merchant_documents" USING btree ("merchant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_txn_idx" ON "payments" USING btree ("provider","provider_txn");--> statement-breakpoint
ALTER TABLE "carts" DROP COLUMN "token_hash";--> statement-breakpoint
ALTER TABLE "deliveries" DROP COLUMN "stop";--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_user_id_unique" UNIQUE("user_id");--> statement-breakpoint
DROP INDEX "payments_provider_ref_idx";--> statement-breakpoint
ALTER TABLE "payments" DROP COLUMN "provider_ref";--> statement-breakpoint
-- A store earns only through a link, so every product already in a store gets one.
INSERT INTO "share_links" ("id", "code", "seller_id", "product_id")
SELECT gen_random_uuid()::text, upper(substr(md5(random()::text || l."id"), 1, 10)), l."seller_id", l."product_id" FROM "seller_listings" l
WHERE l."active" AND NOT EXISTS (SELECT 1 FROM "share_links" x WHERE x."seller_id" = l."seller_id" AND x."product_id" = l."product_id" AND x."active");--> statement-breakpoint
-- Packages that are already on the shelf stay there; new ones are read by our staff first.
UPDATE "packages" SET "state" = 'approved';--> statement-breakpoint
-- Appointments pay nobody a share of a sale, so they leave the sellers' stores.
UPDATE "seller_listings" SET "active" = false WHERE "product_id" IN (SELECT "id" FROM "products" WHERE "kind" = 'service');