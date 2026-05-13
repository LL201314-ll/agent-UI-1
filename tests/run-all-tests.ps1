{
  "name": "hermes-agent-desktop",
  "version": "1.0.0",
  "scripts": {
    "test": "npm run test:backend && npm run test:e2e",
    "test:backend": "python tests/01_skills_api_test.py",
    "test:e2e": "npx playwright test tests/02_skills_panel_e2e.ts",
    "test:streaming": "python tests/03_multiagent_streaming_test.py",
    "test:electron": "powershell -ExecutionPolicy Bypass -File scripts/electron-tests.ps1",
    "test:all": "npm run test:backend && npm run test:electron",
    "build:test": "npm run build && npm run test:electron"
  },
  "devDependencies": {
    "@playwright/test": "^1.40.0",
    "pytest": "^7.0.0",
    "pytest-playwright": "^0.4.0"
  }
}
