CREATE TYPE "public"."case_compatibility_failure_reason" AS ENUM('firmware_too_low', 'board_unsupported', 'capability_missing', 'case_inactive', 'case_version_unavailable', 'artifact_unavailable', 'device_not_owned', 'device_capability_unknown');--> statement-breakpoint
CREATE TYPE "public"."case_deployment_status" AS ENUM('queued', 'sent_to_device', 'downloading', 'applying', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."publication_lifecycle_status" AS ENUM('draft', 'published', 'disabled', 'archived');--> statement-breakpoint
CREATE TYPE "public"."recommendation_cta_type" AS ENUM('external_url', 'contact_text', 'contact_qr');--> statement-breakpoint
CREATE TABLE "active_firmware_channels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"board_type" varchar(64) NOT NULL,
	"release_channel" varchar(32) NOT NULL,
	"firmware_release_id" uuid NOT NULL,
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"authing_subject" varchar(255),
	"permission" varchar(64),
	"action" varchar(128) NOT NULL,
	"target_type" varchar(64) NOT NULL,
	"target_id" varchar(128),
	"before" jsonb,
	"after" jsonb,
	"request_id" varchar(128),
	"created_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_deployments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"case_version_id" uuid NOT NULL,
	"status" "case_deployment_status" DEFAULT 'queued' NOT NULL,
	"failure_reason" "case_compatibility_failure_reason",
	"device_error_code" varchar(128),
	"device_error_message" text,
	"last_device_state" varchar(64),
	"last_device_reported_at" timestamp (0),
	"queued_at" timestamp (0) DEFAULT now() NOT NULL,
	"finished_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"media_asset_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "case_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"version" varchar(64) NOT NULL,
	"artifact_url" text NOT NULL,
	"artifact_storage_key" text NOT NULL,
	"checksum_sha256" varchar(128) NOT NULL,
	"size_bytes" integer NOT NULL,
	"content_type" varchar(128) NOT NULL,
	"supported_board_types" jsonb NOT NULL,
	"required_capabilities" jsonb NOT NULL,
	"minimum_firmware_version" varchar(64),
	"recommended_firmware_version" varchar(64),
	"published_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(128) NOT NULL,
	"title" varchar(255) NOT NULL,
	"summary" varchar(512),
	"description" text,
	"lifecycle_status" "publication_lifecycle_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "device_capability_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"board_type" varchar(64),
	"firmware_version" varchar(64),
	"raw_facts" jsonb NOT NULL,
	"reported_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "device_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"revoked_at" timestamp (0),
	"last_used_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hardware_id" varchar(128) NOT NULL,
	"owner_user_id" uuid,
	"display_name" varchar(255),
	"board_type" varchar(64),
	"firmware_version" varchar(64),
	"is_online" boolean DEFAULT false NOT NULL,
	"last_seen_at" timestamp (0),
	"active_case_version_id" uuid,
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "external_identities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" varchar(64) NOT NULL,
	"provider_subject" varchar(255) NOT NULL,
	"authing_subject" varchar(255) NOT NULL,
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "firmware_releases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" varchar(64) NOT NULL,
	"board_type" varchar(64) NOT NULL,
	"release_channel" varchar(32) DEFAULT 'stable' NOT NULL,
	"lifecycle_status" "publication_lifecycle_status" DEFAULT 'draft' NOT NULL,
	"artifact_url" text NOT NULL,
	"artifact_storage_key" text NOT NULL,
	"checksum_sha256" varchar(128) NOT NULL,
	"size_bytes" integer NOT NULL,
	"release_notes" text,
	"published_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mall_recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(128) NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"image_media_asset_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"lifecycle_status" "publication_lifecycle_status" DEFAULT 'draft' NOT NULL,
	"cta_type" "recommendation_cta_type" NOT NULL,
	"cta_value" text NOT NULL,
	"published_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_key" text NOT NULL,
	"url" text NOT NULL,
	"content_type" varchar(128) NOT NULL,
	"size_bytes" integer,
	"checksum_sha256" varchar(128),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provisioning_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"matched_device_id" uuid,
	"expires_at" timestamp (0) NOT NULL,
	"consumed_at" timestamp (0),
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" varchar(255),
	"avatar_url" text,
	"created_at" timestamp (0) DEFAULT now() NOT NULL,
	"updated_at" timestamp (0) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "active_firmware_channels" ADD CONSTRAINT "active_firmware_channels_firmware_release_id_firmware_releases_id_fk" FOREIGN KEY ("firmware_release_id") REFERENCES "public"."firmware_releases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_deployments" ADD CONSTRAINT "case_deployments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_deployments" ADD CONSTRAINT "case_deployments_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_deployments" ADD CONSTRAINT "case_deployments_case_version_id_case_versions_id_fk" FOREIGN KEY ("case_version_id") REFERENCES "public"."case_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_media_assets" ADD CONSTRAINT "case_media_assets_case_id_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_media_assets" ADD CONSTRAINT "case_media_assets_media_asset_id_media_assets_id_fk" FOREIGN KEY ("media_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_versions" ADD CONSTRAINT "case_versions_case_id_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_capability_reports" ADD CONSTRAINT "device_capability_reports_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_credentials" ADD CONSTRAINT "device_credentials_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mall_recommendations" ADD CONSTRAINT "mall_recommendations_image_media_asset_id_media_assets_id_fk" FOREIGN KEY ("image_media_asset_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_sessions" ADD CONSTRAINT "provisioning_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_sessions" ADD CONSTRAINT "provisioning_sessions_matched_device_id_devices_id_fk" FOREIGN KEY ("matched_device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "active_firmware_channels_board_channel_idx" ON "active_firmware_channels" USING btree ("board_type","release_channel");--> statement-breakpoint
CREATE INDEX "audit_logs_target_idx" ON "audit_logs" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "case_deployments_device_status_idx" ON "case_deployments" USING btree ("device_id","status");--> statement-breakpoint
CREATE INDEX "case_deployments_user_created_at_idx" ON "case_deployments" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "case_media_assets_case_sort_idx" ON "case_media_assets" USING btree ("case_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "case_media_assets_case_asset_idx" ON "case_media_assets" USING btree ("case_id","media_asset_id");
CREATE UNIQUE INDEX "case_versions_case_id_version_idx" ON "case_versions" USING btree ("case_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "cases_slug_idx" ON "cases" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "cases_lifecycle_published_at_idx" ON "cases" USING btree ("lifecycle_status","published_at");--> statement-breakpoint
CREATE INDEX "device_capability_reports_device_reported_at_idx" ON "device_capability_reports" USING btree ("device_id","reported_at");--> statement-breakpoint
CREATE INDEX "device_credentials_device_id_idx" ON "device_credentials" USING btree ("device_id");--> statement-breakpoint
CREATE UNIQUE INDEX "device_credentials_token_hash_idx" ON "device_credentials" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "devices_hardware_id_idx" ON "devices" USING btree ("hardware_id");--> statement-breakpoint
CREATE INDEX "devices_owner_user_id_idx" ON "devices" USING btree ("owner_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "external_identities_provider_subject_idx" ON "external_identities" USING btree ("provider","provider_subject");--> statement-breakpoint
CREATE UNIQUE INDEX "external_identities_authing_subject_idx" ON "external_identities" USING btree ("authing_subject");--> statement-breakpoint
CREATE UNIQUE INDEX "firmware_releases_board_channel_version_idx" ON "firmware_releases" USING btree ("board_type","release_channel","version");--> statement-breakpoint
CREATE UNIQUE INDEX "mall_recommendations_slug_idx" ON "mall_recommendations" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "mall_recommendations_public_sort_idx" ON "mall_recommendations" USING btree ("lifecycle_status","sort_order","published_at");--> statement-breakpoint
CREATE INDEX "provisioning_sessions_user_id_idx" ON "provisioning_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "provisioning_sessions_matched_device_id_idx" ON "provisioning_sessions" USING btree ("matched_device_id");
