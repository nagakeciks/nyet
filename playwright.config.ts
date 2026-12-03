import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'tests/e2e',
  timeout: 420_000,
  workers:1,
  reporter:'list',
  outputDir:'test-results/e2e',
  use:{baseURL:'http://127.0.0.1:4175',screenshot:'only-on-failure'},
  webServer:{
    command:'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4175 --strictPort',
    url:'http://127.0.0.1:4175',
    reuseExistingServer:true,
    timeout:20_000
  },
  projects:[
    {name:'chromium',use:{browserName:'chromium',launchOptions:{args:['--enable-unsafe-swiftshader']}}},
    {name:'webkit',use:{browserName:'webkit'}}
  ]
});
