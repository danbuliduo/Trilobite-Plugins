// 上传 repository 文件夹到腾讯云 COS
// 依赖：npm install cos-nodejs-sdk-v5 dotenv
require('dotenv').config();
const COS = require('cos-nodejs-sdk-v5');
const fs = require('fs');
const path = require('path');

const cos = new COS({
  SecretId: process.env.TENCENT_COS_SECRET_ID,
  SecretKey: process.env.TENCENT_COS_SECRET_KEY,
});

const Bucket = process.env.TENCENT_COS_BUCKET;
const Region = process.env.TENCENT_COS_REGION;
const LOCAL_DIR = path.join(__dirname, 'repository');
const COS_PREFIX = 'repository/'; // COS 目标前缀

function walkDir(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      walkDir(filePath, fileList);
    } else {
      fileList.push(filePath);
    }
  }
  return fileList;
}

async function uploadFile(localFile, cosKey) {
  return new Promise((resolve, reject) => {
    cos.sliceUploadFile({
      Bucket,
      Region,
      Key: cosKey,
      FilePath: localFile,
    }, (err, data) => {
      if (err) {
        console.error('上传失败:', localFile, err);
        reject(err);
      } else {
        console.log('上传成功:', cosKey);
        resolve(data);
      }
    });
  });
}

async function main() {
  if (!fs.existsSync(LOCAL_DIR)) {
    console.error('本地 repository 目录不存在');
    process.exit(1);
  }
  const files = walkDir(LOCAL_DIR);
  for (const file of files) {
    const relPath = path.relative(LOCAL_DIR, file).replace(/\\/g, '/');
    const cosKey = COS_PREFIX + relPath;
    await uploadFile(file, cosKey);
  }
  console.log('全部上传完成');
}

if (require.main === module) {
  main();
}
