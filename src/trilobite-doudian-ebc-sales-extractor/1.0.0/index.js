// TrilobiteDoudianEbcSalesExtractorPlugin
class TrilobiteDoudianEbcSalesExtractorPlugin {

    isMatch(str, rules) {
        return rules.some(rule => {
            if (rule.length === 1) {
                // 一维：严格相等
                return str === rule[0];
            } else if (rule.length === 2) {
                // 二维：同时包含两个字符串
                return str.includes(rule[0]) && str.includes(rule[1]);
            }
            return false;
        });
    }


    /**
     * 选择自然日日期 - Playwright 版本
     * @param {import('playwright').Page} page - Playwright 页面对象
     * @param {string|number|Date} date - 可选参数
     *   - 不传: 选择昨天
     *   - -1: 昨天, -2: 前天, 0: 今天, 1: 明天
     *   - '2026-03-01': 指定日期
     *   - new Date(): Date对象
     */
    async selectNaturalDate(page, date) {
        // 解析日期
        let targetDate;
        if (typeof date === 'number') {
            targetDate = new Date();
            targetDate.setDate(targetDate.getDate() + date);
        } else if (typeof date === 'string') {
            targetDate = new Date(date);
        } else if (date instanceof Date) {
            targetDate = date;
        } else {
            targetDate = new Date();
            targetDate.setDate(targetDate.getDate() - 1);
        }
        
        const targetYear = targetDate.getFullYear();
        const targetMonth = targetDate.getMonth() + 1;
        const targetDay = targetDate.getDate();
        
        //console.log(`🎯 目标日期: ${targetYear}-${targetMonth}-${targetDay}`);
        
        // 1. 悬停触发日历
        await page.locator('.ecom-radio-button-wrapper:nth-child(5)').hover();
        //console.log('✅ 已悬停触发日历');
        
        // 2. 等待日历面板出现
        await page.waitForSelector('.ecom-dorami-date-picker-picker-dropdown', { timeout: 5000 });
        await page.waitForTimeout(500);
        
        // 3. 调整年月（使用 evaluate 更可靠）
        await page.evaluate(async ({ year, month }) => {
            function sleep(ms) {
                return new Promise(resolve => setTimeout(resolve, ms));
            }
            async function adjust() {
                const yearBtn = document.querySelector('.ecom-picker-year-btn');
                const monthBtn = document.querySelector('.ecom-picker-month-btn');
                if (!yearBtn || !monthBtn) return;
                let currentYear = parseInt(yearBtn.textContent);
                let currentMonth = parseInt(monthBtn.textContent);
                if (currentYear === year && currentMonth === month) return;
                if (currentYear > year) {
                    document.querySelector('.ecom-picker-header-super-prev-btn')?.click();
                } else if (currentYear < year) {
                    document.querySelector('.ecom-picker-header-super-next-btn')?.click();
                } else if (currentMonth > month) {
                    document.querySelector('.ecom-picker-header-prev-btn')?.click();
                } else if (currentMonth < month) {
                    document.querySelector('.ecom-picker-header-next-btn')?.click();
                }
                await sleep(150);
                await adjust();
            }
            
            await adjust();
        }, { year: targetYear, month: targetMonth });
        
        await page.waitForTimeout(300);
        
        // 4. 选择日期 - 使用精确匹配
        // 方法：通过 title 属性精确匹配（title 包含完整日期）
        const dateStr = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
        const targetCell = page.locator(`.ecom-picker-cell-in-view[title="${dateStr}"]`);
        
        const exists = await targetCell.count();
        if (exists === 0) {
            return false;
        }
        
        await targetCell.click();
        //console.log(`✅ 已点击日期: ${targetDay}号`);
        
        // 5. 等待选择生效并关闭日历
        await page.waitForTimeout(300);
        await page.mouse.click(0, 0);
        
        //console.log(`✅ 成功选择日期: ${targetYear}-${targetMonth}-${targetDay}`);
        return true;
    }

    // TrilobiteJdEcommerceSDA
    async activate(context, command, args) {
        const { page, browser } = context;
        await page.goto(`https://compass.jinritemai.com/shop/merchandise-traffic`, {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        });
        await page.waitForTimeout(2000);
        const isSelectNaturalDate = await this.selectNaturalDate(page, '2026-03-01');

        if(isSelectNaturalDate) {
            // .ecom-table-row:nth-child(2) [class*="productId"]
        }
    }
}
// TrilobiteDoudianEbcSalesExtractorPlugin 
module.exports = TrilobiteDoudianEbcSalesExtractorPlugin;