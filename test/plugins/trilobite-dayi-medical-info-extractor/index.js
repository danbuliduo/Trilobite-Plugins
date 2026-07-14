// TrilobiteDayiOrgCnDisease
class TrilobiteDayiOrgCnDisease {

    async activate(context, command, args) {
        // 注意：这里需要拿到 browserContext 来监听新页面的创建
        const { page } = context;
        // 尝试从 page 获取上下文，如果 context 结构不同，请确保能访问到 browserContext
        const browserContext = page.context(); 
        const results = {};

        for (const keyword of args) {
            try {
                console.log(`正在处理: ${keyword}`);

                // 1. 在当前页搜索
                const searchUrl = `https://www.dayi.org.cn/search?keyword=${encodeURIComponent(keyword)}&type=disease`;
                await page.goto(searchUrl, { waitUntil: 'domcontentloaded' });

                const firstResultSelector = 'div.public-node:nth-child(1)';
                await page.waitForSelector(firstResultSelector, { timeout: 10000 });

                // 2. 关键步骤：捕获点击后弹出的新页面
                const [newPage] = await Promise.all([
                    browserContext.waitForEvent('page'),    // 等待新页面对象创建
                    page.click(firstResultSelector)         // 触发点击
                ]);

                // 3. 在新页面上操作
                await newPage.waitForLoadState('domcontentloaded');
                
                // 等待详情页特有元素出现
                try {
                    await newPage.waitForSelector('.field-container', { timeout: 15000 });
                    
                    const structuredContent = await newPage.evaluate(() => {
                        const containers = Array.from(document.querySelectorAll('.field-container'));
                        return containers.map(container => {
                            const sectionTitle = container.querySelector('h2')?.innerText.trim() || '详情';
                            const elements = Array.from(container.querySelectorAll('span, p'));
                            
                            const nodes = elements
                                .map(el => ({
                                    type: el.tagName.toLowerCase() === 'span' ? 'sub_title' : 'paragraph',
                                    text: el.innerText.trim()
                                }))
                                .filter(item => item.text.length > 0);

                            return { section: sectionTitle, nodes: nodes };
                        });
                    });

                    results[keyword] = structuredContent;
                } catch (e) {
                    results[keyword] = "未发现详情内容(.field-container)";
                }

                // 4. 重要：关闭新标签页，否则内存会溢出
                await newPage.close();

            } catch (error) {
                console.error(`处理 ${keyword} 出错:`, error.message);
                results[keyword] = `Error: ${error.message}`;
            }
        }

        return results;
    }
}

module.exports = TrilobiteDayiOrgCnDisease;