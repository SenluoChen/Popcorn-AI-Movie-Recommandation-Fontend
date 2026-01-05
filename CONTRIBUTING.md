# Contributing

歡迎貢獻！簡短流程：

1. Fork 並建立 feature branch：`git checkout -b feat/your-change`
2. 寫清楚的 commit 訊息並保持小範圍變更。
3. 在 PR 描述中說明變更動機與測試步驟。
4. CI 會在推送/PR 時自動執行 `npm ci` 與 `npm run build`。

請勿在 PR 中包含：
- `.env*` 或任何含有 API key / 憑證的檔案。
