// TrilobiteJbpVarietyAnalysisExtractor - JBP品种分析数据提取插件
class TrilobiteJbpVarietyAnalysisExtractor {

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

    /**
     * 获取两个日期之间的所有日期
     */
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
     * 导航到品种分析页面
     */
    async navigateToVarietyAnalysis(page) {
        try {
            // 等待页面加载
            await page.waitForTimeout(3000);
            
            // 查找"商品管理"菜单并点击展开
            const productMenu = page.locator('.layui-nav-item:has-text("商品管理")');
            if (await productMenu.count() > 0) {
                const isExpanded = await productMenu.evaluate(el => el.classList.contains('layui-nav-itemed'));
                if (!isExpanded) {
                    await productMenu.click();
                    await page.waitForTimeout(500);
                }
            }
            
            // 点击"品种分析"子菜单
            const varietyAnalysis = page.locator('a:has-text("品种分析")');
            if (await varietyAnalysis.count() > 0) {
                await varietyAnalysis.click();
                await page.waitForTimeout(3000);
                return true;
            }
            
            return false;
        } catch (error) {
            return false;
        }
    }

    /**
     * 等待品种分析 iframe 加载
     */
    async waitForVarietyIframe(page) {
        await page.waitForTimeout(3000);
        await page.evaluate(() => {
            return new Promise((resolve) => {
                const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
                if (iframe && iframe.contentDocument) {
                    resolve();
                } else {
                    setTimeout(resolve, 2000);
                }
            });
        });
        await page.waitForTimeout(2000);
    }

    /**
     * 选择日期并点击查询 - 使用控制台验证通过的逻辑
     */
    async selectDateAndSearch(page, startDate, endDate) {
        return await page.evaluate(({ startDt, endDt }) => {
            return new Promise((resolve) => {
                const wait = (ms) => new Promise(r => setTimeout(r, ms));
                
                (async () => {
                    try {
                        // 获取品种分析 iframe
                        const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
                        if (!iframe || !iframe.contentDocument) {
                            resolve(false);
                            return;
                        }
                        
                        const doc = iframe.contentDocument;
                        
                        // 查找开始日期选择器
                        const startPicker = doc.querySelector('.ant-picker');
                        if (!startPicker) {
                            resolve(false);
                            return;
                        }
                        
                        // 查找结束日期选择器
                        const endPicker = doc.querySelector('.ant-picker-input:nth-child(3)');
                        if (!endPicker) {
                            resolve(false);
                            return;
                        }
                        
                        // 查找查询按钮
                        const searchBtn = doc.querySelector('.ant-btn-primary');
                        if (!searchBtn) {
                            resolve(false);
                            return;
                        }
                        
                        // 辅助函数：通过日历选择日期
                        async function selectDate(pickerElement, targetDate) {
                            // 解析目标日期
                            const [year, month, day] = targetDate.split('-');
                            const targetDay = parseInt(day, 10);
                            
                            // 点击打开日历
                            pickerElement.click();
                            await wait(400);
                            
                            // 查找日历面板
                            const panel = doc.querySelector('.ant-picker-panel, .ant-picker-dropdown');
                            if (!panel) return false;
                            
                            // 查找当天单元格
                            const cells = doc.querySelectorAll('.ant-picker-cell');
                            let targetCell = null;
                            
                            for (const cell of cells) {
                                const title = cell.getAttribute('title');
                                if (title && title.includes(targetDate)) {
                                    targetCell = cell;
                                    break;
                                }
                            }
                            
                            if (targetCell) {
                                targetCell.click();
                                await wait(300);
                                
                                // 点击确定按钮
                                const confirmBtn = doc.querySelector('.ant-picker-ok button, .ant-btn-primary');
                                if (confirmBtn && confirmBtn.innerText === '确定') {
                                    confirmBtn.click();
                                    await wait(300);
                                }
                                return true;
                            }
                            
                            return false;
                        }
                        
                        // 选择开始日期
                        await selectDate(startPicker, startDt);
                        await wait(500);
                        
                        // 选择结束日期
                        await selectDate(endPicker, endDt);
                        await wait(500);
                        
                        // 点击查询按钮
                        searchBtn.click();
                        await wait(2000);
                        
                        resolve(true);
                    } catch (error) {
                        resolve(false);
                    }
                })();
            });
        }, { startDt: startDate, endDt: endDate });
    }

    /**
     * 获取当前页数据
     */
    async fetchCurrentPageData(page) {
        return await page.evaluate(() => {
            const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
            if (!iframe || !iframe.contentDocument) return [];
            
            const doc = iframe.contentDocument;
            const rows = doc.querySelectorAll('.ant-table-tbody tr');
            const data = [];
            
            for (const row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length < 5) continue;
                
                data.push({
                    productName: cells[0]?.innerText?.trim() || '',
                    spec: cells[1]?.innerText?.trim() || '',
                    manufacturer: cells[2]?.innerText?.trim() || '',
                    approvalNumber: cells[3]?.innerText?.trim() || '',
                    salesVolume: cells[4]?.innerText?.trim() || ''
                });
            }
            return data;
        });
    }

    /**
     * 获取总页数
     */
    async getTotalPages(page) {
        return await page.evaluate(() => {
            const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
            if (!iframe || !iframe.contentDocument) return 1;
            
            const doc = iframe.contentDocument;
            const pagination = doc.querySelector('.ant-pagination');
            if (!pagination) return 1;
            
            const totalText = pagination.querySelector('.ant-pagination-total-text');
            if (totalText) {
                const match = totalText.innerText.match(/共(\d+)条/);
                if (match) {
                    const total = parseInt(match[1]);
                    return Math.ceil(total / 10);
                }
            }
            
            const pagerItems = pagination.querySelectorAll('.ant-pagination-item');
            if (pagerItems.length > 0) {
                const lastItem = pagerItems[pagerItems.length - 1];
                return parseInt(lastItem.innerText) || 1;
            }
            return 1;
        });
    }

    /**
     * 翻页到指定页
     */
    async goToPage(page, targetPage) {
        const success = await page.evaluate((pageNum) => {
            const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
            if (!iframe || !iframe.contentDocument) return false;
            
            const doc = iframe.contentDocument;
            const pagination = doc.querySelector('.ant-pagination');
            if (!pagination) return false;
            
            const pagerItems = pagination.querySelectorAll('.ant-pagination-item');
            for (const item of pagerItems) {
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
            await page.waitForTimeout(2000);
        }
        return success;
    }

    /**
     * 抓取所有页数据
     */
    async fetchAllPagesData(page) {
        const allData = [];
        const totalPages = await this.getTotalPages(page);
        
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (pageNum > 1) {
                await this.goToPage(page, pageNum);
            }
            
            const pageData = await this.fetchCurrentPageData(page);
            allData.push(...pageData);
        }
        
        return allData;
    }

    /**
     * 抓取单日数据
     */
    async fetchDayData(page, date) {
        const success = await this.selectDateAndSearch(page, date, date);
        if (!success) {
            return { [date]: [], error: '日期选择失败' };
        }
        const orders = await this.fetchAllPagesData(page);
        return { [date]: orders };
    }

    /**
     * 抓取聚合数据（多天合并）
     */
    async fetchAggregatedData(page, startDate, endDate) {
        const success = await this.selectDateAndSearch(page, startDate, endDate);
        if (!success) {
            return { startDate, endDate, totalOrders: 0, orders: [], error: '日期选择失败' };
        }
        const orders = await this.fetchAllPagesData(page);
        return {
            startDate,
            endDate,
            totalOrders: orders.length,
            orders
        };
    }

    async activate(context, command, args) {
        const { page } = context;
        const { startDate, endDate, aggregation } = this.getTargetDates(args);

        // 在 activate 方法中，跳转到销售记录页面前添加自动登录功能
        if (args.username && args.password) {
            // 当前 URL 可能是 /user/toLogin 或 /web/index，先确保在登录页
            await page.goto('https://sps.yaoex.com/user/toLogin', {
                waitUntil: 'domcontentloaded',
                timeout: 30000
            });
            
            await page.waitForTimeout(2000);
            
            try {
                // 1. 填写手机号和密码
                await page.type('#loginMobile', args.username, { delay: 30 });
                await page.type('#loginPwd', args.password, { delay: 30 });
                
                // 2. 如果需要验证码，可以增加处理逻辑（见方案二）
                // 此处假设当前会话不需要验证码
                
                // 3. 点击登录按钮并等待页面跳转
                await Promise.all([
                    page.click('#submitData'),
                    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 })
                ]);
                
                console.log('登录成功，当前页面:', page.url());
                
            } catch (error) {
                console.error('自动登录失败：', error.message);
                // 若登录失败，可能是需要验证码，可在此处抛出异常或降级处理
                throw new Error(`登录失败: ${error.message}`);
            }
        }
        
        // 跳转到 JBP 供应商后台
        await page.goto('https://sps.yaoex.com/web/index#', {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        });
        
        // 等待页面稳定
        await page.waitForTimeout(5000);
        
        // 导航到品种分析页面
        await this.navigateToVarietyAnalysis(page);
        
        // 等待品种分析 iframe 加载
        await this.waitForVarietyIframe(page);
        
        if (aggregation) {
            return await this.fetchAggregatedData(page, startDate, endDate);
        } else {
            const dates = this.getDateRange(startDate, endDate);
            const result = {};
            
            for (const date of dates) {
                const dayData = await this.fetchDayData(page, date);
                Object.assign(result, dayData);
                await page.waitForTimeout(1000);
            }
            
            return result;
        }
    }
}

module.exports = TrilobiteJbpVarietyAnalysisExtractor;