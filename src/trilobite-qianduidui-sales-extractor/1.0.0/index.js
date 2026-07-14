// TrilobiteQianduiduiSalesExtractor - 钱多多管理系统销售记录提取插件
class TrilobiteQianduiduiSalesExtractor {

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
     * 等待页面加载
     */
    async waitForPageReady(page) {
        await page.waitForTimeout(3000);
        await page.waitForSelector('.vxe-table', { timeout: 30000 }).catch(() => {});
        await page.waitForTimeout(4000);
    }

    /**
     * 选择日期并点击查询 - 使用 page.evaluate 执行控制台验证通过的逻辑
     */
    async selectDateAndSearch(page, startDate, endDate) {
        return await page.evaluate(({ startDt, endDt }) => {
            return new Promise((resolve) => {
                const wait = (ms) => new Promise(r => setTimeout(r, ms));
                
                (async () => {
                    try {
                        // 1. 查找日期时间范围选择器
                        const datePicker = document.querySelector('.el-date-editor.el-range-editor');
                        if (!datePicker) {
                            resolve(false);
                            return;
                        }
                        
                        // 2. 点击打开日期选择器
                        datePicker.click();
                        await wait(300);
                        
                        // 3. 输入开始日期（格式：2026-05-10 00:00:00）
                        const inputs = document.querySelectorAll('.el-range-input');
                        const startInput = inputs[0];
                        const endInput = inputs[1];
                        
                        if (startInput) {
                            startInput.value = '';
                            startInput.value = startDt + ' 00:00:00';
                            startInput.dispatchEvent(new Event('input', { bubbles: true }));
                            startInput.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        
                        if (endInput) {
                            endInput.value = '';
                            endInput.value = endDt + ' 23:59:59';
                            endInput.dispatchEvent(new Event('input', { bubbles: true }));
                            endInput.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        
                        await wait(300);
                        
                        // 4. 查找并点击查询按钮
                        const buttons = document.querySelectorAll('button');
                        let searchBtn = null;
                        for (const btn of buttons) {
                            if (btn.innerText && btn.innerText.includes('查询') && !btn.disabled) {
                                searchBtn = btn;
                                break;
                            }
                        }
                        
                        if (searchBtn) {
                            searchBtn.click();
                            await wait(3000);
                            resolve(true);
                        } else {
                            resolve(false);
                        }
                    } catch (error) {
                        resolve(false);
                    }
                })();
            });
        }, { startDt: startDate, endDt: endDate });
    }

    /**
     * 获取总页数
     */
    async getTotalPages(page) {
        return await page.evaluate(() => {
            const pager = document.querySelector('.vxe-pager');
            if (!pager) return 1;
            
            const totalText = pager.querySelector('.vxe-pager--total');
            if (totalText) {
                const match = totalText.innerText.match(/共(\d+)条/);
                if (match) {
                    const total = parseInt(match[1]);
                    return Math.ceil(total / 10);
                }
            }
            
            const pagerItems = pager.querySelectorAll('.vxe-pager--num-btn');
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
        const success = await page.evaluate(({ pageNum }) => {
            const pager = document.querySelector('.vxe-pager');
            if (!pager) return false;
            
            const pagerItems = pager.querySelectorAll('.vxe-pager--num-btn');
            for (const item of pagerItems) {
                if (parseInt(item.innerText) === pageNum) {
                    item.click();
                    return true;
                }
            }
            
            // 使用跳转输入框
            const gotoInput = pager.querySelector('.vxe-pager--goto');
            if (gotoInput) {
                gotoInput.value = pageNum;
                gotoInput.dispatchEvent(new Event('input', { bubbles: true }));
                gotoInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
                return true;
            }
            return false;
        }, { pageNum: targetPage });
        
        if (success) {
            await page.waitForTimeout(2000);
        }
        return success;
    }

    /**
     * 获取当前页数据 - Vxe Table 结构
     */
    async fetchCurrentPageData(page) {
        return await page.evaluate(() => {
            const rows = document.querySelectorAll('.vxe-table--body tbody tr');
            const data = [];
            
            for (const row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length < 25) continue;
                
                // 解析单元格内容
                const getCellText = (cell) => {
                    return cell.innerText.trim().replace(/^\s+|\s+$/g, '');
                };
                
                const getNestedText = (cell, patterns) => {
                    const text = getCellText(cell);
                    const result = {};
                    for (const [key, pattern] of Object.entries(patterns)) {
                        const match = text.match(new RegExp(pattern));
                        result[key] = match ? match[1] : '';
                    }
                    return result;
                };
                
                // 解析商品信息列（包含商品编码、erp商品编码）
                const productCodeCell = cells[13];
                const productCodeInfo = getNestedText(productCodeCell, {
                    productCode: '商品编码:\\s*(\\S+)',
                    erpProductCode: 'erp商品编码:\\s*(\\S+)'
                });
                
                // 解析商品名称/规格/生产厂家列
                const productInfoCell = cells[14];
                const productInfo = getNestedText(productInfoCell, {
                    productName: '商品名称:\\s*(.+)',
                    spec: '规格:\\s*(.+)',
                    manufacturer: '生产厂家:\\s*(.+)'
                });
                
                data.push({
                    sequence: getCellText(cells[0]),
                    settlementTime: getCellText(cells[1]),
                    settlementNo: getCellText(cells[2]),
                    warehouse: getCellText(cells[3]),
                    customerName: getCellText(cells[4]),
                    customerId: getCellText(cells[5]),
                    customerType: getCellText(cells[6]),
                    orderId: getCellText(cells[7]),
                    orderStatus: getCellText(cells[8]),
                    orderCreateTime: getCellText(cells[9]),
                    outboundTime: getCellText(cells[10]),
                    outboundNo: getCellText(cells[11]),
                    erpOutboundNo: getCellText(cells[12]),
                    productCode: productCodeInfo.productCode,
                    erpProductCode: productCodeInfo.erpProductCode,
                    productName: productInfo.productName,
                    spec: productInfo.spec,
                    manufacturer: productInfo.manufacturer,
                    approvalNumber: getCellText(cells[15]),
                    batchNumber: getCellText(cells[16]),
                    validUntil: getCellText(cells[17]),
                    supplyNo: getCellText(cells[18]),
                    supplyAmount: getCellText(cells[19]),
                    salesQuantity: getCellText(cells[20]),
                    salesPrice: getCellText(cells[21]),
                    salesAmount: getCellText(cells[22]),
                    commercialRebate: getCellText(cells[23]),
                    settlementAmount: getCellText(cells[24])
                });
            }
            return data;
        });
    }

    /**
     * 抓取所有页数据
     */
    async fetchAllPagesData(page) {
        const allOrders = [];
        const totalPages = await this.getTotalPages(page);
        
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (pageNum > 1) {
                await this.goToPage(page, pageNum);
            }
            
            const pageData = await this.fetchCurrentPageData(page);
            allOrders.push(...pageData);
        }
        
        return allOrders;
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
     * 抓取聚合数据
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


        if (args.username && args.password) {
            // 1. 先跳转到登录页（根路径）
            await page.goto('https://qdd.ybm100.com/', {
                waitUntil: 'domcontentloaded',
                timeout: 30000
            });
            // 等待页面稳定并确保表单元素加载完成
            await page.waitForTimeout(2000);
            try {
                // 2. 精确定位用户名输入框（通过 placeholder）
                const usernameInput = await page.waitForSelector('input[placeholder="请输入手机号"]', { timeout: 10000 });
                await usernameInput.click({ clickCount: 3 }); // 全选清空
                await usernameInput.type(args.username, { delay: 50 });
                
                // 3. 精确定位密码输入框（通过 type="password"）
                const passwordInput = await page.waitForSelector('input[type="password"]', { timeout: 10000 });
                await passwordInput.click({ clickCount: 3 });
                await passwordInput.type(args.password, { delay: 50 });
                // 4. 定位并点击登录按钮（通过文本内容 "登 录"）
                const loginButton = await page.waitForSelector('button.el-button--primary span:has-text("登 录")', { timeout: 10000 });
                // 或者直接使用更简单的选择器：
                // const loginButton = await page.waitForSelector('button.el-button--primary', { timeout: 10000 });
                await loginButton.click();
                
                // 5. 等待登录完成并跳转（通常跳转到首页或目标页）
                await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 });
                console.log('登录成功，页面已跳转');
                
                // 额外等待页面完全加载（可根据实际情况调整）
                await page.waitForTimeout(3000);
                
            } catch (error) {
                console.error('自动登录失败：', error.message);
                throw new Error(`登录失败: ${error.message}`);
            }
        } else {
            console.log('未提供用户名/密码，跳过自动登录');
        }
        
        // 跳转到钱多多管理系统销售记录页面
        await page.goto('https://qdd.ybm100.com/#/product/ProductSalesRecord', {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        });
        
        // 等待页面稳定
        await page.waitForTimeout(5000);
        
        // 等待 Vxe Table 加载
        await this.waitForPageReady(page);
        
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

module.exports = TrilobiteQianduiduiSalesExtractor;
