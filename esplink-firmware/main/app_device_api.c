#include "app_device_api.h"
#include "app_case_deployment.h"
#include "app_device.h"
#include "app_nvs.h"
#include "app_ota.h"
#include "board_config.h"
#include "esp_crt_bundle.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sdkconfig.h"
#include "cJSON.h"
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define TAG "app_device_api"
#define DEVICE_API_RESP_BUF_LEN 2048
#define DEVICE_API_OTA_POLL_MS 60000

static char s_resp_buf[DEVICE_API_RESP_BUF_LEN];
static int s_resp_len;
static TaskHandle_t s_poll_task;

static esp_err_t http_event_handler(esp_http_client_event_t *evt)
{
    if (evt->event_id == HTTP_EVENT_ON_DATA) {
        int copy = evt->data_len;
        if (s_resp_len + copy >= DEVICE_API_RESP_BUF_LEN - 1) {
            copy = DEVICE_API_RESP_BUF_LEN - 1 - s_resp_len;
        }
        if (copy > 0) {
            memcpy(s_resp_buf + s_resp_len, evt->data, copy);
            s_resp_len += copy;
            s_resp_buf[s_resp_len] = '\0';
        }
    }
    return ESP_OK;
}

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

static esp_err_t build_device_api_url(char *out, size_t out_len, const char *path)
{
    const char *registration_url = CONFIG_ESPLINK_BOOT_REGISTER_URL;
    const char *suffix = "/api/device/registrations";
    size_t url_len = strlen(registration_url);
    size_t suffix_len = strlen(suffix);

    if (url_len >= suffix_len &&
        strcmp(registration_url + url_len - suffix_len, suffix) == 0) {
        size_t origin_len = url_len - suffix_len;
        int written = snprintf(out, out_len, "%.*s/api/device%s",
                               (int)origin_len, registration_url, path);
        return (written > 0 && written < (int)out_len) ? ESP_OK : ESP_ERR_NO_MEM;
    }

    return ESP_ERR_INVALID_STATE;
}

static esp_err_t load_authorization_header(char *out, size_t out_len)
{
    char token[256] = {0};
    esp_err_t err = app_nvs_get_token(token, sizeof(token));
    if (err != ESP_OK || token[0] == '\0') {
        ESP_LOGW(TAG, "device credential token is not available");
        return err == ESP_OK ? ESP_ERR_NOT_FOUND : err;
    }

    int written = snprintf(out, out_len, "Bearer %s", token);
    return (written > 0 && written < (int)out_len) ? ESP_OK : ESP_ERR_NO_MEM;
}

static esp_err_t device_api_request(const char *path,
                                    esp_http_client_method_t method,
                                    const char *body,
                                    int *status_code)
{
    char url[256] = {0};
    char authorization[320] = {0};
    esp_err_t err = build_device_api_url(url, sizeof(url), path);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "failed to build device api url for %s: %s",
                 path, esp_err_to_name(err));
        return err;
    }

    err = load_authorization_header(authorization, sizeof(authorization));
    if (err != ESP_OK) {
        return err;
    }

#if CONFIG_ESPLINK_PRODUCTION_TRANSPORT
    if (!is_https_url(url)) {
        ESP_LOGE(TAG, "production transport requires HTTPS device API url: %s", url);
        return ESP_ERR_INVALID_ARG;
    }
#endif

    memset(s_resp_buf, 0, sizeof(s_resp_buf));
    s_resp_len = 0;

    esp_http_client_config_t cfg = {
        .url = url,
        .event_handler = http_event_handler,
        .method = method,
        .transport_type = transport_for_url(url),
        .crt_bundle_attach = crt_bundle_for_url(url),
        .skip_cert_common_name_check = false,
    };

    esp_http_client_handle_t client = esp_http_client_init(&cfg);
    if (!client) {
        return ESP_FAIL;
    }

    esp_http_client_set_header(client, "Authorization", authorization);
    esp_http_client_set_header(client, "Accept", "application/json");
    if (body) {
        esp_http_client_set_header(client, "Content-Type", "application/json");
        esp_http_client_set_post_field(client, body, strlen(body));
    }

    err = esp_http_client_perform(client);
    int status = esp_http_client_get_status_code(client);
    esp_http_client_cleanup(client);

    if (status_code) {
        *status_code = status;
    }

    if (err != ESP_OK) {
        ESP_LOGW(TAG, "device api request failed path=%s err=%s",
                 path, esp_err_to_name(err));
        return err;
    }

    if (status < 200 || status >= 300) {
        ESP_LOGW(TAG, "device api request rejected path=%s status=%d body=%s",
                 path, status, s_resp_buf);
        return ESP_ERR_INVALID_RESPONSE;
    }

    return ESP_OK;
}

esp_err_t app_device_api_report_capabilities(void)
{
    char body[512];
    int written = snprintf(body, sizeof(body),
                           "{\"boardType\":\"%s\",\"firmwareVersion\":\"%s\","
                           "\"rawFacts\":%s}",
                           BOARD_TYPE,
                           BOARD_FIRMWARE_VERSION,
                           BOARD_CAPABILITIES_JSON);
    if (written <= 0 || written >= (int)sizeof(body)) {
        return ESP_ERR_NO_MEM;
    }

    esp_err_t err = device_api_request("/capabilities/report",
                                       HTTP_METHOD_POST,
                                       body,
                                       NULL);
    if (err == ESP_OK) {
        ESP_LOGI(TAG, "capability report uploaded");
    }
    return err;
}

static char *json_strdup(cJSON *object, const char *name)
{
    const char *value = cJSON_GetStringValue(cJSON_GetObjectItem(object, name));
    return value ? strdup(value) : NULL;
}

static const char *case_error_code_for_err(esp_err_t err)
{
    switch (err) {
    case ESP_ERR_INVALID_CRC:
        return "checksum_mismatch";
    case ESP_ERR_INVALID_SIZE:
        return "size_mismatch";
    case ESP_ERR_INVALID_RESPONSE:
        return "download_failed";
    case ESP_ERR_NOT_FOUND:
        return "storage_unavailable";
    case ESP_ERR_NO_MEM:
        return "out_of_memory";
    default:
        return "apply_failed";
    }
}

static esp_err_t app_device_api_report_case_status(const char *deployment_id,
                                                   const char *status,
                                                   const char *error_code,
                                                   const char *error_message)
{
    char path[128];
    int written = snprintf(path,
                           sizeof(path),
                           "/case-deployments/%s/status",
                           deployment_id);
    if (written <= 0 || written >= (int)sizeof(path)) {
        return ESP_ERR_NO_MEM;
    }

    char body[512];
    written = snprintf(body, sizeof(body), "{\"status\":\"%s\"", status);
    if (written <= 0 || written >= (int)sizeof(body)) {
        return ESP_ERR_NO_MEM;
    }

    size_t used = strlen(body);
    if (error_code && error_code[0]) {
        written = snprintf(body + used,
                           sizeof(body) - used,
                           ",\"errorCode\":\"%s\"",
                           error_code);
        if (written < 0 || written >= (int)(sizeof(body) - used)) {
            return ESP_ERR_NO_MEM;
        }
        used = strlen(body);
    }

    if (error_message && error_message[0]) {
        written = snprintf(body + used,
                           sizeof(body) - used,
                           ",\"errorMessage\":\"%s\"",
                           error_message);
        if (written < 0 || written >= (int)(sizeof(body) - used)) {
            return ESP_ERR_NO_MEM;
        }
        used = strlen(body);
    }

    if (used + 2 > sizeof(body)) {
        return ESP_ERR_NO_MEM;
    }
    body[used++] = '}';
    body[used] = '\0';

    return device_api_request(path, HTTP_METHOD_POST, body, NULL);
}

static esp_err_t report_case_applying(void *ctx)
{
    const char *deployment_id = (const char *)ctx;
    return app_device_api_report_case_status(deployment_id, "applying", NULL, NULL);
}

esp_err_t app_device_api_check_ota_once(void)
{
    esp_err_t err = device_api_request("/ota/tasks/current",
                                       HTTP_METHOD_GET,
                                       NULL,
                                       NULL);
    if (err != ESP_OK) {
        return err;
    }

    cJSON *root = cJSON_Parse(s_resp_buf);
    if (!root) {
        ESP_LOGW(TAG, "OTA task response parse failed");
        return ESP_ERR_INVALID_RESPONSE;
    }

    cJSON *task = cJSON_GetObjectItem(root, "task");
    if (!task || cJSON_IsNull(task)) {
        cJSON_Delete(root);
        return ESP_ERR_NOT_FOUND;
    }

    cJSON *artifact = cJSON_GetObjectItem(task, "artifact");
    char *url = json_strdup(artifact, "downloadUrl");
    char *version = json_strdup(task, "version");
    char *sha256 = json_strdup(artifact, "checksumSha256");
    char *firmware_release_id = json_strdup(task, "firmwareReleaseId");
    cJSON *size = cJSON_GetObjectItem(artifact, "sizeBytes");

    if (!url || !firmware_release_id) {
        free(url);
        free(version);
        free(sha256);
        free(firmware_release_id);
        cJSON_Delete(root);
        return ESP_ERR_INVALID_RESPONSE;
    }

    app_ota_update_t update = {
        .url = url,
        .version = version,
        .sha256 = sha256,
        .result_url = NULL,
        .size_bytes = cJSON_IsNumber(size) ? size->valueint : 0,
        .firmware_release_id = firmware_release_id,
        .force = false,
    };

    ESP_LOGI(TAG, "OTA task found version=%s", version ? version : "(unknown)");
    err = app_ota_upgrade(&update);

    free(url);
    free(version);
    free(sha256);
    free(firmware_release_id);
    cJSON_Delete(root);

    return err;
}

esp_err_t app_device_api_check_case_deployment_once(void)
{
    esp_err_t err = device_api_request("/case-deployments/tasks/current",
                                       HTTP_METHOD_GET,
                                       NULL,
                                       NULL);
    if (err != ESP_OK) {
        return err;
    }

    cJSON *root = cJSON_Parse(s_resp_buf);
    if (!root) {
        ESP_LOGW(TAG, "case deployment task response parse failed");
        return ESP_ERR_INVALID_RESPONSE;
    }

    cJSON *task = cJSON_GetObjectItem(root, "task");
    if (!task || cJSON_IsNull(task)) {
        cJSON_Delete(root);
        return ESP_ERR_NOT_FOUND;
    }

    cJSON *artifact = cJSON_GetObjectItem(task, "artifact");
    char *deployment_id = json_strdup(task, "deploymentId");
    char *case_version_id = json_strdup(task, "caseVersionId");
    char *url = json_strdup(artifact, "downloadUrl");
    char *sha256 = json_strdup(artifact, "checksumSha256");
    char *content_type = json_strdup(artifact, "contentType");
    cJSON *size = cJSON_GetObjectItem(artifact, "sizeBytes");

    if (!deployment_id || !case_version_id || !url || !sha256 || !cJSON_IsNumber(size)) {
        free(deployment_id);
        free(case_version_id);
        free(url);
        free(sha256);
        free(content_type);
        cJSON_Delete(root);
        return ESP_ERR_INVALID_RESPONSE;
    }

    app_case_deployment_task_t case_task = {
        .deployment_id = deployment_id,
        .case_version_id = case_version_id,
        .download_url = url,
        .checksum_sha256 = sha256,
        .size_bytes = size->valueint,
        .content_type = content_type,
    };

    ESP_LOGI(TAG, "case deployment task found deployment=%s caseVersion=%s",
             deployment_id,
             case_version_id);

    app_device_api_report_case_status(deployment_id, "downloading", NULL, NULL);
    err = app_case_deployment_apply(&case_task, report_case_applying, deployment_id);
    if (err == ESP_OK) {
        esp_err_t report_err = app_device_api_report_case_status(deployment_id,
                                                                 "succeeded",
                                                                 NULL,
                                                                 NULL);
        if (report_err != ESP_OK) {
            ESP_LOGW(TAG, "case deployment success report failed: %s",
                     esp_err_to_name(report_err));
        }
    } else {
        const char *error_code = case_error_code_for_err(err);
        app_device_api_report_case_status(deployment_id,
                                          "failed",
                                          error_code,
                                          esp_err_to_name(err));
    }

    free(deployment_id);
    free(case_version_id);
    free(url);
    free(sha256);
    free(content_type);
    cJSON_Delete(root);

    return err;
}

static void device_api_poll_task(void *arg)
{
    (void)arg;

    app_device_api_report_capabilities();

    while (1) {
        esp_err_t err = app_device_api_check_ota_once();
        if (err == ESP_ERR_NOT_FOUND) {
            ESP_LOGD(TAG, "no OTA task");
        } else if (err != ESP_OK) {
            ESP_LOGW(TAG, "OTA task check failed: %s", esp_err_to_name(err));
        }

        err = app_device_api_check_case_deployment_once();
        if (err == ESP_ERR_NOT_FOUND) {
            ESP_LOGD(TAG, "no case deployment task");
        } else if (err != ESP_OK) {
            ESP_LOGW(TAG, "case deployment task check failed: %s", esp_err_to_name(err));
        }

        vTaskDelay(pdMS_TO_TICKS(DEVICE_API_OTA_POLL_MS));
    }
}

esp_err_t app_device_api_start(void)
{
    if (s_poll_task) {
        return ESP_OK;
    }

    BaseType_t ok = xTaskCreate(device_api_poll_task,
                                "device_api",
                                8192,
                                NULL,
                                5,
                                &s_poll_task);
    if (ok != pdPASS) {
        s_poll_task = NULL;
        return ESP_ERR_NO_MEM;
    }

    ESP_LOGI(TAG, "device API polling started");
    return ESP_OK;
}
