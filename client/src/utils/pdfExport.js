import html2pdf from 'html2pdf.js';

/**
 * ==============================================================================
 * ฟังก์ชันดาวน์โหลดรายงานเป็นไฟล์ PDF ลงในเครื่องคอมพิวเตอร์หรือโทรศัพท์มือถือทันที
 * ==============================================================================
 * - ทำงานฝั่ง Client-Side 100% รองรับฟอนต์ไทย Sarabun และ Prompt คมชัด
 * - ปรับขนาดหน้ากระดาษและตารางใน Clone DOM ให้พอดี A4 ไม่ตัดขอบขวา
 * - ซ่อนปุ่มโต้ตอบ (.pdf-hide) และแสดงหัว/ท้ายแบบฟอร์มทางการ (.pdf-only) อัตโนมัติ
 * ==============================================================================
 * @param {HTMLElement|string} target - DOM Element หรือ element ID ที่ต้องการแปลงเป็น PDF
 * @param {string} filename - ชื่อไฟล์ PDF ที่ต้องการ (ไม่ต้องพิมพ์ .pdf)
 * @param {object} customOptions - ตัวเลือกเพิ่มเติม (เช่น orientation: 'portrait' | 'landscape')
 */
export const downloadElementAsPDF = async (target, filename = 'รายงาน_AUN-QA', customOptions = {}) => {
  const element = typeof target === 'string' ? document.getElementById(target) : target;
  if (!element) {
    console.warn('Target element not found for PDF export, falling back to print');
    window.print();
    return false;
  }

  const isLandscape = customOptions?.jsPDF?.orientation === 'landscape' || customOptions?.orientation === 'landscape';
  const pdfRenderWidth = isLandscape ? 1200 : 880;

  element.setAttribute('data-pdf-target', 'true');

  const defaultOptions = {
    margin: [10, 10, 12, 10], // ขอบกระดาษเป็นมิลลิเมตร (บน, ขวา, ล่าง, ซ้าย)
    filename: `${filename}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      letterRendering: true,
      logging: false,
      backgroundColor: '#FFFFFF',
      windowWidth: pdfRenderWidth,
      onclone: (clonedDoc) => {
        const clonedTarget = clonedDoc.querySelector('[data-pdf-target="true"]');
        if (!clonedTarget) return;

        // กำหนดความกว้างคงที่ให้พอดีกับหน้ากระดาษ A4 เพื่อป้องกันตารางล้นหรือโดนตัดขอบขวา
        clonedTarget.style.width = `${pdfRenderWidth - 40}px`;
        clonedTarget.style.maxWidth = `${pdfRenderWidth - 40}px`;
        clonedTarget.style.margin = '0 auto';
        clonedTarget.style.padding = '16px';
        clonedTarget.style.backgroundColor = '#FFFFFF';
        clonedTarget.style.boxShadow = 'none';
        clonedTarget.style.borderRadius = '12px';
        clonedTarget.style.overflow = 'visible';

        // แสดงส่วนหัว/ท้ายเอกสารสำหรับ PDF (.pdf-only) และซ่อนปุ่มที่ไม่เกี่ยวกับรายงาน (.pdf-hide, .no-print)
        clonedTarget.querySelectorAll('.pdf-only').forEach((el) => {
          el.style.display = 'block';
        });
        clonedTarget.querySelectorAll('.pdf-hide, .no-print').forEach((el) => {
          el.style.display = 'none';
        });

        // ปลดล็อก overflow เพื่อไม่ให้คอลัมน์ด้านขวาถูกตัดทิ้ง
        clonedTarget.querySelectorAll('.overflow-hidden, .overflow-x-auto').forEach((el) => {
          el.style.overflow = 'visible';
        });

        // ให้ข้อความที่เคยถูกตัดด้วย truncate / line-clamp สามารถตัดบรรทัดได้ครบถ้วนใน PDF
        clonedTarget.querySelectorAll('.truncate, .line-clamp-2, .whitespace-nowrap').forEach((el) => {
          if (el.closest('table') || el.closest('[data-pdf-wrap="true"]')) {
            el.classList.remove('truncate', 'line-clamp-2');
            el.style.whiteSpace = 'normal';
            el.style.overflow = 'visible';
            el.style.textOverflow = 'clip';
          }
        });

        // ปรับตารางทั้งหมดให้พอดีความกว้างหน้ากระดาษ และไม่ตัดแถวกลางบรรทัด
        clonedTarget.querySelectorAll('table').forEach((table) => {
          table.style.width = '100%';
          table.style.tableLayout = 'auto';
          table.style.borderCollapse = 'collapse';
        });

        clonedTarget.querySelectorAll('th, td').forEach((cell) => {
          cell.style.minWidth = '0';
          cell.style.maxWidth = 'none';
          cell.style.whiteSpace = 'normal';
          cell.style.wordBreak = 'break-word';
        });

        clonedTarget.querySelectorAll('tr, .pdf-avoid-break').forEach((row) => {
          row.style.breakInside = 'avoid';
          row.style.pageBreakInside = 'avoid';
        });
      }
    },
    jsPDF: {
      unit: 'mm',
      format: 'a4',
      orientation: isLandscape ? 'landscape' : 'portrait'
    },
    pagebreak: {
      mode: ['avoid-all', 'css', 'legacy']
    }
  };

  const options = {
    ...defaultOptions,
    ...customOptions,
    html2canvas: {
      ...defaultOptions.html2canvas,
      ...(customOptions.html2canvas || {})
    },
    jsPDF: {
      ...defaultOptions.jsPDF,
      ...(customOptions.jsPDF || {})
    }
  };

  try {
    await html2pdf().set(options).from(element).save();
    return true;
  } catch (error) {
    console.error('html2pdf generation error, using fallback:', error);
    const prevTitle = document.title;
    document.title = filename;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 1000);
    return false;
  } finally {
    element.removeAttribute('data-pdf-target');
  }
};
