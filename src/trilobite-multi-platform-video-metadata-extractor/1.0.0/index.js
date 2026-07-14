/**
 * 抖音短视频热度信息提取插件
 * 用于从抖音视频页面提取点赞、评论、收藏、分享等数据
 */
class TrilobiteMultiPlatformVideoMetadataExtractorPlugin {

    /**
     * 将抖音的短数字格式转换为实际数字
     * @param {string} text - 抖音格式的数字字符串，例如 '1.2w', '3.5k', '456万'
     * @returns {number} 转换后的实际数字，无效输入返回 0
     * @example
     * parseDouyinNumber('1.2w') // 12000
     * parseDouyinNumber('3.5k') // 3500
     * parseDouyinNumber('456万')  // 4560000
     */
    parseDouyinNumber(text) {
        if (!text) return 0;
        // 提取数字和单位
        const match = String(text).match(/([\d.]+)\s*([wW万kK千])?/);
        if (!match) return 0;
        let num = parseFloat(match[1]);
        if (isNaN(num)) return 0;
        const unit = match[2]?.toLowerCase();
        if (unit === 'w' || unit === '万') return Math.round(num * 10000);
        if (unit === 'k' || unit === '千') return Math.round(num * 1000);
        return Math.round(num);
    }

    /**
     * 从抖音视频页面提取视频热度数据
     * @param {import('playwright').Page} page - Playwright 浏览器页面实例
     * @param {string} url - 抖音视频完整URL
     * @returns {Promise<Object|false>} 返回视频数据对象，如果URL无效或视频不存在则返回 false
     * @returns {string} return.url - 视频链接
     * @returns {string} return.accountName - 发布者账号名称
     * @returns {string} return.title - 发布标题
     * @returns {string} return.publishTime - 发布时间（格式：YYYY-MM-DD HH:mm）
     * @returns {number} return.likes - 点赞数
     * @returns {number} return.comments - 评论数
     * @returns {number} return.favorites - 收藏数
     * @returns {number} return.shares - 分享数
     */
    async extractWeixinVideoData(page, url) {
        // 验证是否为微信视频号链接
        const weixinVideoPatterns = [
            /^https?:\/\/channels\.weixin\.qq\.com\/finder-preview\/pages\/sph\?id=/,
            /^https?:\/\/weixin\.qq\.com\/sph\//,
            /^https?:\/\/channels\.weixin\.qq\.com\/sph\//
        ];
        const isWeixinUrl = weixinVideoPatterns.some(pattern => pattern.test(url));
        if (!isWeixinUrl) {
            return false;
        }

        // 访问页面
        await page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        });

        // 等待页面关键元素加载，判断视频是否存在
        const result = await Promise.race([
            // 等待作者名称元素出现（表示视频存在）
            page.locator('div.author-name').waitFor({ 
                state: 'attached', 
                timeout: 10000 
            }).then(() => ({ type: 'valid' })),
            // 等待错误提示或页面空白判断
            page.locator('div.error-page, .error-tip, .page-error').waitFor({ 
                state: 'attached', 
                timeout: 10000 
            }).then(() => ({ type: 'invalid' })).catch(() => ({ type: 'unknown' }))
        ]).catch(() => ({ type: 'unknown' }));

        // 如果视频不存在或页面无效
        if (result.type === 'invalid' || result.type === 'unknown') {
            return result.type;
        }

        /**
         * 通过CSS选择器安全获取元素文本
         * @param {string} selector - CSS选择器
         * @param {number} [timeout=5000] - 超时时间（毫秒）
         * @returns {Promise<string>} 元素文本内容，失败返回空字符串
         */
        async function getTextBySelector(selector, timeout = 5000) {
            try {
                const locator = page.locator(selector);
                const text = await locator.textContent({ timeout });
                return text ? text.trim() : '';
            } catch (e) {
                console.warn(`CSS选择器获取失败: ${selector}`, e.message);
                return '';
            }
        }

        // 定义CSS选择器
        const selectors = {
            accountName: 'div.author-name',
            title: 'div.feed-desc-wrap',
            publishTime: 'div.feed-create-time-wrap',
            likes: '.operate-item:nth-child(1) > .operate-item-text',
            comments: '.operate-item:nth-child(4) > .operate-item-text',
            favorites: '.operate-item:nth-child(3) > .operate-item-text',
            shares: '.operate-item:nth-child(2) > .operate-item-text'
        };

        // 获取各项数据
        const accountName = await getTextBySelector(selectors.accountName);
        const title = await getTextBySelector(selectors.title);
        const publishTimeText = await getTextBySelector(selectors.publishTime);
        const likesText = await getTextBySelector(selectors.likes);
        const commentsText = await getTextBySelector(selectors.comments);
        const favoritesText = await getTextBySelector(selectors.favorites);
        const sharesText = await getTextBySelector(selectors.shares);

        // 转换数字格式（视频号可能也使用类似的简写格式）
        const likes = this.parseDouyinNumber(likesText);
        const comments = this.parseDouyinNumber(commentsText);
        const favorites = this.parseDouyinNumber(favoritesText);
        const shares = this.parseDouyinNumber(sharesText);
        
        // 解析发布时间（格式：YYYY-MM-DD HH:mm）
        const fullTimeMatch = publishTimeText.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        const publishTime = fullTimeMatch ? fullTimeMatch[0] : "";

        return {
            url, 
            accountName,
            title,
            publishTime,
            likes,
            comments,
            favorites,
            shares
        };
    }

    /**
     * 从抖音视频页面提取视频热度数据
     * @param {import('playwright').Page} page - Playwright 浏览器页面实例
     * @param {string} url - 抖音视频完整URL
     * @returns {Promise<Object|false>} 返回视频数据对象，如果URL无效或视频不存在则返回 false
     * @returns {string} return.url - 视频链接
     * @returns {string} return.accountName - 发布者账号名称
     * @returns {string} return.title - 发布标题
     * @returns {string} return.publishTime - 发布时间（格式：YYYY-MM-DD HH:mm）
     * @returns {number} return.likes - 点赞数
     * @returns {number} return.comments - 评论数
     * @returns {number} return.favorites - 收藏数
     * @returns {number} return.shares - 分享数
     */
    async extractDouyinVideoData(page, url) {
        const douyinVideoPatterns = [
            /^https?:\/\/(?:www\.)?douyin\.com\/video\//,
            /^https?:\/\/(?:www\.)?douyin\.com\/user\/[^\/]+\/video\/\d+/,
            /^https?:\/\/v\.douyin\.com\/[A-Za-z0-9]+\/?/
        ];
        const isDyUrl = douyinVideoPatterns.some(pattern => pattern.test(url));
        if(!isDyUrl) {
            return 'invalid';
        }

        await page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: 60000 // 1分钟超时
        });
        // 同时等待两个条件：要么右侧容器出现，要么"视频不存在"出现
        const result = await Promise.race([
            // 条件1：等待右侧容器
            page.locator("xpath=//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[2]/div[2]/span[1]").waitFor({ 
                state: 'attached', 
                timeout: 10000 
            }).then(() => ({ type: 'valid' })),
            // 条件2：等待"视频不存在"提示
            page.locator('xpath=//*[@id="douyin-right-container"]/DIV[2]/DIV[1]/DIV[1]/P[1]')
                .waitFor({ 
                    state: 'attached', 
                    timeout: 10000 
                })
                .then(async (locator) => {
                    const text = await locator.textContent();
                    return text?.includes('不存在') ? { type: 'invalid' } : { type: 'invalid' };
                })
        ]).catch(() => ({ type: 'unknown' }));
        // 超时或其他错误
        if (result.type === 'invalid' ||  result.type === 'unknown') {
            return result.type;
        }
        // 等待右侧容器加载完毕（Playwright 推荐使用 locator 形式）
        //await page.locator('#douyin-right-container').waitFor({ state: 'attached', timeout: 60000 });
        const selectors = {
            accountName: "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[2]/div[1]/div[1]/div[2]/a[1]/div[1]/span[1]/span[1]/span[1]/span[1]/span[1]/span[1]",
            publishTime: "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[2]/div[2]/span[1]",
            title:       "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[1]/div[1]/h1[1]",
            likes:       "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[2]/div[1]/div[1]/span[1]",
            comments:    "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[2]/div[1]/div[2]/span[1]",
            favorites:   "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[2]/div[1]/div[3]/span[1]",
            shares:      "//*[@id='douyin-right-container']/div[2]/div[1]/div[1]/div[1]/div[3]/div[1]/div[2]/div[1]/div[4]/span[1]"
        };
        /**
         * 通过 XPath 安全获取元素文本
         * @param {string} xpath - XPath 表达式
         * @param {number} [timeout=5000] - 超时时间（毫秒）
         * @returns {Promise<string>} 元素文本内容，失败返回空字符串
         */
        async function getTextByXPath(xpath, timeout = 5000) {
            try {
                const locator = page.locator(`xpath=${xpath}`);
                const text = await locator.textContent({ timeout });
                return text ? text.trim() : '';
            } catch (e) {
                return '';
            }
        }

        const accountName = await getTextByXPath(selectors.accountName);
        const title = await getTextByXPath(selectors.title);
        const publishTimeText = await getTextByXPath(selectors.publishTime);
        const likesText = await getTextByXPath(selectors.likes);
        const commentsText = await getTextByXPath(selectors.comments);
        const favoritesText = await getTextByXPath(selectors.favorites);
        const sharesText = await getTextByXPath(selectors.shares);

        const likes = this.parseDouyinNumber(likesText);
        const comments = this.parseDouyinNumber(commentsText);
        const favorites = this.parseDouyinNumber(favoritesText);
        const shares = this.parseDouyinNumber(sharesText);
        
        const fullTimeMatch = publishTimeText.match(/\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/);
        const publishTime = fullTimeMatch ? fullTimeMatch[0] : "";

        return {
            url, 
            accountName,
            title,
            publishTime,
            likes,
            comments,
            favorites,
            shares
        };
    }

    /**
     * 插件激活入口
     * @param {Object} context - 插件上下文对象
     * @param {import('playwright').Page} context.page - Playwright 页面实例
     * @param {Object} context.context - 浏览器上下文实例（如有）
     * @param {string} command - 触发的命令名称
     * @param {Object} args - 启动参数
     * @param {string[]} args.urls - 需要提取的抖音视频链接数组
     * @returns {Promise<{result: string, data: Object}>} 执行结果
     * @returns {string} return.result - 执行状态：'success' 或 'invalid'
     * @returns {Object} return.data - 以 URL 为键的视频数据映射
     */
    async activate(context, command, args) {
        const { page } = context;
        let data = {
            access: {},
            exception: {}
        };
        if (Array.isArray(args.urls) && args.urls.length > 0) {
            for (const url of args.urls) {
                try {    
                    let meta;
                    // 判断URL类型，选择对应的解析方法
                    if (url.includes('douyin.com') || url.includes('v.douyin.com')) {
                        meta = await this.extractDouyinVideoData(page, url);
                    } else if (url.includes('weixin.qq.com') || url.includes('channels.weixin.qq.com')) {
                        meta = await this.extractWeixinVideoData(page, url);
                    } else {
                        data.exception[url] = 'unsupported_url_type';
                        continue;
                    }
                    // ------
                    if (meta === 'invalid' || meta === 'unknown') {
                        data.exception[url] = meta;
                    } else  {
                        data.access[url] = meta;
                    }
                } catch (error) {
                    data.exception[url] = 'error';
                }
            }
            // 提醒：你这里原本返回的是 result: 'invalid'，如果这是业务逻辑设定则保留，否则建议改为 'success'
            return { result: 'success', data }; 
        }
        return { result: 'invalid', data: {} };
    }
}

module.exports = TrilobiteMultiPlatformVideoMetadataExtractorPlugin;