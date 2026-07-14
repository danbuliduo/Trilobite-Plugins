// TrilobiteJbpVarietyAnalysisExtractor - JBP品种分析数据提取插件（高性能版）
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

    extractWarehouseNameFromUrl(url) {
        const match = url.match(/warehouseName=([^&]+)/);
        return match ? decodeURIComponent(match[1]) : '未知仓库';
    }

    async navigateToVarietyAnalysis(page) {
        try {
            const productMenu = page.locator('.layui-nav-item:has-text("商品管理")');
            if (await productMenu.count() > 0) {
                const isExpanded = await productMenu.evaluate(el => el.classList.contains('layui-nav-itemed'));
                if (!isExpanded) {
                    await productMenu.click();
                    await page.waitForTimeout(200);
                }
            }
            await page.locator('a:has-text("品种分析")').click();
            await page.waitForTimeout(800);
            return true;
        } catch (error) {
            return false;
        }
    }

    async waitForVarietyIframe(page) {
        await page.waitForSelector('iframe[src*="/2.0/product/variety"]', { timeout: 10000 });
        await page.waitForTimeout(500);
    }

    async selectDateAndSearch(page, startDate, endDate) {
        return await page.evaluate(({ startDt, endDt }) => {
            return new Promise((resolve) => {
                const wait = (ms) => new Promise(r => setTimeout(r, ms));

                const parseDate = (dateStr) => {
                    const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
                    if (!match) return null;
                    return {
                        year: parseInt(match[1], 10),
                        month: parseInt(match[2], 10),
                        day: parseInt(match[3], 10),
                        text: match[0]
                    };
                };

                const getPanelMonth = (panel) => {
                    const yearText = panel.querySelector('.ant-picker-year-btn')?.innerText?.trim() || '';
                    const monthText = panel.querySelector('.ant-picker-month-btn')?.innerText?.trim() || '';
                    const year = parseInt(yearText.replace(/[^\d]/g, ''), 10);
                    const month = parseInt(monthText.replace(/[^\d]/g, ''), 10);
                    return Number.isFinite(year) && Number.isFinite(month) ? { year, month } : null;
                };

                const getVisibleMonths = (doc) => Array.from(doc.querySelectorAll('.ant-picker-panel'))
                    .map(panel => getPanelMonth(panel))
                    .filter(Boolean)
                    .sort((a, b) => (a.year - b.year) || (a.month - b.month));

                const openRangePanel = async (doc, picker) => {
                    picker.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                    picker.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                    picker.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                    await wait(300);
                    return getVisibleMonths(doc).length > 0;
                };

                const clickControl = async (btn) => {
                    if (!btn) return false;
                    btn.scrollIntoView({ block: 'center', inline: 'center' });
                    btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                    btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                    btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                    await wait(250);
                    return true;
                };

                const shiftMonthTo = async (doc, target) => {
                    for (let i = 0; i < 24; i++) {
                        const visibleMonths = getVisibleMonths(doc);
                        if (visibleMonths.some(m => m.year === target.year && m.month === target.month)) {
                            return true;
                        }

                        const firstVisible = visibleMonths[0];
                        const lastVisible = visibleMonths[visibleMonths.length - 1];
                        const moveNext = lastVisible
                            ? target.year > lastVisible.year || (target.year === lastVisible.year && target.month > lastVisible.month)
                            : false;
                        const movePrev = firstVisible
                            ? target.year < firstVisible.year || (target.year === firstVisible.year && target.month < firstVisible.month)
                            : true;

                        const btn = moveNext
                            ? doc.querySelector('.ant-picker-header-next-btn')
                            : movePrev
                                ? doc.querySelector('.ant-picker-header-prev-btn')
                                : null;

                        if (!btn) return false;
                        const clicked = await clickControl(btn);
                        if (!clicked) return false;
                    }
                    return false;
                };

                const findTargetCell = (doc, targetText) => {
                    const cells = Array.from(doc.querySelectorAll('.ant-picker-cell'));
                    return cells.find(cell => {
                        const title = cell.getAttribute('title') || '';
                        return title === targetText || title.includes(targetText);
                    }) || null;
                };

                const selectOneDate = async (doc, picker, targetDateStr) => {
                    const target = parseDate(targetDateStr);
                    if (!target) return false;

                    const input = picker.querySelector('input:not([readonly])') || picker.querySelector('input');
                    const currentValue = input?.value?.trim() || '';
                    if (currentValue === target.text) return true;

                    if (!await openRangePanel(doc, picker)) return false;
                    if (!await shiftMonthTo(doc, target)) return false;

                    await wait(150);
                    const targetCell = findTargetCell(doc, target.text);
                    if (!targetCell) return false;

                    targetCell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                    targetCell.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                    targetCell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                    await wait(250);
                    return true;
                };

                const clickSearchButton = async (doc, searchBtn) => {
                    searchBtn.scrollIntoView({ block: 'center', inline: 'center' });
                    await wait(120);
                    searchBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                    searchBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                    searchBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                    await wait(600);
                    return true;
                };

                (async () => {
                    try {
                        const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
                        if (!iframe || !iframe.contentDocument) { resolve(false); return; }
                        const doc = iframe.contentDocument;

                        const rangePicker = doc.querySelector('.ant-picker.ant-picker-range');
                        const startInput = doc.querySelector('.ant-picker-input input:not([readonly])');
                        const endInput = doc.querySelector('.ant-picker-input input[readonly]');
                        const searchBtn = doc.querySelector('.ant-pro-table-search .ant-btn-primary');
                        if (!rangePicker || !startInput || !endInput || !searchBtn) { resolve(false); return; }

                        if (!await selectOneDate(doc, rangePicker, startDt)) { resolve(false); return; }
                        await wait(300);
                        if ((startInput.value || '').trim() !== startDt) { resolve(false); return; }

                        if (!await openRangePanel(doc, rangePicker)) { resolve(false); return; }
                        if (!await selectOneDate(doc, rangePicker, endDt)) { resolve(false); return; }
                        await wait(300);
                        if ((endInput.value || '').trim() !== endDt) { resolve(false); return; }

                        if (!await clickSearchButton(doc, searchBtn)) { resolve(false); return; }
                        await wait(2000);
                        resolve(true);
                    } catch (error) {
                        resolve(false);
                    }
                })();
            });
        }, { startDt: startDate, endDt: endDate });
    }

    async fetchCurrentPageData(page, warehouseName) {
        return await page.evaluate((whName) => {
            const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
            if (!iframe || !iframe.contentDocument) return [];
            const doc = iframe.contentDocument;
            const rows = doc.querySelectorAll('.ant-table-tbody tr');
            const data = [];
            for (const row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length < 5) continue;
                data.push({
                    warehouse: whName,
                    productName: cells[2]?.innerText?.trim() || '',
                    spec: cells[2]?.innerText?.trim() || '',
                    manufacturer: cells[3]?.innerText?.trim() || '',
                    salesQuantity: cells[4]?.innerText?.trim() || '',
                    settlementAmount: cells[9]?.innerText?.trim() || ''
                });
            }
            return data;
        }, warehouseName);
    }

    async getTotalPages(page) {
        return await page.evaluate(() => {
            const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
            if (!iframe || !iframe.contentDocument) return 1;
            const doc = iframe.contentDocument;
            const totalText = doc.querySelector('.ant-pagination-total-text');
            if (totalText) {
                const match = totalText.innerText.match(/共(\d+)条/);
                if (match) return Math.ceil(parseInt(match[1]) / 10);
            }
            const pagerItems = doc.querySelectorAll('.ant-pagination-item');
            if (pagerItems.length > 0) return parseInt(pagerItems[pagerItems.length - 1].innerText) || 1;
            return 1;
        });
    }

    async goToPage(page, targetPage) {
        const success = await page.evaluate((pageNum) => {
            const iframe = document.querySelector('iframe[src*="/2.0/product/variety"]');
            if (!iframe || !iframe.contentDocument) return false;
            const doc = iframe.contentDocument;
            const pagerItems = doc.querySelectorAll('.ant-pagination-item');
            for (const item of pagerItems) {
                if (parseInt(item.innerText) === pageNum) {
                    item.click();
                    return true;
                }
            }
            const jumper = doc.querySelector('.ant-pagination-options-quick-jumper input');
            if (jumper) {
                jumper.value = pageNum;
                jumper.dispatchEvent(new Event('input', { bubbles: true }));
                jumper.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
                return true;
            }
            return false;
        }, targetPage);
        if (success) await page.waitForTimeout(1000);
        return success;
    }

    async fetchAllPagesData(page, warehouseName) {
        const allData = [];
        const totalPages = await this.getTotalPages(page);
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (pageNum > 1) await this.goToPage(page, pageNum);
            const pageData = await this.fetchCurrentPageData(page, warehouseName);
            allData.push(...pageData);
        }
        return allData;
    }

    async processWarehouse(page, warehouseUrl, warehouseName, dates, result, aggregation) {
        await page.goto(warehouseUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(1000);
        
        if (!(await this.navigateToVarietyAnalysis(page))) return;
        await this.waitForVarietyIframe(page);
        
        for (const date of dates) {
            if (!(await this.selectDateAndSearch(page, date, date))) continue;
            const dayData = await this.fetchAllPagesData(page, warehouseName);
            
            if (aggregation) {
                if (!result.orders) result.orders = [];
                result.orders.push(...dayData);
            } else {
                if (!result[date]) result[date] = [];
                result[date].push(...dayData);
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

        // 登录
        if (args.username && args.password) {
            await page.goto('https://sps.yaoex.com/user/toLogin', { waitUntil: 'domcontentloaded', timeout: 20000 });
            await page.waitForTimeout(500);
            await page.type('#loginMobile', args.username, { delay: 10 });
            await page.type('#loginPwd', args.password, { delay: 10 });
            await Promise.all([
                page.click('#submitData'),
                page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 20000 })
            ]);
        }
        
        // 无URL列表 - 单仓库模式
        if (!urls || urls.length === 0) {
            await page.goto('https://sps.yaoex.com/web/index#', { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(500);
            await this.navigateToVarietyAnalysis(page);
            await this.waitForVarietyIframe(page);
            
            if (finalAggregation) {
                await this.selectDateAndSearch(page, finalStartDate, finalEndDate);
                const orders = await this.fetchAllPagesData(page, '当前仓库');
                return { startDate: finalStartDate, endDate: finalEndDate, totalOrders: orders.length, orders };
            } else {
                const result = {};
                for (const date of dates) {
                    await this.selectDateAndSearch(page, date, date);
                    result[date] = await this.fetchAllPagesData(page, '当前仓库');
                }
                return result;
            }
        }
        
        // 多仓库模式
        let result;
        if (finalAggregation) {
            result = { startDate: finalStartDate, endDate: finalEndDate, totalWarehouses: urls.length, warehouses: [], orders: [] };
            for (const url of urls) result.warehouses.push(this.extractWarehouseNameFromUrl(url));
        } else {
            result = {};
            for (const date of dates) result[date] = [];
        }
        
        for (const warehouseUrl of urls) {
            const warehouseName = this.extractWarehouseNameFromUrl(warehouseUrl);
            await this.processWarehouse(page, warehouseUrl, warehouseName, dates, result, finalAggregation);
        }
        
        if (finalAggregation) result.totalRecords = result.orders.length;
        return result;
    }
}

module.exports = TrilobiteJbpVarietyAnalysisExtractor;