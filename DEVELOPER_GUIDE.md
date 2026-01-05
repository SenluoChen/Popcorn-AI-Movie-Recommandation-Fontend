## 開發者指南

簡短說明如何在本機建立開發環境與常用命令（不會變更程式行為或設定）：

- 安裝依賴

```bash
npm install
```

- 啟動 mock 後端（會監聽 http://localhost:3001）

```bash
npm run mock:server
```

- 啟動前端開發伺服器（CRA，監聽 http://localhost:3000）

```bash
npm start
```

- 同時啟動前後端（開發用）

```bash
npm run dev:mock
```

- 建置 production artifact

```bash
npm run build
```

實作注意事項：
- 不要把任何 `.env*` 或機密金鑰加入版本控制。檔案已列在 `.gitignore`。
- 若需要在 CI 做部署（S3 / CloudFront / GitHub Pages），請在 GitHub Secrets 設定必要金鑰。

專案結構重點：
- `src/`：React + TypeScript 原始碼
- `mock-backend/`：本機模擬後端，用於開發與測試 auth/favorites API
- `build/`：生產輸出（不應 commit）
- `.github/workflows/ci.yml`：CI 構建流程

要我幫你把 repo 初始化並推到 GitHub（會先檢查是否有敏感檔案）嗎？
