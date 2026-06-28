CREATE TYPE "public"."firmware_ota_status" AS ENUM('started', 'success', 'download_failed', 'sha_mismatch', 'failed');--> statement-breakpoint
CREATE TABLE "firmware_ota_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"firmware_release_id" uuid,
	"from_version" varchar(64),
	"target_version" varchar(64),
	"board_type" varchar(64),
	"status" "firmware_ota_status" NOT NULL,
	"bytes_written" integer,
	"error_code" varchar(128),
	"error_message" text,
	"request_id" varchar(128),
	"reported_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "firmware_ota_attempts" ADD CONSTRAINT "firmware_ota_attempts_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "firmware_ota_attempts" ADD CONSTRAINT "firmware_ota_attempts_firmware_release_id_firmware_releases_id_fk" FOREIGN KEY ("firmware_release_id") REFERENCES "public"."firmware_releases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "firmware_ota_attempts_device_reported_at_idx" ON "firmware_ota_attempts" USING btree ("device_id","reported_at");--> statement-breakpoint
CREATE INDEX "firmware_ota_attempts_release_reported_at_idx" ON "firmware_ota_attempts" USING btree ("firmware_release_id","reported_at");--> statement-breakpoint
CREATE INDEX "firmware_ota_attempts_status_reported_at_idx" ON "firmware_ota_attempts" USING btree ("status","reported_at");