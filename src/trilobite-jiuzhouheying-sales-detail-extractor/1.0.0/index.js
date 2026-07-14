// TrilobiteJiuzhouheyingSalesDetailExtractor - 九州合盈销售明细提取插件
class TrilobiteJiuzhouheyingSalesDetailExtractor {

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
     * 等待 micro-app 内的内容加载
     */
    async waitForMicroAppContent(page) {
        await page.waitForTimeout(3000);
        await page.evaluate(() => {
            return new Promise((resolve) => {
                const microApp = document.querySelector('micro-app[name="order"]');
                if (microApp && microApp.contentDocument) {
                    resolve();
                } else {
                    setTimeout(resolve, 2000);
                }
            });
        });
        await page.waitForTimeout(2000);
    }

    /**
     * 选择日期并点击查询 - 使用 page.evaluate 执行控制台验证通过的逻辑
     */
    async selectDateAndSearch(page, startDate, endDate) {
        return await page.evaluate(({ startDt, endDt }) => {
            return new Promise((resolve) => {
                // 辅助等待函数
                const wait = (ms) => new Promise(r => setTimeout(r, ms));
                
                (async () => {
                    try {
                        // 1. 查找日期选择器
                        const datePicker = document.querySelector('.el-date-editor.el-range-editor');
                        if (!datePicker) {
                            resolve(false);
                            return;
                        }
                        
                        // 2. 点击打开日期选择器
                        datePicker.click();
                        await wait(300);
                        
                        // 3. 输入开始日期
                        const startInput = document.querySelectorAll('.el-range-input')[0];
                        if (startInput) {
                            startInput.value = '';
                            startInput.value = startDt;
                            startInput.dispatchEvent(new Event('input', { bubbles: true }));
                            startInput.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        
                        // 4. 输入结束日期
                        const endInput = document.querySelectorAll('.el-range-input')[1];
                        if (endInput) {
                            endInput.value = '';
                            endInput.value = endDt;
                            endInput.dispatchEvent(new Event('input', { bubbles: true }));
                            endInput.dispatchEvent(new Event('change', { bubbles: true }));
                        }
                        
                        await wait(300);
                        
                        // 5. 查找并点击查询按钮
                        const buttons = document.querySelectorAll('button');
                        let searchBtn = null;
                        for (const btn of buttons) {
                            if (btn.innerText.includes('查询')) {
                                searchBtn = btn;
                                break;
                            }
                        }
                        
                        if (searchBtn) {
                            searchBtn.click();
                            await wait(2000);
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
            const pagination = document.querySelector('.yjj-pagination');
            if (!pagination) return 1;
            
            const totalText = pagination.querySelector('.yjj-pagination__total');
            if (totalText) {
                const match = totalText.innerText.match(/共(\d+)条/);
                if (match) {
                    const total = parseInt(match[1]);
                    return Math.ceil(total / 10);
                }
            }
            
            const pagerItems = pagination.querySelectorAll('.yjj-pager li.number');
            if (pagerItems.length > 0) {
                return parseInt(pagerItems[pagerItems.length - 1].innerText) || 1;
            }
            return 1;
        });
    }

    /**
     * 翻页到指定页
     */
    async goToPage(page, targetPage) {
        const success = await page.evaluate((pageNum) => {
            const pagerItems = document.querySelectorAll('.yjj-pager li.number');
            for (const item of pagerItems) {
                if (parseInt(item.innerText) === pageNum) {
                    item.click();
                    return true;
                }
            }
            return false;
        }, targetPage);
        
        if (success) {
            await page.waitForTimeout(2000);
        }
        return success;
    }

    /**
     * 获取当前页数据
     */
    async fetchCurrentPageData(page) {
        return await page.evaluate(() => {
            const rows = document.querySelectorAll('.el-table__body-wrapper tbody tr');
            const data = [];
            
            for (const row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length < 20) continue;
                
                data.push({
                    orderId: cells[0]?.innerText?.match(/订单编号：(\d+)/)?.[1] || '',
                    subOrderId: cells[0]?.innerText?.match(/子订单号：(\d+)/)?.[1] || '',
                    shopName: cells[1]?.innerText?.trim() || '',
                    customerName: cells[2]?.innerText?.trim() || '',
                    shippingAddress: cells[3]?.innerText?.trim() || '',
                    orderTime: cells[4]?.innerText?.match(/下单时间：([\d\-\:\s]+)/)?.[1]?.trim() || '',
                    deliveryTime: cells[4]?.innerText?.match(/出库时间：([\d\-\:\s]+)/)?.[1]?.trim() || '',
                    platformCode: cells[5]?.innerText?.match(/平台编码：(\d+)/)?.[1] || '',
                    erpCode: cells[5]?.innerText?.match(/ERP编码：(\S+)/)?.[1] || '',
                    companyCode: cells[5]?.innerText?.match(/本公司商品编码：(\d+)/)?.[1] || '',
                    category: cells[5]?.innerText?.match(/商品编码分类：(.+)/)?.[1] || '',
                    productName: cells[6]?.innerText?.match(/商品名称：(.+)/)?.[1] || '',
                    manufacturer: cells[6]?.innerText?.match(/生产厂家：(.+)/)?.[1] || '',
                    spec: cells[7]?.innerText?.trim() || '',
                    salesQuantity: cells[8]?.innerText?.match(/销售数量：(\d+)/)?.[1] || '',
                    deliveryQuantity: cells[8]?.innerText?.match(/出库数量：(\d+)/)?.[1] || '',
                    salesPrice: cells[9]?.innerText?.match(/销售价：([\d.]+)/)?.[1] || '',
                    avgPrice: cells[9]?.innerText?.match(/活动均价：([\d.]+)/)?.[1] || '',
                    salesAmount: cells[10]?.innerText?.match(/销售金额：([\d.]+)/)?.[1] || '',
                    deliveryAmount: cells[10]?.innerText?.match(/出库金额：([\d.]+)/)?.[1] || '',
                    merchantSubsidy: cells[11]?.innerText?.match(/商户补贴：([\d.]+)/)?.[1] || '',
                    platformSubsidy: cells[11]?.innerText?.match(/平台补贴：([\d.]+)/)?.[1] || '',
                    grossProfit: cells[12]?.innerText?.trim() || '',
                    grossProfitRate: cells[13]?.innerText?.trim() || '',
                    taxRate: cells[14]?.innerText?.trim() || '',
                    approvalNumber: cells[15]?.innerText?.trim() || '',
                    marketingAuthHolder: cells[16]?.innerText?.trim() || '',
                    batchNumber: cells[17]?.innerText?.trim() || '',
                    batchSerial: cells[18]?.innerText?.trim() || '',
                    status: cells[19]?.innerText?.trim() || ''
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
        
        // 跳转到九州合盈平台
        await page.goto('https://yjj.yyjzt.com/sale/orderDetailMerchant', {
            waitUntil: 'domcontentloaded',
            timeout: 60000
        });
        
        // 等待页面稳定
        await page.waitForTimeout(5000);
        
        // 等待表格内容加载
        await page.waitForSelector('.el-table__body-wrapper', { timeout: 30000 }).catch(() => {
            // 如果找不到，可能是 micro-app 内的内容，等待更长时间
        });
        
        // 额外等待确保内容加载完成
        await page.waitForTimeout(3000);
        
        if (aggregation) {
            return await this.fetchAggregatedData(page, startDate, endDate);
        } else {
            const dates = this.getDateRange(startDate, endDate);
            const result = {};
            
            for (const date of dates) {
                const dayData = await this.fetchDayData(page, date);
                Object.assign(result, dayData);
                // 每天之间稍作延迟
                await page.waitForTimeout(1000);
            }
            
            return result;
        }
    }
}

module.exports = TrilobiteJiuzhouheyingSalesDetailExtractor;