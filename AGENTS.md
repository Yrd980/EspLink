# Project Agent Rules

## Primary Scope

This repository is primarily a WeChat Mini Program project using CloudBase.

Before implementation, identify the scenario first and read the matching skill
before editing code or calling CloudBase tools.

## CloudBase And Mini Program Routing

- Mini program pages, components, routing, tabBar, project structure,
  `project.config.json`, preview, upload, or publishing: read
  `miniprogram-development` first.
- CloudBase, `wx.cloud`, cloud functions, database, storage, or OPENID in the
  mini program: read `cloudbase`, then `miniprogram-development`, then the
  matching child skill.
- Mini program auth or OPENID: read `auth-wechat-miniprogram`; do not use Web
  SDK auth patterns.
- Mini program CloudBase document database work: read
  `cloudbase-document-database-in-wechat-miniprogram`; use `wx.cloud.database()`
  patterns.
- Mini program AI calls: read `ai-model-wechat` before implementation.
- WeChat Pay or WeChat integration: read `cloudbase-wechat-integration`.
- UI, page layout, components, or styling: read `ui-design` before
  implementation.
- Cloud functions: read `cloud-functions` and deploy/manage through CloudBase
  MCP when cloud resources are involved.

## MCP

CloudBase MCP is configured at project level with `config/mcporter.json`.

Before CloudBase management operations, verify status from the project root:

```powershell
npx mcporter call cloudbase.auth action=status --output json
```

Before calling a CloudBase management tool that has not been used in the task,
inspect its parameters:

```powershell
npx mcporter describe cloudbase --all-parameters
```

Do not hard-code `SecretId`, `SecretKey`, or temporary credentials in source
files. Resolve environment aliases to the full `EnvId` before binding or using
an environment in commands or generated config.

## Mini Program Checks

- Check `project.config.json` before preview, upload, publishing, or changing
  mini program root settings.
- Keep page file groups complete: `.js`, `.json`, `.wxml`, and `.wxss` when
  the page needs them.
- Prefer text-only custom `tabBar` unless icon assets are explicitly required.
- Use WeChat Developer Tools for simulator and real-device validation when
  available; use `miniprogram-ci` only as the fallback automation path.
