#include "app_case_deployment.h"
#include "app_nvs.h"
#include "esp_crt_bundle.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "esp_partition.h"
#include "mbedtls/sha256.h"
#include "sdkconfig.h"
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define TAG "app_case_deploy"
#define CASE_ARTIFACT_PARTITION_LABEL "case_art"
#define DOWNLOAD_CHUNK_SIZE 4096

static bool is_http_url(const char *url)
{
    return url && strncmp(url, "http://", 7) == 0;
}

static bool is_https_url(const char *url)
{
    return url && strncmp(url, "https://", 8) == 0;
}

static esp_http_client_transport_t transport_for_url(const char *url)
{
    return is_http_url(url) ? HTTP_TRANSPORT_OVER_TCP : HTTP_TRANSPORT_OVER_SSL;
}

static esp_err_t (*crt_bundle_for_url(const char *url))(void *conf)
{
    return is_https_url(url) ? esp_crt_bundle_attach : NULL;
}

static bool is_hex_char(char ch)
{
    return (ch >= '0' && ch <= '9') ||
           (ch >= 'a' && ch <= 'f') ||
           (ch >= 'A' && ch <= 'F');
}

static bool valid_sha256_hex(const char *sha256)
{
    if (!sha256 || strlen(sha256) != 64) {
        return false;
    }

    for (int i = 0; i < 64; i++) {
        if (!is_hex_char(sha256[i])) {
            return false;
        }
    }
    return true;
}

static void bytes_to_hex(const uint8_t *bytes, size_t len, char *out, size_t out_len)
{
    static const char hex[] = "0123456789abcdef";
    if (out_len < (len * 2) + 1) {
        if (out_len > 0) out[0] = '\0';
        return;
    }

    for (size_t i = 0; i < len; i++) {
        out[i * 2] = hex[(bytes[i] >> 4) & 0x0f];
        out[i * 2 + 1] = hex[bytes[i] & 0x0f];
    }
    out[len * 2] = '\0';
}

static esp_err_t find_case_partition(const esp_partition_t **out)
{
    const esp_partition_t *partition = esp_partition_find_first(
        ESP_PARTITION_TYPE_DATA,
        ESP_PARTITION_SUBTYPE_ANY,
        CASE_ARTIFACT_PARTITION_LABEL);
    if (!partition) {
        ESP_LOGE(TAG, "case artifact partition not found: %s", CASE_ARTIFACT_PARTITION_LABEL);
        return ESP_ERR_NOT_FOUND;
    }

    *out = partition;
    return ESP_OK;
}

static esp_err_t download_and_verify(const app_case_deployment_task_t *task)
{
    const esp_partition_t *partition = NULL;
    esp_err_t err = find_case_partition(&partition);
    if (err != ESP_OK) {
        return err;
    }

    if (task->size_bytes <= 0 || (size_t)task->size_bytes > partition->size) {
        ESP_LOGE(TAG, "invalid case artifact size=%d partition=%u",
                 task->size_bytes,
                 (unsigned int)partition->size);
        return ESP_ERR_INVALID_SIZE;
    }

    err = esp_partition_erase_range(partition, 0, partition->size);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "failed to erase case artifact partition: %s", esp_err_to_name(err));
        return err;
    }

    esp_http_client_config_t cfg = {
        .url = task->download_url,
        .transport_type = transport_for_url(task->download_url),
        .crt_bundle_attach = crt_bundle_for_url(task->download_url),
        .skip_cert_common_name_check = false,
    };

    esp_http_client_handle_t client = esp_http_client_init(&cfg);
    if (!client) {
        return ESP_FAIL;
    }

#if CONFIG_ESPLINK_PRODUCTION_TRANSPORT
    if (!is_https_url(task->download_url)) {
        ESP_LOGE(TAG, "production transport requires HTTPS case artifact url: %s",
                 task->download_url);
        esp_http_client_cleanup(client);
        return ESP_ERR_INVALID_ARG;
    }
#endif

    esp_http_client_set_method(client, HTTP_METHOD_GET);
    err = esp_http_client_open(client, 0);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "case artifact download open failed: %s", esp_err_to_name(err));
        esp_http_client_cleanup(client);
        return err;
    }

    int content_length = esp_http_client_fetch_headers(client);
    if (content_length > 0 && content_length != task->size_bytes) {
        ESP_LOGE(TAG, "case artifact size mismatch header=%d expected=%d",
                 content_length,
                 task->size_bytes);
        esp_http_client_close(client);
        esp_http_client_cleanup(client);
        return ESP_ERR_INVALID_SIZE;
    }

    uint8_t *buffer = malloc(DOWNLOAD_CHUNK_SIZE);
    if (!buffer) {
        esp_http_client_close(client);
        esp_http_client_cleanup(client);
        return ESP_ERR_NO_MEM;
    }

    mbedtls_sha256_context sha_ctx;
    mbedtls_sha256_init(&sha_ctx);
    int rc = mbedtls_sha256_starts(&sha_ctx, 0);
    if (rc != 0) {
        free(buffer);
        esp_http_client_close(client);
        esp_http_client_cleanup(client);
        mbedtls_sha256_free(&sha_ctx);
        return ESP_FAIL;
    }

    int total_read = 0;
    while (total_read < task->size_bytes) {
        int remaining = task->size_bytes - total_read;
        int to_read = remaining > DOWNLOAD_CHUNK_SIZE ? DOWNLOAD_CHUNK_SIZE : remaining;
        int read = esp_http_client_read(client, (char *)buffer, to_read);
        if (read < 0) {
            ESP_LOGE(TAG, "case artifact download read failed");
            err = ESP_FAIL;
            goto cleanup;
        }
        if (read == 0) {
            if (esp_http_client_is_complete_data_received(client)) {
                break;
            }
            continue;
        }

        err = esp_partition_write(partition, total_read, buffer, read);
        if (err != ESP_OK) {
            ESP_LOGE(TAG, "case artifact partition write failed: %s", esp_err_to_name(err));
            goto cleanup;
        }

        rc = mbedtls_sha256_update(&sha_ctx, buffer, read);
        if (rc != 0) {
            err = ESP_FAIL;
            goto cleanup;
        }

        total_read += read;
    }

    int status = esp_http_client_get_status_code(client);
    if (status < 200 || status >= 300) {
        ESP_LOGE(TAG, "case artifact download rejected status=%d", status);
        err = ESP_ERR_INVALID_RESPONSE;
        goto cleanup;
    }

    if (total_read != task->size_bytes) {
        ESP_LOGE(TAG, "case artifact download incomplete read=%d expected=%d",
                 total_read,
                 task->size_bytes);
        err = ESP_ERR_INVALID_SIZE;
        goto cleanup;
    }

    uint8_t digest[32];
    rc = mbedtls_sha256_finish(&sha_ctx, digest);
    if (rc != 0) {
        err = ESP_FAIL;
        goto cleanup;
    }

    char actual[65];
    bytes_to_hex(digest, sizeof(digest), actual, sizeof(actual));
    if (strcasecmp(actual, task->checksum_sha256) != 0) {
        ESP_LOGE(TAG, "case artifact SHA256 mismatch expected=%s actual=%s",
                 task->checksum_sha256,
                 actual);
        err = ESP_ERR_INVALID_CRC;
        goto cleanup;
    }

    ESP_LOGI(TAG, "case artifact stored and verified size=%d sha=%.16s...",
             total_read,
             actual);
    err = ESP_OK;

cleanup:
    mbedtls_sha256_free(&sha_ctx);
    free(buffer);
    esp_http_client_close(client);
    esp_http_client_cleanup(client);
    return err;
}

esp_err_t app_case_deployment_apply(const app_case_deployment_task_t *task,
                                    app_case_deployment_progress_cb_t on_applying,
                                    void *progress_ctx)
{
    if (!task || !task->deployment_id || !task->case_version_id ||
        !task->download_url || !task->checksum_sha256) {
        return ESP_ERR_INVALID_ARG;
    }

    if (!is_http_url(task->download_url) && !is_https_url(task->download_url)) {
        ESP_LOGE(TAG, "unsupported case artifact url scheme: %s", task->download_url);
        return ESP_ERR_INVALID_ARG;
    }

    if (!valid_sha256_hex(task->checksum_sha256)) {
        ESP_LOGE(TAG, "invalid case artifact sha256 metadata");
        return ESP_ERR_INVALID_ARG;
    }

    esp_err_t err = download_and_verify(task);
    if (err != ESP_OK) {
        return err;
    }

    if (on_applying) {
        esp_err_t progress_err = on_applying(progress_ctx);
        if (progress_err != ESP_OK) {
            ESP_LOGW(TAG, "case deployment applying status report failed: %s",
                     esp_err_to_name(progress_err));
        }
    }

    err = app_nvs_set_active_case(task->case_version_id,
                                  task->deployment_id,
                                  task->checksum_sha256,
                                  task->size_bytes,
                                  task->content_type);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "failed to persist active case metadata: %s", esp_err_to_name(err));
        return err;
    }

    ESP_LOGI(TAG, "case deployment applied deployment=%s caseVersion=%s",
             task->deployment_id,
             task->case_version_id);
    return ESP_OK;
}
