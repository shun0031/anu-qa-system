/**
 * ==============================================================================
 * ไฟล์: server/utils/emailService.js
 * หน้าที่: บริการส่งอีเมลแจ้งเตือนผ่าน Brevo Transactional Email API (HTTPS)
 * รองรับเหตุการณ์สำคัญในระบบ:
 *  1. อาจารย์ส่งรายงานตรวจ (Submitted) -> แจ้งเตือนผู้รับผิดชอบ AUN-QA
 *  2. กรรมการส่งกลับแก้ไข (Returned)    -> แจ้งเตือนอาจารย์ผู้จัดทำพร้อมเหตุผล
 *  3. กรรมการยืนยันผล (Confirmed)      -> แจ้งเตือนอาจารย์ผู้จัดทำว่าผ่านการยืนยันแล้ว
 * ==============================================================================
 */

const https = require('https');
const User = require('../models/User');
const Role = require('../models/Role');

const APP_URL = process.env.APP_URL || 'https://anu-qa-system.onrender.com';

// ป้องกัน XSS เมื่อแทรกข้อความลงใน HTML อีเมล
const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// ส่งคำขอไปยัง Brevo HTTP API (POST https://api.brevo.com/v3/smtp/email)
const sendBrevoEmail = ({ to, subject, htmlContent }) => {
  return new Promise((resolve) => {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.MAIL_FROM_EMAIL;
    const senderName = process.env.MAIL_FROM_NAME || 'ระบบจัดเก็บข้อมูล AUN-QA V4.0';

    if (!apiKey || !senderEmail) {
      console.warn('[Email] ข้ามการส่งอีเมล: ยังไม่ได้ตั้งค่า BREVO_API_KEY หรือ MAIL_FROM_EMAIL');
      return resolve({ skipped: true, reason: 'missing_config' });
    }

    const recipients = (Array.isArray(to) ? to : [to]).filter(
      (r) => r && typeof r.email === 'string' && /\S+@\S+\.\S+/.test(r.email.trim())
    );

    if (recipients.length === 0) {
      console.warn('[Email] ข้ามการส่งอีเมล: ไม่พบอีเมลปลายทางที่ถูกต้อง');
      return resolve({ skipped: true, reason: 'no_recipients' });
    }

    const payload = JSON.stringify({
      sender: { name: senderName, email: senderEmail.trim() },
      to: recipients.map((r) => ({ email: r.email.trim(), name: r.name || r.email.trim() })),
      subject,
      htmlContent
    });

    const req = https.request(
      {
        hostname: 'api.brevo.com',
        path: '/v3/smtp/email',
        method: 'POST',
        headers: {
          'api-key': apiKey.trim(),
          'content-type': 'application/json',
          'accept': 'application/json',
          'content-length': Buffer.byteLength(payload)
        },
        timeout: 10000
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log(`✅ [Email] ส่งอีเมลสำเร็จ (${subject}) -> ${recipients.map((r) => r.email).join(', ')}`);
            resolve({ sent: true, statusCode: res.statusCode });
          } else {
            console.error(`❌ [Email] Brevo API Error (${res.statusCode}): ${body}`);
            resolve({ sent: false, statusCode: res.statusCode, error: body });
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      console.error('❌ [Email] Brevo API Timeout');
      resolve({ sent: false, error: 'timeout' });
    });

    req.on('error', (err) => {
      console.error('❌ [Email] Request failed:', err.message);
      resolve({ sent: false, error: err.message });
    });

    req.write(payload);
    req.end();
  });
};

// เทมเพลต HTML กลางสำหรับอีเมลแจ้งเตือนภาษาไทย
const buildEmailHtml = ({ badgeText, badgeBg, title, greeting, details, highlightBox, buttonText, buttonUrl }) => {
  const detailsRows = details
    .map(
      (d) => `
      <tr>
        <td style="padding:8px 12px; border-bottom:1px solid #E2E8F0; color:#475569; font-weight:bold; width:140px; vertical-align:top;">${escapeHtml(d.label)}</td>
        <td style="padding:8px 12px; border-bottom:1px solid #E2E8F0; color:#0F172A;">${escapeHtml(d.value)}</td>
      </tr>`
    )
    .join('');

  return `
  <div style="font-family:'Sarabun',Tahoma,Arial,sans-serif; background-color:#F8FAFC; padding:24px; color:#0F172A;">
    <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:16px; overflow:hidden;">
      <div style="background:#1E3A8A; color:#FFFFFF; padding:20px 24px;">
        <div style="font-size:12px; opacity:0.85; font-weight:bold;">ระบบจัดเก็บข้อมูลและหลักฐานอ้างอิง AUN-QA Version 4.0</div>
        <h2 style="margin:6px 0 0 0; font-size:18px;">${escapeHtml(title)}</h2>
      </div>
      <div style="padding:24px;">
        <div style="display:inline-block; padding:4px 12px; border-radius:999px; font-size:12px; font-weight:bold; margin-bottom:14px; ${badgeBg}">
          ${escapeHtml(badgeText)}
        </div>
        <p style="margin:0 0 16px 0; font-size:14px; line-height:1.6;">${escapeHtml(greeting)}</p>

        <table style="width:100%; border-collapse:collapse; font-size:13px; margin-bottom:16px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px;">
          ${detailsRows}
        </table>

        ${highlightBox || ''}

        <div style="margin-top:22px; text-align:center;">
          <a href="${escapeHtml(buttonUrl)}" style="display:inline-block; background:#2563EB; color:#FFFFFF; text-decoration:none; font-weight:bold; font-size:14px; padding:12px 24px; border-radius:10px;">
            ${escapeHtml(buttonText)}
          </a>
        </div>
      </div>
      <div style="background:#F1F5F9; padding:14px 24px; font-size:11px; color:#64748B; text-align:center; border-top:1px solid #E2E8F0;">
        อีเมลฉบับนี้ส่งจากระบบอัตโนมัติ AUN-QA Version 4.0 • กรุณาเข้าสู่ระบบเพื่อดำเนินการต่อ
      </div>
    </div>
  </div>`;
};

// 1. แจ้งเตือนอาจารย์เมื่อกรรมการสั่งส่งกลับแก้ไข หรือ ยืนยันผล
const notifyLecturerReviewResult = async ({ record, action, reviewerName, comment }) => {
  try {
    const creatorId = record?.created_by?.user_id;
    if (!creatorId) return;

    const lecturer = await User.findById(creatorId).select('email full_name status');
    if (!lecturer || !lecturer.email || lecturer.status !== 'active') return;

    const critNo = record?.criteria_id?.criteria_no || '-';
    const critName = record?.criteria_id?.criteria_name || '-';
    const courseName = record?.course_id?.course_name || '-';
    const year = record?.academic_year || '-';

    const isReturned = action === 'returned';
    const subject = isReturned
      ? `[AUN-QA] แจ้งส่งกลับแก้ไขข้อเกณฑ์ ${critNo} (ปีการศึกษา ${year})`
      : `[AUN-QA] ยืนยันผลการประเมินข้อเกณฑ์ ${critNo} เรียบร้อยแล้ว`;

    const highlightBox = comment
      ? `<div style="padding:14px 16px; border-radius:10px; border:1px solid ${isReturned ? '#FDA4AF' : '#86EFAC'}; background:${isReturned ? '#FFF1F2' : '#F0FDF4'}; color:${isReturned ? '#881337' : '#14532D'}; font-size:13px; line-height:1.6;">
          <strong>${isReturned ? 'เหตุผลและสิ่งที่ต้องแก้ไขเพิ่มเติม:' : 'ความเห็นจากผู้ตรวจประเมิน:'}</strong><br/>
          ${escapeHtml(comment).replace(/\n/g, '<br/>')}
        </div>`
      : '';

    const htmlContent = buildEmailHtml({
      badgeText: isReturned ? 'ส่งกลับแก้ไข (Returned)' : 'ยืนยันผลสำเร็จ (Confirmed)',
      badgeBg: isReturned ? 'background:#FFE4E6; color:#9F1239;' : 'background:#DCFCE7; color:#166534;',
      title: isReturned ? 'แจ้งเตือน: รายงาน SAR ถูกส่งกลับเพื่อแก้ไข' : 'แจ้งเตือน: รายงาน SAR ได้รับการยืนยันผลแล้ว',
      greeting: `เรียน ${lecturer.full_name || 'อาจารย์ผู้รับผิดชอบ'}`,
      details: [
        { label: 'ข้อเกณฑ์', value: `${critNo} — ${critName}` },
        { label: 'หลักสูตร', value: courseName },
        { label: 'ปีการศึกษา', value: year },
        { label: 'ผู้ตรวจประเมิน', value: reviewerName || 'ผู้รับผิดชอบ AUN-QA' }
      ],
      highlightBox,
      buttonText: isReturned ? 'เข้าสู่ระบบเพื่อแก้ไขและส่งใหม่' : 'เปิดดูสถานะในระบบ',
      buttonUrl: `${APP_URL}/my-records`
    });

    await sendBrevoEmail({
      to: [{ email: lecturer.email, name: lecturer.full_name }],
      subject,
      htmlContent
    });
  } catch (err) {
    console.error('[Email] notifyLecturerReviewResult error:', err.message);
  }
};

// 2. แจ้งเตือนผู้รับผิดชอบ AUN-QA เมื่ออาจารย์กดส่งตรวจ (Submitted)
const notifyReviewersOnSubmit = async ({ record, lecturerName }) => {
  try {
    const reviewerRole = await Role.findOne({ role_name: 'ผู้รับผิดชอบ AUN-QA' });
    if (!reviewerRole) return;

    const reviewers = await User.find({
      status: 'active',
      $or: [{ role_ids: reviewerRole._id }, { role_id: reviewerRole._id }]
    }).select('email full_name');

    if (!reviewers || reviewers.length === 0) return;

    const critNo = record?.criteria_id?.criteria_no || '-';
    const critName = record?.criteria_id?.criteria_name || '-';
    const courseName = record?.course_id?.course_name || '-';
    const year = record?.academic_year || '-';

    const htmlContent = buildEmailHtml({
      badgeText: 'รอตรวจสอบ (Submitted)',
      badgeBg: 'background:#DBEAFE; color:#1E40AF;',
      title: 'แจ้งเตือน: มีรายงาน SAR ส่งเข้ามาใหม่รอตรวจสอบ',
      greeting: 'เรียน คณะกรรมการผู้รับผิดชอบ AUN-QA',
      details: [
        { label: 'ข้อเกณฑ์', value: `${critNo} — ${critName}` },
        { label: 'หลักสูตร', value: courseName },
        { label: 'ปีการศึกษา', value: year },
        { label: 'ผู้ส่งรายงาน', value: lecturerName || 'อาจารย์' },
        { label: 'จำนวนหลักฐาน', value: `${record?.evidences?.length || 0} รายการ` }
      ],
      highlightBox: record?.description
        ? `<div style="padding:12px 14px; border-radius:10px; border:1px solid #CBD5E1; background:#F8FAFC; color:#334155; font-size:13px; line-height:1.5;">
            <strong>สรุปผลการดำเนินงาน:</strong><br/>
            ${escapeHtml(record.description).slice(0, 350)}${record.description.length > 350 ? '...' : ''}
          </div>`
        : '',
      buttonText: 'เข้าสู่ระบบเพื่อตรวจสอบข้อมูล',
      buttonUrl: `${APP_URL}/reviews`
    });

    await sendBrevoEmail({
      to: reviewers.map((r) => ({ email: r.email, name: r.full_name })),
      subject: `[AUN-QA] มีรายงานข้อเกณฑ์ ${critNo} ส่งเข้ารอตรวจสอบ (ปี ${year})`,
      htmlContent
    });
  } catch (err) {
    console.error('[Email] notifyReviewersOnSubmit error:', err.message);
  }
};

module.exports = {
  sendBrevoEmail,
  notifyLecturerReviewResult,
  notifyReviewersOnSubmit
};
