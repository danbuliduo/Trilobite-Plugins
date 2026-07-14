// 交互式监听 tri install 命令
// 依赖：npm install readline axios adm-zip minimist
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const axios = require('axios');

const manifest = require('../manifest.json');
require('dotenv').config();

const Bucket = process.env.TENCENT_COS_BUCKET;
const Region = process.env.TENCENT_COS_REGION;
const COS_PREFIX = 'repository/';

function getPluginInfo(pluginId) {
  return manifest.plugins.find(p => p.id === pluginId);
}

function getZipUrl(pluginId, version) {
  return `https://${Bucket}.cos.${Region}.myqcloud.com/${COS_PREFIX}${pluginId}/${version}.zip`;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function downloadZip(url, dest) {
  const writer = fs.createWriteStream(dest);
  const response = await axios({
    url,
    method: 'GET',
    responseType: 'stream',
  });
  response.data.pipe(writer);
  return new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

async function handleInstall(pluginId, versionArg) {
  const pluginInfo = getPluginInfo(pluginId);
  if (!pluginInfo) {
    console.error('插件不存在:', pluginId);
    return;
  }
  const version = versionArg || pluginInfo.last_version;
  if (!pluginInfo.versions.includes(version)) {
    console.error('插件无此版本:', version);
    return;
  }
  const zipUrl = getZipUrl(pluginId, version);
  const tmpZip = path.join(__dirname, `${pluginId}-${version}.zip`);
  const destDir = path.join(__dirname, 'plugins', pluginId);
  ensureDir(destDir);
  console.log('下载中:', zipUrl);
  await downloadZip(zipUrl, tmpZip);
  console.log('解压中:', tmpZip);
  const zip = new AdmZip(tmpZip);
  zip.extractAllTo(destDir, true);
  fs.unlinkSync(tmpZip);
  console.log('安装完成:', destDir);
}

function startInteractive() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'tri> '
  });
  rl.prompt();
  rl.on('line', async (line) => {
    const input = line.trim();
    if (input === 'exit' || input === 'quit') {
      rl.close();
      return;
    }
    const match = input.match(/^install\s+(\S+)(?:\s+(\S+))?/);
    if (match) {
      const pluginId = match[1];
      const version = match[2];
      await handleInstall(pluginId, version);
    } else {
      console.log('用法: install <plugin-id> [version] 或 exit 退出');
    }
    rl.prompt();
  });
  rl.on('close', () => {
    console.log('Bye.');
    process.exit(0);
  });
}

if (require.main === module) {
  startInteractive();
}
