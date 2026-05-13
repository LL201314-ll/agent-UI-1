// check_and_run.js - Hermes Agent Desktop 启动检查脚本
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const projectRoot = __dirname;

// 修正后的关键文件路径（electron-vite 结构）
const criticalFiles = [
  'src/main/index.ts',
  'src/preload/index.ts',
  'src/renderer/index.html',
  'src/renderer/src/main.tsx',
  'src/renderer/src/App.tsx',
  'src/renderer/src/types/index.ts',
  'src/renderer/src/lib/deepseek.ts',
  'src/renderer/src/components/Chat/Message.tsx',
  'src/renderer/src/components/Layout/Layout.tsx',
  'src/renderer/src/components/Sidebar/AgentList.tsx',
  'src/renderer/src/components/Logs/LogPanel.tsx',
  'tailwind.config.js',
  'electron.vite.config.ts'
];

console.log('✅ 检查关键文件是否存在...\n');

let allExist = true;
criticalFiles.forEach(file => {
  const fullPath = path.join(projectRoot, file);
  if (!fs.existsSync(fullPath)) {
    console.warn(`❌ 文件缺失: ${file}`);
    allExist = false;
  } else {
    console.log(`✔ 文件存在: ${file}`);
  }
});

if (!allExist) {
  console.error('\n⚠️ 有文件缺失，请检查项目完整性');
} else {
  console.log('\n✅ 所有关键文件检查通过！');
}

// 检查 package.json scripts
console.log('\n📦 检查 npm scripts...');
const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf-8'));
const requiredScripts = ['dev', 'build'];
requiredScripts.forEach(script => {
  if (pkg.scripts[script]) {
    console.log(`✔ script "${script}": ${pkg.scripts[script]}`);
  } else {
    console.error(`❌ 缺少 script: ${script}`);
  }
});

// Tailwind 检查
console.log('\n🎨 检查 TailwindCSS...');
const tailwindFile = path.join(projectRoot, 'src/renderer/src/index.css');
if (fs.existsSync(tailwindFile)) {
  const content = fs.readFileSync(tailwindFile, 'utf-8');
  if (content.includes('@tailwind base')) {
    console.log('✔ TailwindCSS 已正确导入');
  } else {
    console.warn('⚠️ Tailwind 未正确导入，请检查 src/renderer/src/index.css');
  }
} else {
  console.warn('⚠️ index.css 文件不存在');
}

// 检查依赖是否安装
console.log('\n📚 检查 node_modules...');
const nodeModulesPath = path.join(projectRoot, 'node_modules');
if (!fs.existsSync(nodeModulesPath)) {
  console.error('❌ node_modules 不存在，请先运行 npm install');
  process.exit(1);
}

// 检查关键依赖
const criticalDeps = ['react', 'electron', 'framer-motion', 'react-markdown', '@xyflow/react'];
criticalDeps.forEach(dep => {
  const depPath = path.join(nodeModulesPath, dep);
  if (fs.existsSync(depPath)) {
    console.log(`✔ 依赖已安装: ${dep}`);
  } else {
    console.warn(`⚠️ 依赖未安装: ${dep}`);
  }
});

// 启动开发服务器
console.log('\n🚀 启动 electron-vite 开发服务器...');
console.log('💡 提示: electron-vite dev 会同时启动 Vite 和 Electron\n');

const dev = exec('npm run dev', { cwd: projectRoot, env: { ...process.env, FORCE_COLOR: '1' } });
dev.stdout.on('data', data => process.stdout.write(data));
dev.stderr.on('data', data => process.stderr.write(data));

dev.on('close', code => {
  console.log(`\n进程退出，代码: ${code}`);
});

// 处理 Ctrl+C
process.on('SIGINT', () => {
  console.log('\n正在关闭...');
  dev.kill();
  process.exit(0);
});
