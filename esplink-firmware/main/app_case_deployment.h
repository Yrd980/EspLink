#pragma once

#include "esp_err.h"

typedef struct {
    const char *deployment_id;
    const char *case_version_id;
    const char *download_url;
    const char *checksum_sha256;
    int size_bytes;
    const char *content_type;
} app_case_deployment_task_t;

typedef esp_err_t (*app_case_deployment_progress_cb_t)(void *ctx);

esp_err_t app_case_deployment_apply(const app_case_deployment_task_t *task,
                                    app_case_deployment_progress_cb_t on_applying,
                                    void *progress_ctx);
