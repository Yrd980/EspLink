# Remove WechatUser Compatibility During Identity Migration

The project is still in development, so the Authing migration will directly replace the legacy WeChat Mini Program ownership model instead of preserving a long-running compatibility layer. The new backend will not migrate WechatUser-owned assets or commerce records; it starts with a clean provider-neutral schema because the existing development data has no product value and keeping it would preserve historical coupling.
