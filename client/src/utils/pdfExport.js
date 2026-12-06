import html2pdf from 'html2pdf.js';

/**
 * ==============================================================================
 * ฟังก์ชันดาวน์โหลดรายงานเป็นไฟล์ PDF ลงในเครื่องคอมพิวเตอร์หรือโทรศัพท์มือถือทันที
 * ==============================================================================
 * - ทำงานฝั่ง Client-Side 100% รองรับฟอนต์ไทย Sarabun และ Prompt คมชัด
 * - Inject CSS Override ลงใน Clone DOM ของ html2canvas (เล็งเป้าภายใน .html2pdf__container)
 * - แปลง inline-flex badges เป็น inline-block เพื่อป้องกันบั๊กข้อความหาย/ตกบรรทัดใน html2canvas
 * - แสดงหัว/ท้ายแบบฟอร์มทางการ (.pdf-only) และซ่อนปุ่มโต้ตอบ (.pdf-hide)
 * ==============================================================================
 * @param {HTMLElement|string} target - DOM Element หรือ element ID ที่ต้องการแปลงเป็น PDF
 * @param {string} filename - ชื่อไฟล์ PDF ที่ต้องการ (ไม่ต้องพิมพ์ .pdf)
 * @param {object} customOptions - ตัวเลือกเพิ่มเติม (เช่น { orientation: 'landscape' })
 */
export const downloadElementAsPDF = async (target, filename = 'รายงาน_AUN-QA', customOptions = {}) => {
  const element = typeof target === 'string' ? document.getElementById(target) : target;
  if (!element) {
    console.warn('Target element not found for PDF export, falling back to print');
    window.print();
    return false;
  }

  const isLandscape = customOptions?.jsPDF?.orientation === 'landscape' || customOptions?.orientation === 'landscape';

  element.setAttribute('data-pdf-target', 'true');

  const pdfOverrideCss = `
    .html2pdf__container [data-pdf-target="true"],
    [data-pdf-target="true"].pdf-cloned-root {
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      padding: 6px !important;
      background-color: #FFFFFF !important;
      box-shadow: none !important;
      border: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
      font-family: 'Sarabun', sans-serif !important;
    }
    .html2pdf__container [data-pdf-target="true"] *,
    [data-pdf-target="true"].pdf-cloned-root * {
      font-feature-settings: normal !important;
      box-sizing: border-box !important;
    }
    .html2pdf__container [data-pdf-target="true"] .pdf-only {
      display: block !important;
    }
    .html2pdf__container [data-pdf-target="true"] .pdf-hide,
    .html2pdf__container [data-pdf-target="true"] .no-print {
      display: none !important;
    }
    .html2pdf__container [data-pdf-target="true"] .overflow-hidden,
    .html2pdf__container [data-pdf-target="true"] .overflow-x-auto {
      overflow: visible !important;
    }
    .html2pdf__container [data-pdf-target="true"] table {
      width: 100% !important;
      table-layout: fixed !important;
      border-collapse: collapse !important;
      font-size: 11px !important;
    }
    .html2pdf__container [data-pdf-target="true"] thead {
      display: table-header-group !important;
    }
    .html2pdf__container [data-pdf-target="true"] tr,
    .html2pdf__container [data-pdf-target="true"] .pdf-avoid-break {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .html2pdf__container [data-pdf-target="true"] th,
    .html2pdf__container [data-pdf-target="true"] td {
      min-width: 0 !important;
      max-width: none !important;
      white-space: normal !important;
      word-break: break-word !important;
      overflow-wrap: anywhere !important;
      vertical-align: top !important;
      line-height: 1.45 !important;
      border: 1px solid #CBD5E1 !important;
      padding: 6px 7px !important;
    }
    .html2pdf__container [data-pdf-target="true"] td.text-center {
      vertical-align: middle !important;
    }
    .html2pdf__container [data-pdf-target="true"] th {
      background-color: #F1F5F9 !important;
      color: #0F172A !important;
      font-weight: 800 !important;
      vertical-align: middle !important;
    }
    .html2pdf__container [data-pdf-target="true"] .truncate,
    .html2pdf__container [data-pdf-target="true"] .line-clamp-2,
    .html2pdf__container [data-pdf-target="true"] .whitespace-nowrap {
      white-space: normal !important;
      overflow: visible !important;
      text-overflow: clip !important;
      -webkit-line-clamp: unset !important;
    }
    .html2pdf__container [data-pdf-target="true"] .pdf-badge,
    .html2pdf__container [data-pdf-target="true"] td span.inline-flex,
    .html2pdf__container [data-pdf-target="true"] .pdf-pill {
      display: inline-block !important;
      line-height: 1.35 !important;
      padding: 3px 7px 4px 7px !important;
      vertical-align: middle !important;
      text-align: center !important;
      white-space: normal !important;
      box-shadow: none !important;
      font-size: 10.5px !important;
    }
    .html2pdf__container [data-pdf-target="true"] .pdf-badge-icon {
      display: none !important;
    }
    .html2pdf__container [data-pdf-target="true"] .pdf-badge-text {
      display: inline !important;
      line-height: 1.45 !important;
      white-space: normal !important;
    }
    .html2pdf__container [data-pdf-target="true"] .pdf-comment-box {
      display: block !important;
      padding: 6px 8px 8px 8px !important;
      line-height: 1.55 !important;
    }
  `;

  const defaultOptions = {
    margin: [10, 10, 12, 10], // ขอบกระดาษเป็นมิลลิเมตร (บน, ขวา, ล่าง, ซ้าย)
    filename: `${filename}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      letterRendering: false,
      logging: false,
      backgroundColor: '#FFFFFF',
      onclone: (clonedDoc) => {
        const styleEl = clonedDoc.createElement('style');
        styleEl.id = 'pdf-export-override-style';
        styleEl.textContent = pdfOverrideCss;
        clonedDoc.head.appendChild(styleEl);

        // ปรับ element ที่อยู่ภายใน .html2pdf__container โดยตรง
        const containerTargets = clonedDoc.querySelectorAll('.html2pdf__container [data-pdf-target="true"]');
        containerTargets.forEach((clonedTarget) => {
          clonedTarget.classList.add('pdf-cloned-root');
          clonedTarget.querySelectorAll('.pdf-only').forEach((el) => {
            el.style.setProperty('display', 'block', 'important');
          });
          clonedTarget.querySelectorAll('.pdf-hide, .no-print').forEach((el) => {
            el.style.setProperty('display', 'none', 'important');
          });
          clonedTarget.querySelectorAll('.overflow-hidden, .overflow-x-auto').forEach((el) => {
            el.style.setProperty('overflow', 'visible', 'important');
          });
        });
      }
    },
    jsPDF: {
      unit: 'mm',
      format: 'a4',
      orientation: isLandscape ? 'landscape' : 'portrait'
    },
    pagebreak: {
      mode: ['css', 'legacy']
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
