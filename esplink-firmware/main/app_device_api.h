#pragma once

#include "esp_err.h"

esp_err_t app_device_api_report_capabilities(void);
esp_err_t app_device_api_check_ota_once(void);
esp_err_t app_device_api_check_case_deployment_once(void);
esp_err_t app_device_api_start(void);
