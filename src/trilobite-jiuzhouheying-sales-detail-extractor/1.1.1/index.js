// TrilobiteJiuzhouheyingSalesDetailExtractor - 九州合盈销售明细提取插件（多店铺版）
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

    extractStoreNameFromUrl(url) {
        const match = url.match(/changeStoreId=(\d+)/);
        return match ? `店铺_${match[1]}` : '未知店铺';
    }

    /**
     * 导航到销售明细页面（自动处理侧边栏展开/收起状态）
     */
    async navigateToSalesDetail(page) {
        // 检查"订单管理"菜单状态
        const orderMenu = await page.$('.el-submenu:has-text("订单管理")');
        if (!orderMenu) return false;
        
        // 检查侧边栏是否展开（判断是否有 is-opened 类或子菜单可见）
        const isExpanded = await orderMenu.evaluate(el => {
            return el.classList.contains('is-opened') || 
                   el.querySelector('.el-menu--inline')?.style.display !== 'none';
        });
        
        if (!isExpanded) {
            // 侧边栏闭合，点击展开
            const menuTitle = await orderMenu.$('.el-submenu__title');
            if (menuTitle) {
                await menuTitle.click();
                // 动态等待菜单展开
                await page.waitForFunction(
                    () => document.querySelector('.el-submenu:has-text("订单管理").is-opened') !== null ||
                          document.querySelector('.el-menu-item:has-text("销售明细")') !== null,
                    { timeout: 5000 }
                ).catch(() => {});
            }
        }
        
        // 点击"销售明细"子菜单
        const salesDetailLink = await page.$('.el-menu-item:has-text("销售明细")');
        if (salesDetailLink) {
            await salesDetailLink.click();
            // 动态等待表格出现，替代固定等待
            await page.waitForSelector('.el-table__body-wrapper', { timeout: 10000 }).catch(() => {});
            // 额外等待数据渲染
            await page.waitForFunction(
                () => {
                    const rows = document.querySelectorAll('.el-table__body-wrapper tbody tr');
                    return rows.length > 0 || document.querySelector('.el-table__empty-text') !== null;
                },
                { timeout: 8000 }
            ).catch(() => {});
            return true;
        }
        return false;
    }

    async robustWaitAfterClick(searchBtn, options = {}) {
        const {
            maskSelector = '.yjj-loading-mask',
            dataSelector = '.el-table__row',
            timeout = 25000,      // 增加默认超时
            checkInterval = 200
        } = options;
        
        if (!searchBtn) return false;
        
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        const start = Date.now();
        
        // 点击查询按钮
        searchBtn.click();
        
        let loadingAppeared = false;
        
        while (Date.now() - start < timeout) {
            const mask = document.querySelector(maskSelector);
            const isLoading = mask && getComputedStyle(mask).display !== 'none';
            
            if (isLoading) {
                loadingAppeared = true;
            }
            
            // 如果加载条出现过并且现在消失了
            if (loadingAppeared && !isLoading) {
                // 等待数据稳定
                await wait(300);
                
                // 动态等待数据出现，最多等待2秒
                const dataWaitStart = Date.now();
                while (Date.now() - dataWaitStart < 2000) {
                    const rows = document.querySelectorAll(dataSelector);
                    if (rows.length > 0) {
                        return true;
                    }
                    await wait(100);
                }
                
                // 有数据或无数据都返回（无数据可能是查询结果为空）
                return true;
            }
            
            // 如果超时时间过半还没出现加载条，尝试检查数据
            if (!loadingAppeared && Date.now() - start > timeout / 2) {
                const rows = document.querySelectorAll(dataSelector);
                if (rows.length > 0) {
                    return true;
                }
            }
            
            await wait(checkInterval);
        }
        
        // 最后再检查一次数据
        const rows = document.querySelectorAll(dataSelector);
        return rows.length > 0;
    }

    async selectDateAndSearch(page, startDate, endDate) {
        return await page.evaluate(({ startDt, endDt }) => {
            return new Promise((resolve) => {
                const wait = (ms) => new Promise(r => setTimeout(r, ms));
                let retryCount = 0;
                const maxRetries = 3;  // 增加重试次数
                
                const trySearch = async () => {
                    try {
                        const datePicker = document.querySelector('.el-date-editor.el-range-editor');
                        if (!datePicker) { resolve(false); return; }
                        
                        datePicker.click();
                        await wait(300);
                        
                        // 等待日期面板出现
                        const panelSelector = '.el-picker-panel';
                        await new Promise(r => {
                            const check = () => {
                                if (document.querySelector(panelSelector)) r();
                                else setTimeout(check, 50);
                            };
                            check();
                        });
                        
                        const startInput = document.querySelectorAll('.el-range-input')[0];
                        if (startInput) {
                            startInput.focus();
                            startInput.value = '';
                            startInput.value = startDt;
                            startInput.dispatchEvent(new Event('input', { bubbles: true }));
                            startInput.dispatchEvent(new Event('change', { bubbles: true }));
                            startInput.dispatchEvent(new Event('blur', { bubbles: true }));
                        }
                        
                        const endInput = document.querySelectorAll('.el-range-input')[1];
                        if (endInput) {
                            endInput.focus();
                            endInput.value = '';
                            endInput.value = endDt;
                            endInput.dispatchEvent(new Event('input', { bubbles: true }));
                            endInput.dispatchEvent(new Event('change', { bubbles: true }));
                            endInput.dispatchEvent(new Event('blur', { bubbles: true }));
                        }
                        
                        await wait(300);
                        
                        // 按 Enter 确认日期
                        document.querySelectorAll('.el-range-input')[0]?.dispatchEvent(
                            new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true })
                        );
                        
                        await wait(300);
                        
                        const buttons = Array.from(document.querySelectorAll('button'));
                        const searchBtn = buttons.find(btn => btn.innerText.includes('查询'));
                        
                        if (searchBtn) {
                            searchBtn.click();
                            
                            // 动态等待加载遮罩消失，最多等待30秒
                            const waitForLoading = async () => {
                                for (let i = 0; i < 100; i++) {
                                    const mask = document.querySelector('.yjj-loading-mask');
                                    const isHidden = !mask || getComputedStyle(mask).display === 'none';
                                    if (isHidden) return true;
                                    await wait(300);
                                }
                                return false;
                            };
                            
                            // 动态等待数据出现
                            const waitForData = async () => {
                                for (let i = 0; i < 50; i++) {
                                    const rows = document.querySelectorAll('.el-table__row');
                                    if (rows.length > 0) return true;
                                    const emptyText = document.querySelector('.el-table__empty-text');
                                    if (emptyText) return true;  // 空数据也算成功
                                    await wait(200);
                                }
                                return false;
                            };
                            
                            const loaded = await waitForLoading();
                            await waitForData();
                            await wait(500);  // 额外稳定时间
                            
                            resolve(true);
                        } else {
                            if (retryCount < maxRetries) {
                                retryCount++;
                                await wait(1500);
                                trySearch();
                            } else {
                                resolve(false);
                            }
                        }
                    } catch (error) {
                        if (retryCount < maxRetries) {
                            retryCount++;
                            await wait(1500);
                            trySearch();
                        } else {
                            resolve(false);
                        }
                    }
                };
                
                trySearch();
            });
        }, { startDt: startDate, endDt: endDate });
    }

    async getTotalPages(page) {
        return await page.evaluate(() => {
            const pagination = document.querySelector('.yjj-pagination');
            if (!pagination) return 1;
            
            const totalText = pagination.querySelector('.yjj-pagination__total');
            if (totalText) {
                const match = totalText.innerText.match(/共(\d+)条/);
                if (match) return Math.ceil(parseInt(match[1]) / 10);
            }
            
            const pagerItems = pagination.querySelectorAll('.yjj-pager li.number');
            if (pagerItems.length > 0) return parseInt(pagerItems[pagerItems.length - 1].innerText) || 1;
            return 1;
        });
    }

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
            // 动态等待分页加载完成
            await page.waitForFunction(
                () => {
                    const mask = document.querySelector('.yjj-loading-mask');
                    return !mask || getComputedStyle(mask).display === 'none';
                },
                { timeout: 10000 }
            ).catch(() => {});
            
            // 额外等待表格数据刷新
            await page.waitForTimeout(800);
        }
        
        return success;
    }

    async fetchCurrentPageData(page, storeName, retryCount = 0) {
        const maxRetries = 2;
        
        // 动态等待数据加载
        try {
            await page.waitForFunction(
                () => {
                    const rows = document.querySelectorAll('.el-table__body-wrapper tbody tr');
                    const mask = document.querySelector('.yjj-loading-mask');
                    const isLoading = mask && getComputedStyle(mask).display !== 'none';
                    return rows.length > 0 || !isLoading;
                },
                { timeout: 8000 }
            );
        } catch (e) {
            // 超时后继续尝试获取数据
        }
        
        const data = await page.evaluate((store) => {
            const rows = document.querySelectorAll('.el-table__body-wrapper tbody tr');
            const result = [];
            
            for (const row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length < 20) continue;
                const firstCellText = cells[0]?.innerText || '';
                result.push({
                    storeName: store,
                    orderId: firstCellText.match(/订单编号：([^\n]+)/)?.[1]?.trim() || '',
                    subOrderId: firstCellText.match(/子订单号：([^\n]+)/)?.[1]?.trim() || '',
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
            return result;
        }, storeName);
        
        // 如果获取的数据为空且还有重试机会，等待后重试
        if (data.length === 0 && retryCount < maxRetries) {
            return new Promise(resolve => {
                setTimeout(async () => {
                    const retryData = await this.fetchCurrentPageData(page, storeName, retryCount + 1);
                    resolve(retryData);
                }, 1000);
            });
        }
        
        return data;
    }

    async fetchAllPagesData(page, storeName) {
        const allData = [];
        const totalPages = await this.getTotalPages(page);
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (pageNum > 1) await this.goToPage(page, pageNum);
            const pageData = await this.fetchCurrentPageData(page, storeName);
            allData.push(...pageData);
        }
        return allData;
    }

    async processStore(page, storeUrl, dates, result, aggregation) {
        // 使用 networkidle 等待网络空闲，比 domcontentloaded 更可靠
        await page.goto(storeUrl, { waitUntil: 'networkidle', timeout: 45000 });
        
        // 动态等待页面完全渲染
        await page.waitForFunction(
            () => document.querySelector('.el-submenu:has-text("订单管理")') !== null,
            { timeout: 15000 }
        ).catch(() => {});
        
        const navSuccess = await this.navigateToSalesDetail(page);
        if (!navSuccess) {
            console.log(`导航失败: ${storeUrl}`);
            return;
        }
        
        const storeName = this.extractStoreNameFromUrl(storeUrl);
        
        for (const date of dates) {
            let searchSuccess = false;
            let attempts = 0;
            const maxAttempts = 2;
            
            // 重试机制
            while (!searchSuccess && attempts < maxAttempts) {
                searchSuccess = await this.selectDateAndSearch(page, date, date);
                if (!searchSuccess) {
                    attempts++;
                    if (attempts < maxAttempts) {
                        await page.waitForTimeout(2000);
                    }
                }
            }
            
            if (!searchSuccess) {
                console.log(`日期 ${date} 查询失败，跳过`);
                continue;
            }
            
            const dayData = await this.fetchAllPagesData(page, storeName);
            
            if (dayData.length > 0) {
                if (aggregation) {
                    if (!result.orders) result.orders = [];
                    result.orders.push(...dayData);
                } else {
                    if (!result[date]) result[date] = [];
                    result[date].push(...dayData);
                }
            }
        }
    }

    async activate(context, command, args) {
        const { page } = context;
        const { startDate, endDate, aggregation, urls } = args;
        
        const parsedDates = this.getTargetDates({ startDate, endDate, aggregation });
        const finalStartDate = parsedDates.startDate;
        const finalEndDate = parsedDates.endDate;
        const finalAggregation = parsedDates.aggregation;
        const dates = this.getDateRange(finalStartDate, finalEndDate);

        if (!urls || urls.length === 0) {
            // 使用 networkidle 等待网络空闲
            await page.goto('https://yjj.yyjzt.com/sale/orderDetailMerchant', {
                waitUntil: 'networkidle',
                timeout: 60000
            });
            
            // 动态等待菜单加载
            await page.waitForFunction(
                () => document.querySelector('.el-submenu:has-text("订单管理")') !== null,
                { timeout: 15000 }
            ).catch(() => {});
            
            await this.navigateToSalesDetail(page);
            
            if (finalAggregation) {
                await this.selectDateAndSearch(page, finalStartDate, finalEndDate);
                const orders = await this.fetchAllPagesData(page, '当前店铺');
                return { startDate: finalStartDate, endDate: finalEndDate, totalOrders: orders.length, orders };
            } else {
                const result = {};
                for (const date of dates) {
                    await this.selectDateAndSearch(page, date, date);
                    result[date] = await this.fetchAllPagesData(page, '当前店铺');
                }
                return result;
            }
        }
        
        let result;
        if (finalAggregation) {
            result = { startDate: finalStartDate, endDate: finalEndDate, totalStores: urls.length, stores: urls.map(u => this.extractStoreNameFromUrl(u)), orders: [] };
        } else {
            result = {};
            for (const date of dates) result[date] = [];
        }
        
        for (const storeUrl of urls) {
            await this.processStore(page, storeUrl, dates, result, finalAggregation);
        }
        
        if (finalAggregation) result.totalRecords = result.orders.length;
        return result;
    }
}

module.exports = TrilobiteJiuzhouheyingSalesDetailExtractor;