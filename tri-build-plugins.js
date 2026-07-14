#!/usr/bin/env node

/**
 * 插件批量压缩脚本
 * 扫描 src 目录下的插件源码，按版本压缩到 repository 目录
 * 
 * 目录结构转换：
 * src/                          →  repository/
 *   ├── plugin-a/               →    ├── plugin-a/
 *   │   ├── 1.0.0/              →    │   └── 1.0.0.zip
 *   │   │   ├── index.js        →    └── plugin-b/
 *   │   │   └── package.json    →        └── 1.0.0.zip
 *   │   └── 1.1.0/
 *   └── plugin-b/
 *       └── 1.0.0/
 */

const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const crypto = require('crypto');

// ==================== 配置 ====================
const SRC_DIR = path.join(__dirname, 'src');
const REPO_DIR = path.join(__dirname, 'repository');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const REPO_MANIFEST_PATH = path.join(REPO_DIR, 'manifest.json');

// ==================== 工具函数 ====================

/**
 * 确保目录存在
 * @param {string} dirPath - 目录路径
 */
function ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

/**
 * 获取目录下所有子目录名称
 * @param {string} dirPath - 目录路径
 * @returns {string[]} 子目录名称数组
 */
function getSubDirectories(dirPath) {
    if (!fs.existsSync(dirPath)) return [];
    
    return fs.readdirSync(dirPath, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);
}

/**
 * 解析语义化版本号，用于比较
 * @param {string} version - 版本号字符串
 * @returns {number[]} 版本号数组 [major, minor, patch]
 */
function parseVersion(version) {
    const parts = version.split('.').map(Number);
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

/**
 * 比较两个版本号，返回较大者
 * @param {string} v1 - 版本号1
 * @param {string} v2 - 版本号2
 * @returns {string} 较大的版本号
 */
function getHigherVersion(v1, v2) {
    const arr1 = parseVersion(v1);
    const arr2 = parseVersion(v2);
    
    for (let i = 0; i < 3; i++) {
        if (arr1[i] > arr2[i]) return v1;
        if (arr1[i] < arr2[i]) return v2;
    }
    return v1;
}

/**
 * 计算文件的 SHA256 校验和
 * @param {string} filePath - 文件路径
 * @returns {string} SHA256 哈希值
 */
function computeSha256(filePath) {
    const buffer = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * 压缩目录为 zip 文件
 * @param {string} sourceDir - 源目录路径
 * @param {string} outputPath - 输出 zip 文件路径
 * @returns {Promise<Object>} 压缩结果 { size, sha256 }
 */
async function zipDirectory(sourceDir, outputPath) {
    return new Promise((resolve, reject) => {
        ensureDir(path.dirname(outputPath));
        
        const output = fs.createWriteStream(outputPath);
        const archive = archiver('zip', { zlib: { level: 9 } });
        
        output.on('close', () => {
            const size = archive.pointer();
            const sha256 = computeSha256(outputPath);
            resolve({ size, sha256 });
        });
        
        archive.on('error', (err) => reject(err));
        
        archive.pipe(output);
        archive.directory(sourceDir, false); // false 表示不保留根目录名
        archive.finalize();
    });
}

/**
 * 扫描单个插件，获取所有版本信息
 * @param {string} pluginDirPath - 插件目录路径
 * @param {string} pluginId - 插件ID（目录名）
 * @returns {Object|null} 插件信息对象
 */
function scanPluginVersions(pluginDirPath, pluginId) {
    const versionDirs = getSubDirectories(pluginDirPath);
    
    if (versionDirs.length === 0) {
        console.warn(`⚠️  插件 [${pluginId}] 没有找到任何版本目录，已跳过`);
        return null;
    }
    
    const versions = [];
    let lastVersion = null;
    
    for (const versionDir of versionDirs) {
        const packageJsonPath = path.join(pluginDirPath, versionDir, 'package.json');
        
        if (!fs.existsSync(packageJsonPath)) {
            console.warn(`⚠️  插件 [${pluginId}] 版本 [${versionDir}] 缺少 package.json，已跳过`);
            continue;
        }
        
        let packageJson;
        try {
            const content = fs.readFileSync(packageJsonPath, 'utf-8');
            packageJson = JSON.parse(content);
        } catch (err) {
            console.error(`❌ 插件 [${pluginId}] 版本 [${versionDir}] package.json 解析失败:`, err.message);
            continue;
        }
        
        // 校验：package.json 中的 name 必须与插件目录名一致
        if (packageJson.name !== pluginId) {
            console.error(`❌ 插件 [${pluginId}] 版本 [${versionDir}] 校验失败: package.json 中的 name (${packageJson.name}) 与目录名 (${pluginId}) 不一致`);
            continue;
        }
        
        // 校验：package.json 中的 version 必须与版本目录名一致
        if (packageJson.version !== versionDir) {
            console.error(`❌ 插件 [${pluginId}] 版本 [${versionDir}] 校验失败: package.json 中的 version (${packageJson.version}) 与目录名 (${versionDir}) 不一致`);
            continue;
        }
        
        versions.push(versionDir);
        
        if (lastVersion === null) {
            lastVersion = versionDir;
        } else {
            lastVersion = getHigherVersion(lastVersion, versionDir);
        }
        
        console.log(`   📦 发现版本: ${versionDir}`);
    }
    
    if (versions.length === 0) {
        console.warn(`⚠️  插件 [${pluginId}] 没有有效的版本，已跳过`);
        return null;
    }
    
    // 排序版本号（升序）
    versions.sort((a, b) => {
        const arrA = parseVersion(a);
        const arrB = parseVersion(b);
        for (let i = 0; i < 3; i++) {
            if (arrA[i] !== arrB[i]) return arrA[i] - arrB[i];
        }
        return 0;
    });
    
    // 读取最新版本的 package.json 获取插件元信息
    const latestVersionPath = path.join(pluginDirPath, lastVersion, 'package.json');
    const latestPackageJson = JSON.parse(fs.readFileSync(latestVersionPath, 'utf-8'));
    
    return {
        id: pluginId,
        author: latestPackageJson.author || '',
        last_version: lastVersion,
        versions: versions,
        name: latestPackageJson.name || pluginId,
        description: latestPackageJson.description || '',
        tags: latestPackageJson.tags || []
    };
}

/**
 * 压缩单个插件的所有版本
 * @param {string} pluginId - 插件ID
 * @param {string} srcPluginPath - src 中的插件路径
 * @param {string} repoPluginPath - repository 中的插件路径
 * @param {Object} versionInfo - 版本信息（可选，用于记录压缩结果）
 * @returns {Promise<Object>} 压缩结果统计
 */
async function compressPluginVersions(pluginId, srcPluginPath, repoPluginPath, versionInfo = null) {
    const versionDirs = getSubDirectories(srcPluginPath);
    const results = { success: [], failed: [] };
    
    for (const version of versionDirs) {
        const srcVersionPath = path.join(srcPluginPath, version);
        const zipPath = path.join(repoPluginPath, `${version}.zip`);
        
        // 检查是否有 package.json（确保是有效的版本目录）
        const packageJsonPath = path.join(srcVersionPath, 'package.json');
        if (!fs.existsSync(packageJsonPath)) {
            console.log(`   ⏭️  跳过非版本目录: ${version}`);
            continue;
        }
        
        try {
            console.log(`   📦 压缩中: ${version} → ${version}.zip`);
            const { size, sha256 } = await zipDirectory(srcVersionPath, zipPath);
            
            // 可选：同时保存校验和文件
            const sha256Path = path.join(repoPluginPath, `${version}.zip.sha256`);
            fs.writeFileSync(sha256Path, sha256);
            
            results.success.push({ version, size, sha256 });
            console.log(`   ✅ 压缩成功: ${version}.zip (${(size / 1024).toFixed(2)} KB)`);
        } catch (err) {
            console.error(`   ❌ 压缩失败: ${version} - ${err.message}`);
            results.failed.push({ version, error: err.message });
        }
    }
    
    return results;
}

/**
 * 读取现有的 manifest.json（从根目录）
 * @returns {Object} manifest 对象
 */
function readManifest() {
    if (!fs.existsSync(MANIFEST_PATH)) {
        return {
            version: "1.0.0",
            updated: new Date().toISOString(),
            plugins: []
        };
    }
    
    try {
        const content = fs.readFileSync(MANIFEST_PATH, 'utf-8');
        return JSON.parse(content);
    } catch (err) {
        console.error('❌ 读取 manifest.json 失败:', err.message);
        return {
            version: "1.0.0",
            updated: new Date().toISOString(),
            plugins: []
        };
    }
}

/**
 * 写入 manifest.json 到指定路径（紧凑格式，数组保持单行）
 * @param {Object} manifest - manifest 对象
 * @param {string} outputPath - 输出文件路径
 */
function writeManifest(manifest, outputPath) {
    manifest.updated = new Date().toISOString();
    
    // 标准 JSON 格式化
    const json = JSON.stringify(manifest, null, 2);
    
    // 将多行数组压缩为单行（处理 versions 和 tags）
    const compressed = json.replace(/\[\s+([^[\]]*?)\s+\]/gs, (match, content) => {
        const compressedContent = content.trim().split(/\s+/).join(' ');
        return `[${compressedContent}]`;
    });
    
    // 确保输出目录存在
    ensureDir(path.dirname(outputPath));
    fs.writeFileSync(outputPath, compressed, 'utf-8');
    console.log(`📄 manifest.json 已写入: ${outputPath}`);
}

/**
 * 清理 repository 目录中的旧 zip 文件（可选）
 * @param {string} repoPluginPath - repository 中的插件路径
 * @param {string[]} validVersions - 有效的版本列表
 */
function cleanOldZips(repoPluginPath, validVersions) {
    if (!fs.existsSync(repoPluginPath)) return;
    
    const files = fs.readdirSync(repoPluginPath);
    for (const file of files) {
        if (file.endsWith('.zip')) {
            const version = file.replace('.zip', '');
            if (!validVersions.includes(version)) {
                const filePath = path.join(repoPluginPath, file);
                fs.unlinkSync(filePath);
                console.log(`   🗑️  删除过期文件: ${file}`);
                
                // 同时删除校验和文件
                const sha256Path = filePath + '.sha256';
                if (fs.existsSync(sha256Path)) {
                    fs.unlinkSync(sha256Path);
                }
            }
        }
    }
}

// ==================== 主函数 ====================

async function main() {
    console.log('🚀 开始批量压缩插件...\n');
    
    // 检查 src 目录是否存在
    if (!fs.existsSync(SRC_DIR)) {
        console.error(`❌ 错误: src 目录不存在: ${SRC_DIR}`);
        console.log('💡 提示: 请在脚本所在目录下创建 src 文件夹，并按规范放置插件源码');
        process.exit(1);
    }
    
    // 获取所有插件目录
    const pluginDirs = getSubDirectories(SRC_DIR);
    
    if (pluginDirs.length === 0) {
        console.warn('⚠️  src 目录下没有找到任何插件目录');
        return;
    }
    
    console.log(`📁 发现 ${pluginDirs.length} 个插件:\n`);
    
    // 准备 repository 目录
    ensureDir(REPO_DIR);
    
    // 扫描所有插件，获取版本信息
    const plugins = [];
    const compressResults = {};
    
    for (const pluginId of pluginDirs) {
        const srcPluginPath = path.join(SRC_DIR, pluginId);
        const repoPluginPath = path.join(REPO_DIR, pluginId);
        
        console.log(`🔍 处理插件: ${pluginId}`);
        
        // 确保 repository 中的插件目录存在
        ensureDir(repoPluginPath);
        
        // 扫描版本信息
        const pluginInfo = scanPluginVersions(srcPluginPath, pluginId);
        if (!pluginInfo) {
            console.log(`   ⚠️  跳过无效插件\n`);
            continue;
        }
        
        plugins.push(pluginInfo);
        
        // 压缩所有版本
        const result = await compressPluginVersions(pluginId, srcPluginPath, repoPluginPath, pluginInfo);
        compressResults[pluginId] = result;
        
        // 清理过期的 zip 文件
        cleanOldZips(repoPluginPath, pluginInfo.versions);
        
        console.log(`   📊 压缩完成: 成功 ${result.success.length} 个, 失败 ${result.failed.length} 个\n`);
    }
    
    if (plugins.length === 0) {
        console.log('⚠️  没有有效的插件，跳过 manifest 生成');
        return;
    }
    
    // 读取现有 manifest（保留版本号等配置）
    const existingManifest = readManifest();
    
    // 构建新的 manifest
    const newManifest = {
        version: existingManifest.version || "1.0.0",
        updated: new Date().toISOString(),
        plugins: plugins
    };
    
    // 写入 manifest.json 到根目录
    writeManifest(newManifest, MANIFEST_PATH);
    
    // 同时复制 manifest.json 到 repository 目录
    writeManifest(newManifest, REPO_MANIFEST_PATH);
    
    // 输出统计信息
    console.log('📊 统计信息:');
    console.log(`   - 扫描到插件数量: ${plugins.length}`);
    console.log(`   - 总版本数: ${plugins.reduce((sum, p) => sum + p.versions.length, 0)}`);
    
    const totalSuccess = Object.values(compressResults).reduce((sum, r) => sum + r.success.length, 0);
    const totalFailed = Object.values(compressResults).reduce((sum, r) => sum + r.failed.length, 0);
    console.log(`   - 压缩成功: ${totalSuccess} 个`);
    console.log(`   - 压缩失败: ${totalFailed} 个`);
    
    console.log('\n✨ 构建完成！');
    console.log(`\n📁 repository 目录结构:`);
    console.log(`   ${REPO_DIR}/`);
    console.log(`   ├── manifest.json`);
    for (const plugin of plugins) {
        console.log(`   └── ${plugin.id}/`);
        for (const version of plugin.versions) {
            console.log(`       └── ${version}.zip`);
        }
    }
}

// ==================== 执行 ====================
if (require.main === module) {
    main().catch(err => {
        console.error('❌ 执行失败:', err);
        process.exit(1);
    });
}

module.exports = { zipDirectory, computeSha256, compressPluginVersions };