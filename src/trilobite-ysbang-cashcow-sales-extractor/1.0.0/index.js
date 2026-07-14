// TrilobiteYsbangCashcowSalesExtractor - 药师帮摇钱树销售流水提取插件（高性能版）
class TrilobiteYsbangCashcowSalesExtractor {

    isMatch(str, rules) {
        return rules.some(rule => {
            if (rule.length === 1) {
                return str === rule[0];
            } else if (rule.length === 2) {
                return str.includes(rule[0]) && str.includes(rule[1]);
            }
            return false;
        });
    }

    normalizeDate(dateStr) {
        if (!dateStr) return null;
        
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            return dateStr;
        }
        
        let match = dateStr.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        if (match) {
            return `${match[1]}-${String(match[2]).padStart(2, '0')}-${String(match[3]).padStart(2, '0')}`;
        }
        
        match = dateStr.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
        if (match) {
            return `${match[1]}-${String(match[2]).padStart(2, '0')}-${String(match[3]).padStart(2, '0')}`;
        }
        
        match = dateStr.match(/(\d{4})(\d{2})(\d{2})/);
        if (match) {
            return `${match[1]}-${match[2]}-${match[3]}`;
        }
        
        const parsed = new Date(dateStr);
        if (!isNaN(parsed.getTime())) {
            const year = parsed.getFullYear();
            const month = String(parsed.getMonth() + 1).padStart(2, '0');
            const day = String(parsed.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        }
        
        return dateStr;
    }

    getTargetDates(args) {
        let { startDate, endDate, aggregation } = args || {};
        
        if (aggregation === undefined) aggregation = false;
        
        const today = new Date();
        const defaultDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        
        if (startDate) startDate = this.normalizeDate(startDate);
        if (endDate) endDate = this.normalizeDate(endDate);
        
        if (startDate && endDate) {
            return { startDate, endDate, aggregation };
        } else if (startDate && !endDate) {
            return { startDate, endDate: startDate, aggregation };
        } else if (!startDate && endDate) {
            return { startDate: endDate, endDate, aggregation };
        } else {
            return { startDate: defaultDate, endDate: defaultDate, aggregation };
        }
    }

    getDateRange(startDate, endDate) {
        const dates = [];
        const start = new Date(startDate);
        const end = new Date(endDate);
        const current = new Date(start);
        while (current <= end) {
            const year = current.getFullYear();
            const month = String(current.getMonth() + 1).padStart(2, '0');
            const day = String(current.getDate()).padStart(2, '0');
            dates.push(`${year}-${month}-${day}`);
            current.setDate(current.getDate() + 1);
        }
        return dates;
    }

    /**
     * 显示登录提示框
     */
    async showLoginPrompt(page, message) {
        await page.evaluate((msg) => {
            if (document.getElementById('trilobite-login-tip')) return;
            
            const style = document.createElement('style');
            style.id = 'trilobite-tip-style';
            style.innerHTML = `
                @keyframes trilobite-pulse {
                    0% { transform: translateX(-50%) scale(1); }
                    50% { transform: translateX(-50%) scale(1.02); }
                    100% { transform: translateX(-50%) scale(1); }
                }
            `;
            document.head.appendChild(style);
            
            const tipDiv = document.createElement('div');
            tipDiv.id = 'trilobite-login-tip';
            tipDiv.style.cssText = `
                position: fixed !important;
                top: 40px !important;
                left: 50% !important;
                background: #ffde59 !important;
                color: #000000 !important;
                padding: 16px 32px !important;
                border: 4px solid #000000 !important;
                z-index: 2147483647 !important;
                font-family: system-ui, -apple-system, sans-serif !important;
                pointer-events: none !important;
                display: flex !important;
                align-items: center !important;
                gap: 20px !important;
                box-shadow: 10px 10px 0px 0px rgba(0,0,0,1) !important;
                animation: trilobite-pulse 2s infinite ease-in-out !important;
                border-radius: 8px !important;
            `;
            tipDiv.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 4px;">
                    <div style="font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 2px; color: #555;">
                        药师帮 - 登录提示
                    </div>
                    <div style="font-size: 18px; font-weight: 900;">
                        ${msg}
                    </div>
                </div>
            `;
            document.body.appendChild(tipDiv);
        }, message);
    }

    async hideLoginPrompt(page) {
        await page.evaluate(() => {
            const tip = document.getElementById('trilobite-login-tip');
            const style = document.getElementById('trilobite-tip-style');
            if (tip) tip.remove();
            if (style) style.remove();
        });
    }

    async getAccountInfo(page) {
        return await page.evaluate(() => {
            const userInfoSpan = document.querySelector('span.user-info');
            return userInfoSpan ? userInfoSpan.innerText.trim() : '未知账号';
        });
    }

    /**
     * 处理登录（包含清除默认填充的账号密码）
     */
    async handleLogin(page, username, password) {
        const currentUrl = page.url();
        
        if (!currentUrl.startsWith('https://scm.ysbang.cn/provider.php/admin/public/login')) {
            return { needLogin: false, account: await this.getAccountInfo(page) };
        }
        
        // 如果有用户名密码，清除默认值并填入
        if (username && password) {
            // 等待输入框出现
            const usernameInput = await page.waitForSelector('input[type="text"]', { timeout: 5000 });
            const passwordInput = await page.waitForSelector('input[type="password"]', { timeout: 5000 });
            
            // 清除默认值并填入用户名
            await usernameInput.click({ clickCount: 3 });
            await usernameInput.press('Backspace');
            await usernameInput.type(username, { delay: 20 });
            
            // 清除默认值并填入密码
            await passwordInput.click({ clickCount: 3 });
            await passwordInput.press('Backspace');
            await passwordInput.type(password, { delay: 20 });
            
            await this.showLoginPrompt(page, '请手动输入验证码后点击登录，登录后将自动继续...');
        } else {
            await this.showLoginPrompt(page, '请手动完成登录，登录后将自动继续...');
        }
        
        // 等待登录完成（页面跳转或 user-info 出现）
        await page.waitForFunction(() => {
            return !window.location.href.includes('/public/login') || 
                   document.querySelector('span.user-info') !== null;
        }, { timeout: 300000 });
        
        await this.hideLoginPrompt(page);
        await page.waitForTimeout(500);
        return { needLogin: false, account: await this.getAccountInfo(page) };
    }

    /**
     * 等待 iframe 加载完成（使用元素出现判断）
     */
    async waitForIframeReady(page) {
        await page.waitForSelector('#appiframe-966Admin', { timeout: 10000 });
        
        await page.waitForFunction(() => {
            const iframe = document.getElementById('appiframe-966Admin');
            if (!iframe || !iframe.contentDocument) return false;
            const doc = iframe.contentDocument;
            if (doc.readyState !== 'complete') return false;
            const body = doc.body;
            if (!body || body.children.length === 0) return false;
            return true;
        }, { timeout: 10000 });
        
        await page.waitForTimeout(200);
    }

    /**
     * 选择时间范围并点击搜索（优化版）
     */
    async selectDateRangeAndSearch(page, startDate, endDate) {
        await this.waitForIframeReady(page);
        
        const frame = page.frameLocator('#appiframe-966Admin');
        
        // 点击日期选择器
        await frame.locator('.ant-picker-range').first().click();
        await page.waitForTimeout(100);
        
        // 设置开始时间
        await page.evaluate(({ start }) => {
            const iframe = document.getElementById('appiframe-966Admin');
            const doc = iframe.contentDocument;
            const inputs = doc.querySelectorAll('.ant-picker-range input');
            if (inputs[0]) {
                inputs[0].value = `${start} 00:00:00`;
                inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
            }
        }, { start: startDate });
        await page.waitForTimeout(100);
        
        // 确认开始时间
        await frame.locator('.ant-picker-dropdown .ant-btn-sm').first().click();
        await page.waitForTimeout(100);
        
        // 设置结束时间
        await page.evaluate(({ end }) => {
            const iframe = document.getElementById('appiframe-966Admin');
            const doc = iframe.contentDocument;
            const inputs = doc.querySelectorAll('.ant-picker-range input');
            if (inputs[1]) {
                inputs[1].value = `${end} 23:59:59`;
                inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
            }
        }, { end: endDate });
        await page.waitForTimeout(100);
        
        // 确认结束时间
        await frame.locator('.ant-picker-dropdown .ant-btn-sm').first().click();
        await page.waitForTimeout(100);
        
        // 点击搜索按钮，等待表格数据加载
        await frame.locator('.flex > .ant-btn').first().click();
        
        // 等待表格数据出现
        await frame.locator('.ant-table-tbody tr').first().waitFor({ timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(500);
        
        await this.waitForIframeReady(page);
        return true;
    }

    /**
     * 获取当前页数据
     */
    async fetchCurrentPageData(page) {
        await this.waitForIframeReady(page);
        
        return await page.evaluate(() => {
            const iframe = document.getElementById('appiframe-966Admin');
            if (!iframe || !iframe.contentDocument) return [];
            
            const doc = iframe.contentDocument;
            const rows = doc.querySelectorAll('.ant-table-tbody tr');
            const data = [];
            
            for (const row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length < 14) continue;
                
                const timeHtml = cells[1]?.innerHTML || '';
                const payMatch = timeHtml.match(/支付：([\d\-\:\s]+)/);
                const shipMatch = timeHtml.match(/出库：([\d\-\:\s]+)/);
                const refundMatch = timeHtml.match(/退款：([\d\-\:\s]+)/);
                
                const productHtml = cells[3]?.innerHTML || '';
                const productDivs = productHtml.match(/<div>(.*?)<\/div>/g) || [];
                const cleanDiv = (str) => str?.replace(/<\/?div>/g, '') || '';
                
                const pharmacyHtml = cells[9]?.innerHTML || '';
                const pharmacyDivs = pharmacyHtml.match(/<div>(.*?)<\/div>/g) || [];
                
                data.push({
                    orderId: cells[0]?.innerText?.trim() || '',
                    paymentTime: payMatch ? payMatch[1].trim() : '',
                    shipTime: shipMatch ? shipMatch[1].trim() : '',
                    refundTime: refundMatch ? refundMatch[1].trim() : '',
                    orderStatus: cells[2]?.innerText?.trim() || '',
                    productName: cleanDiv(productDivs[0]),
                    productSpec: cleanDiv(productDivs[1]),
                    manufacturer: cleanDiv(productDivs[2]),
                    approvalNumber: cleanDiv(productDivs[3]),
                    productCode: cells[4]?.innerText?.match(/商品编码：(\S+)/)?.[1] || '',
                    drugId: cells[4]?.innerText?.match(/药品ID：(\d+)/)?.[1] || '',
                    activityId: cells[4]?.innerText?.match(/活动ID：(\d+)/)?.[1] || '',
                    purchaseQuantity: cells[5]?.innerText?.trim() || '',
                    settlementPrice: cells[6]?.innerText?.trim() || '',
                    settlementAmount: cells[7]?.innerText?.trim() || '',
                    transactionPrice: cells[8]?.innerText?.trim() || '',
                    pharmacyName: cleanDiv(pharmacyDivs[0]),
                    pharmacyId: cleanDiv(pharmacyDivs[1]),
                    pharmacyAddress: cells[10]?.innerText?.trim() || '',
                    supplier: cells[11]?.innerText?.trim() || '',
                    distributor: cells[12]?.innerText?.trim() || '',
                    source: cells[13]?.innerText?.trim() || ''
                });
            }
            return data;
        });
    }

    /**
     * 获取总页数
     */
    async getTotalPages(page) {
        await this.waitForIframeReady(page);
        
        return await page.evaluate(() => {
            const iframe = document.getElementById('appiframe-966Admin');
            if (!iframe || !iframe.contentDocument) return 1;
            
            const doc = iframe.contentDocument;
            const totalText = doc.querySelector('.ant-pagination-total-text');
            if (totalText) {
                const match = totalText.innerText.match(/总共(\d+)条/);
                if (match) {
                    const total = parseInt(match[1]);
                    return Math.ceil(total / 10);
                }
            }
            
            const items = doc.querySelectorAll('.ant-pagination-item');
            if (items.length > 0) {
                const lastItem = items[items.length - 1];
                return parseInt(lastItem.innerText) || 1;
            }
            return 1;
        });
    }

    /**
     * 翻页到指定页（使用元素等待）
     */
    async goToPage(page, targetPage) {
        await this.waitForIframeReady(page);
        
        const success = await page.evaluate((pageNum) => {
            const iframe = document.getElementById('appiframe-966Admin');
            if (!iframe || !iframe.contentDocument) return false;
            
            const doc = iframe.contentDocument;
            const pagination = doc.querySelector('.ant-pagination');
            if (!pagination) return false;
            
            const items = pagination.querySelectorAll('.ant-pagination-item');
            for (const item of items) {
                if (parseInt(item.innerText) === pageNum) {
                    item.click();
                    return true;
                }
            }
            
            const jumper = pagination.querySelector('.ant-pagination-options-quick-jumper input');
            if (jumper) {
                jumper.value = pageNum;
                jumper.dispatchEvent(new Event('input', { bubbles: true }));
                jumper.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
                return true;
            }
            return false;
        }, targetPage);
        
        if (success) {
            // 等待新页面的表格数据出现
            const frame = page.frameLocator('#appiframe-966Admin');
            await frame.locator('.ant-table-tbody tr').first().waitFor({ timeout: 10000 }).catch(() => {});
            await page.waitForTimeout(200);
            await this.waitForIframeReady(page);
        }
        return success;
    }

    /**
     * 抓取单日所有页数据
     */
    async fetchAllPagesData(page, date) {
        const allOrders = [];
        const totalPages = await this.getTotalPages(page);
        
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (pageNum > 1) {
                await this.goToPage(page, pageNum);
            }
            
            const pageData = await this.fetchCurrentPageData(page);
            allOrders.push(...pageData);
        }
        
        return { [date]: allOrders };
    }

    /**
     * 抓取聚合数据
     */
    async fetchAggregatedData(page, startDate, endDate) {
        const allOrders = [];
        const totalPages = await this.getTotalPages(page);
        
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (pageNum > 1) {
                await this.goToPage(page, pageNum);
            }
            
            const pageData = await this.fetchCurrentPageData(page);
            allOrders.push(...pageData);
        }
        
        return { startDate, endDate, totalOrders: allOrders.length, orders: allOrders };
    }

    /**
     * 展开菜单并进入摇钱树销售流水页面
     */
    async navigateToSaleLog(page) {
        try {
            const cashcowMenu = page.locator('.iconfont.icon-a-money_tree_lineyaoqianshu').first();
            await cashcowMenu.waitFor({ timeout: 5000 });
            
            const isOpen = await page.evaluate(() => {
                const menus = document.querySelectorAll('.iconfont.icon-a-money_tree_lineyaoqianshu');
                if (menus.length === 0) return false;
                const menu = menus[0];
                const li = menu.closest('li');
                return li ? li.classList.contains('open') : false;
            });
            
            if (!isOpen) {
                await cashcowMenu.click();
                await page.waitForTimeout(200);
            }
            
            const saleLogMenu = page.locator('#ysbSideBar966Admin');
            await saleLogMenu.waitFor({ timeout: 5000 });
            await saleLogMenu.click();
            
            // 等待 iframe 出现
            await page.waitForSelector('#appiframe-966Admin', { timeout: 10000 });
            await this.waitForIframeReady(page);
            return true;
        } catch (error) {
            return false;
        }
    }

    async activate(context, command, args) {
        const { page } = context;
        const { startDate, endDate, aggregation, username, password } = args;
        
        // 跳转到药师帮后台
        await page.goto('https://scm.ysbang.cn/provider.php/admin', {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        });
        
        await page.waitForTimeout(500);
        
        // 处理登录
        const { account } = await this.handleLogin(page, username, password);
        
        // 导航到摇钱树销售流水页面
        await this.navigateToSaleLog(page);
        
        // 获取目标日期范围
        const { startDate: finalStartDate, endDate: finalEndDate, aggregation: finalAggregation } = this.getTargetDates({ startDate, endDate, aggregation });
        
        const resultBase = { account };
        
        if (finalAggregation) {
            await this.selectDateRangeAndSearch(page, finalStartDate, finalEndDate);
            const data = await this.fetchAggregatedData(page, finalStartDate, finalEndDate);
            return { ...resultBase, ...data };
        } else {
            const dates = this.getDateRange(finalStartDate, finalEndDate);
            const result = { ...resultBase };
            
            for (const date of dates) {
                await this.selectDateRangeAndSearch(page, date, date);
                const dayData = await this.fetchAllPagesData(page, date);
                Object.assign(result, dayData);
            }
            
            return result;
        }
    }
}

module.exports = TrilobiteYsbangCashcowSalesExtractor;