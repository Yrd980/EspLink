CREATE TABLE IF NOT EXISTS `user_addresses` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `wechat_user_id` INT NOT NULL,
  `name` VARCHAR(64) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `province` VARCHAR(64) NULL,
  `city` VARCHAR(64) NULL,
  `district` VARCHAR(64) NULL,
  `detail` TEXT NOT NULL,
  `is_default` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  KEY `user_addresses_wechat_default_idx` (`wechat_user_id`, `is_default`),
  CONSTRAINT `user_addresses_wechat_user_fk`
    FOREIGN KEY (`wechat_user_id`) REFERENCES `wechat_users` (`id`)
    ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `board_products` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(128) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `board_type` VARCHAR(64) NOT NULL,
  `summary` VARCHAR(512) NULL,
  `description` TEXT NULL,
  `cover_url` TEXT NULL,
  `price_cents` INT NULL,
  `price_label` VARCHAR(64) NULL,
  `stock_status` VARCHAR(32) NOT NULL DEFAULT 'in_stock',
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  UNIQUE KEY `board_products_slug_key` (`slug`),
  KEY `board_products_active_sort_idx` (`is_active`, `sort_order`, `id`),
  KEY `board_products_board_active_idx` (`board_type`, `is_active`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `board_orders` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `order_no` VARCHAR(64) NOT NULL,
  `wechat_user_id` INT NOT NULL,
  `product_id` INT NOT NULL,
  `address_id` INT NULL,
  `quantity` INT NOT NULL DEFAULT 1,
  `unit_price_cents` INT NULL,
  `price_label_snapshot` VARCHAR(64) NULL,
  `currency` VARCHAR(8) NOT NULL DEFAULT 'CNY',
  `status` VARCHAR(32) NOT NULL DEFAULT 'submitted',
  `payment_status` VARCHAR(32) NOT NULL DEFAULT 'unpaid',
  `pay_provider` VARCHAR(32) NULL,
  `pay_trade_no` VARCHAR(128) NULL,
  `remark` TEXT NULL,
  `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  UNIQUE KEY `board_orders_order_no_key` (`order_no`),
  KEY `board_orders_user_created_idx` (`wechat_user_id`, `created_at`),
  KEY `board_orders_product_idx` (`product_id`),
  KEY `board_orders_address_idx` (`address_id`),
  CONSTRAINT `board_orders_wechat_user_fk`
    FOREIGN KEY (`wechat_user_id`) REFERENCES `wechat_users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `board_orders_product_fk`
    FOREIGN KEY (`product_id`) REFERENCES `board_products` (`id`),
  CONSTRAINT `board_orders_address_fk`
    FOREIGN KEY (`address_id`) REFERENCES `user_addresses` (`id`)
    ON DELETE SET NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_cases` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(128) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `summary` VARCHAR(512) NULL,
  `description` TEXT NULL,
  `cover_url` TEXT NULL,
  `difficulty` VARCHAR(32) NOT NULL DEFAULT 'starter',
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  UNIQUE KEY `app_cases_slug_key` (`slug`),
  KEY `app_cases_active_sort_idx` (`is_active`, `sort_order`, `id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_case_board_types` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `app_case_id` INT NOT NULL,
  `board_type` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `app_case_board_types_case_board_key` (`app_case_id`, `board_type`),
  KEY `app_case_board_types_board_case_idx` (`board_type`, `app_case_id`),
  CONSTRAINT `app_case_board_types_case_fk`
    FOREIGN KEY (`app_case_id`) REFERENCES `app_cases` (`id`)
    ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_case_firmware_links` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `app_case_id` INT NOT NULL,
  `board_type` VARCHAR(64) NOT NULL,
  `firmware_release_id` INT NOT NULL,
  `channel` VARCHAR(32) NOT NULL DEFAULT 'stable',
  PRIMARY KEY (`id`),
  UNIQUE KEY `app_case_firmware_links_case_board_channel_key` (`app_case_id`, `board_type`, `channel`),
  KEY `app_case_firmware_links_board_channel_idx` (`board_type`, `channel`),
  KEY `app_case_firmware_links_release_idx` (`firmware_release_id`),
  CONSTRAINT `app_case_firmware_links_case_fk`
    FOREIGN KEY (`app_case_id`) REFERENCES `app_cases` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `app_case_firmware_links_release_fk`
    FOREIGN KEY (`firmware_release_id`) REFERENCES `firmware_releases` (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_install_requests` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `wechat_user_id` INT NOT NULL,
  `app_case_id` INT NOT NULL,
  `device_mac` VARCHAR(64) NOT NULL,
  `firmware_release_id` INT NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `error_message` TEXT NULL,
  `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  KEY `app_install_requests_user_created_idx` (`wechat_user_id`, `created_at`),
  KEY `app_install_requests_device_created_idx` (`device_mac`, `created_at`),
  KEY `app_install_requests_case_idx` (`app_case_id`),
  KEY `app_install_requests_release_idx` (`firmware_release_id`),
  CONSTRAINT `app_install_requests_wechat_user_fk`
    FOREIGN KEY (`wechat_user_id`) REFERENCES `wechat_users` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `app_install_requests_case_fk`
    FOREIGN KEY (`app_case_id`) REFERENCES `app_cases` (`id`),
  CONSTRAINT `app_install_requests_device_fk`
    FOREIGN KEY (`device_mac`) REFERENCES `devices` (`mac_address`)
    ON DELETE CASCADE,
  CONSTRAINT `app_install_requests_release_fk`
    FOREIGN KEY (`firmware_release_id`) REFERENCES `firmware_releases` (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
