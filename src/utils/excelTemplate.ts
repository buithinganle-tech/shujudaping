import * as XLSX from 'xlsx';

export function downloadTemplate() {
    const header1 = ['日期', '星期', '湘乡线', '', '花石线', '', '石鼓线', '', '201线', '', '黄花机场', ''];
    const header2 = ['', '', '人数', '营收', '人数', '营收', '人数', '营收', '人数', '营收', '人数', '营收'];
    const sample1 = ['3月1日', '星期五', 174, 2385, 193, 3810, 185, 4585, 0, 1727, 55, 3272];
    const sample2 = ['3月2日', '星期六', 195, 2767, 189, 3710, 277, 6665, 0, 1962, 66, 3982];
    const ws = XLSX.utils.aoa_to_sheet([header1, header2, sample1, sample2]);
    ws['!merges'] = [
        { s: { r: 0, c: 2 }, e: { r: 0, c: 3 } },
        { s: { r: 0, c: 4 }, e: { r: 0, c: 5 } },
        { s: { r: 0, c: 6 }, e: { r: 0, c: 7 } },
        { s: { r: 0, c: 8 }, e: { r: 0, c: 9 } },
        { s: { r: 0, c: 10 }, e: { r: 0, c: 11 } },
    ];
    ws['!cols'] = [{ wch: 10 }, { wch: 8 }, ...Array(10).fill({ wch: 8 })];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '导入模板');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' });
    const buf = new ArrayBuffer(wbout.length);
    const view = new Uint8Array(buf);
    for (let i = 0; i < wbout.length; i++) view[i] = wbout.charCodeAt(i) & 0xff;
    const blob = new Blob([buf], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '公营车营收导入模板.xlsx';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 100);
}
