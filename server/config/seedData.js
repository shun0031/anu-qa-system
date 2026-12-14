/**
 * ==============================================================================
 * ไฟล์: server/config/seedData.js
 * หน้าที่: การเตรียมข้อมูลเริ่มต้น (Data Seeding) เข้าสู่ฐานข้อมูล
 * ข้อมูลที่ถูกสร้างเมื่อเริ่มระบบครั้งแรก:
 *  1. สาขาวิชา: "สาขาเทคโนโลยีคอมพิวเตอร์" (ตามภาพที่ 1)
 *  2. หลักสูตร: "วิทยาศาสตรบัณฑิต สาขาวิชาเทคโนโลยีคอมพิวเตอร์และดิจิทัล"
 *  3. รายการสิทธิ์การใช้งาน (Permissions) ทั้งหมด 12 รายการ
 *  4. บทบาทผู้ใช้ (Roles) ทั้ง 3 บทบาท:
 *     - ผู้ดูแลระบบ (Admin)
 *     - อาจารย์ (Lecturer)
 *     - ผู้รับผิดชอบ AUN-QA (Committee / Reviewer)
 *  5. บัญชีผู้ใช้งานเริ่มต้น 3 บัญชี (admin/admin123, lecturer/lecturer123, reviewer/reviewer123)
 *  6. เกณฑ์ AUN-QA Version 4.0 ครบทั้ง 8 หมวด (17 ข้อย่อย) ปีการศึกษา 2567
 *  7. ตัวอย่างบันทึก AunqaRecord ครบทั้ง 4 สถานะ (confirmed, submitted, returned, draft)
 * ==============================================================================
 */

const bcrypt = require('bcryptjs');
const Department = require('../models/Department');
const Course = require('../models/Course');
const Permission = require('../models/Permission');
const Role = require('../models/Role');
const User = require('../models/User');
const Criteria = require('../models/Criteria');
const AunqaRecord = require('../models/AunqaRecord');
const { restoreDbFromFile, saveDbToFile } = require('../utils/dbStorage');
const { AUNQA_V4_CRITERIA } = require('./aunqaCriteriaV4');

const seedInitialData = async () => {
  try {
    // 1. ตรวจสอบว่ามีไฟล์สำรองบนฮาร์ดดิสก์เพื่อกู้คืนหรือไม่ (สำหรับป้องกันข้อมูลหายเมื่อรันแบบ In-Memory)
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const restored = await restoreDbFromFile();
      if (restored) {
        await Role.updateOne(
          { role_name: 'อาจารย์ในสาขาเทคโนโลยีคอมพิวเตอร์' },
          { $set: { role_name: 'อาจารย์' } }
        );
        console.log('Database restored from disk backup successfully.');
        return;
      }
    }

    // อัปเดตชื่อบทบาทอาจารย์ให้กระชับเป็น "อาจารย์" (Auto-Migration)
    await Role.updateOne(
      { role_name: 'อาจารย์ในสาขาเทคโนโลยีคอมพิวเตอร์' },
      { $set: { role_name: 'อาจารย์' } }
    );

    // ซิงค์บทบาท role_ids ให้กับผู้ใช้งานเดิมที่ยังไม่มี role_ids (Auto-Migration สำหรับ 1 บัญชีหลายสิทธิ์)
    const usersNeedingSync = await User.find({
      $or: [
        { role_ids: { $exists: false } },
        { role_ids: { $size: 0 } },
        { role_ids: null }
      ]
    });
    for (const u of usersNeedingSync) {
      if (u.role_id) {
        u.role_ids = [u.role_id];
        await u.save();
      }
    }

    // ตรวจสอบว่าในฐานข้อมูลมีข้อมูลผู้ใช้อยู่แล้วหรือไม่ หากมีแล้วให้ข้ามการสร้างซ้ำ
    const currentUsers = await User.countDocuments();
    if (currentUsers > 0) {
      console.log('Database already has data. Initial seeding skipped & roles auto-synced.');
      return;
    }

    console.log('Seeding initial data for AUN-QA System...');

    // 1. สร้างสาขาวิชา (Department)
    const dept = await Department.create({
      department_name: 'สาขาเทคโนโลยีคอมพิวเตอร์'
    });

    // 2. สร้างหลักสูตร (Course)
    const course = await Course.create({
      course_name: 'วิทยาศาสตรบัณฑิต สาขาวิชาเทคโนโลยีคอมพิวเตอร์และดิจิทัล',
      department_id: dept._id,
      status: 'active'
    });

    // 3. สร้างสิทธิ์การใช้งานระบบ (Permissions)
    const permissionNames = [
      'view_dashboard',        // ดูภาพรวมระบบ
      'edit_profile',          // แก้ไขข้อมูลส่วนตัว
      'manage_users',          // จัดการผู้ใช้งาน
      'manage_roles',          // กำหนดสิทธิ์ RBAC
      'manage_courses',        // จัดการหลักสูตร
      'manage_criteria',       // แก้ไขเกณฑ์ AUN-QA
      'manage_files',          // ตรวจสอบจัดการไฟล์
      'view_system_logs',      // ดูประวัติการใช้งาน
      'submit_aunqa_record',   // บันทึกและส่ง SAR
      'review_aunqa_record',   // ตรวจรายงาน SAR
      'confirm_aunqa_record',  // ยืนยันผลการประเมิน
      'track_aunqa_progress'   // ติดตามความคืบหน้ารายเกณฑ์
    ];

    const permissions = await Permission.insertMany(
      permissionNames.map(name => ({ permission_name: name }))
    );
    const permMap = permissions.reduce((acc, p) => {
      acc[p.permission_name] = p._id;
      return acc;
    }, {});

    // 4. สร้างบทบาทผู้ใช้ (Roles) พร้อมผูกรายการสิทธิ์ตามภาพที่ 1 และ 3
    const adminRole = await Role.create({
      role_name: 'ผู้ดูแลระบบ',
      permission_ids: permissions.map(p => p._id) // แอดมินได้ทุกสิทธิ์
    });

    const lecturerRole = await Role.create({
      role_name: 'อาจารย์',
      permission_ids: [
        permMap['view_dashboard'],
        permMap['edit_profile'],
        permMap['submit_aunqa_record']
      ]
    });

    const reviewerRole = await Role.create({
      role_name: 'ผู้รับผิดชอบ AUN-QA',
      permission_ids: [
        permMap['view_dashboard'],
        permMap['edit_profile'],
        permMap['review_aunqa_record'],
        permMap['confirm_aunqa_record'],
        permMap['track_aunqa_progress']
      ]
    });

    // 5. สร้างรหัสผ่านที่เข้ารหัสด้วย bcrypt
    const salt = await bcrypt.genSalt(10);
    const adminPass = await bcrypt.hash('admin123', salt);
    const lecturerPass = await bcrypt.hash('lecturer123', salt);
    const reviewerPass = await bcrypt.hash('reviewer123', salt);

    // สร้างบัญชีผู้ใช้งาน 3 บทบาท
    const adminUser = await User.create({
      username: 'admin',
      password_hash: adminPass,
      full_name: 'ผู้ดูแลระบบสูงสุด',
      email: 'admin@university.ac.th',
      phone: '081-111-2222',
      line_id: 'admin_aunqa',
      role_id: adminRole._id,
      role_ids: [adminRole._id],
      department_id: dept._id,
      status: 'active'
    });

    const lecturerUser = await User.create({
      username: 'lecturer',
      password_hash: lecturerPass,
      full_name: 'อาจารย์ ดร.สมชาย ใจดี',
      email: 'somchai.j@university.ac.th',
      phone: '089-333-4444',
      line_id: 'somchai_tech',
      role_id: lecturerRole._id,
      role_ids: [lecturerRole._id],
      department_id: dept._id,
      status: 'active'
    });

    const reviewerUser = await User.create({
      username: 'reviewer',
      password_hash: reviewerPass,
      full_name: 'ผศ.ดร.วิภาดา วิชาการ',
      email: 'wipada.w@university.ac.th',
      phone: '086-555-6666',
      line_id: 'wipada_qa',
      role_id: reviewerRole._id,
      role_ids: [reviewerRole._id],
      department_id: dept._id,
      status: 'active'
    });

    // 6. สร้างเกณฑ์ AUN-QA Version 4.0 ครบทั้ง 8 หมวด (53 หัวข้อย่อย)
    const currentYear = '2567';
    const createdCriteria = await Criteria.insertMany(
      AUNQA_V4_CRITERIA.map(item => ({
        course_id: course._id,
        academic_year: currentYear,
        criteria_no: item.criteria_no,
        criteria_name: item.criteria_name,
        description: item.description
      }))
    );

    const findCritId = (no) => createdCriteria.find(c => c.criteria_no === no)?._id;

    // 7. สร้างตัวอย่างบันทึก AunqaRecord ในแต่ละสถานะ (Confirmed, Submitted, Returned, Draft)
    // ตัวอย่างที่ 1: สถานะ confirmed (ยืนยันแล้ว มีหลักฐานครบ)
    await AunqaRecord.create({
      criteria_id: findCritId('1.1'),
      course_id: course._id,
      academic_year: currentYear,
      description: 'หลักสูตรได้ดำเนินการทบทวน ELOs ร่วมกับคณะกรรมการบริหารหลักสูตรและผู้ทรงคุณวุฒิภายนอก เมื่อวันที่ 15 พฤษภาคม 2567 โดยสอดคล้องกับแผนยุทธศาสตร์คณะวิทยาศาสตร์และเทคโนโลยี และได้เผยแพร่ผ่านเว็บไซต์หลักสูตรและคู่มือนักศึกษาใหม่',
      status: 'confirmed',
      created_by: {
        user_id: lecturerUser._id,
        full_name: lecturerUser.full_name
      },
      review_comment: 'ข้อมูลการทบทวน ELOs และหลักฐานรายงานการประชุมครบถ้วน ชัดเจน ตรงตามเกณฑ์ AUN-QA 1.1 ยืนยันผลการประเมิน',
      reviewed_by: {
        user_id: reviewerUser._id,
        full_name: reviewerUser.full_name
      },
      reviewed_date: new Date(Date.now() - 2 * 86400000),
      confirmed_by: {
        user_id: reviewerUser._id,
        full_name: reviewerUser.full_name
      },
      confirmed_date: new Date(Date.now() - 2 * 86400000),
      review_history: [
        {
          action: 'submitted',
          comment: 'ส่งรายงานผลการดำเนินงานข้อ 1.1 พร้อมแนบรายงานการประชุมและรูปภาพการสัมมนา',
          reviewed_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          reviewed_date: new Date(Date.now() - 4 * 86400000)
        },
        {
          action: 'confirmed',
          comment: 'หลักฐานสมบูรณ์ ครบถ้วนตามเกณฑ์',
          reviewed_by: { user_id: reviewerUser._id, full_name: reviewerUser.full_name },
          reviewed_date: new Date(Date.now() - 2 * 86400000)
        }
      ],
      evidences: [
        {
          evidence_id: 'ev-101',
          evidence_type: 'text',
          text: 'มติที่ประชุมกรรมการหลักสูตร ครั้งที่ 2/2567 เรื่อง การกำหนดรายละเอียดผลลัพธ์การเรียนรู้ระดับหลักสูตร (PLOs/ELOs)',
          uploaded_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          uploaded_date: new Date()
        },
        {
          evidence_id: 'ev-102',
          evidence_type: 'link',
          url: 'https://computerscience.university.ac.th/curriculum/elo-v4',
          text: 'หน้าเว็บเผยแพร่ ELOs สู่สาธารณะและนักศึกษา',
          uploaded_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          uploaded_date: new Date()
        }
      ]
    });

    // ตัวอย่างที่ 2: สถานะ submitted (อาจารย์ส่งแล้ว รอการตรวจ)
    await AunqaRecord.create({
      criteria_id: findCritId('2.1'),
      course_id: course._id,
      academic_year: currentYear,
      description: 'หลักสูตรได้ปรับปรุงเนื้อหารายวิชาหมวดเทคโนโลยี AI, Cloud Computing, และ Web Architecture ให้ทันสมัย มีแผนการศึกษา 4 ปีที่ระบุวิชาบังคับก่อนชัดเจน เพื่อให้นักศึกษาสามารถเรียนรู้ตามลำดับขั้นได้มีประสิทธิภาพ',
      status: 'submitted',
      created_by: {
        user_id: lecturerUser._id,
        full_name: lecturerUser.full_name
      },
      review_history: [
        {
          action: 'submitted',
          comment: 'ส่งรายงานข้อ 2.1 พร้อมแผนการศึกษา มคอ.2 รอคณะกรรมการตรวจสอบ',
          reviewed_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          reviewed_date: new Date(Date.now() - 86400000)
        }
      ],
      evidences: [
        {
          evidence_id: 'ev-201',
          evidence_type: 'text',
          text: 'ตารางวิเคราะห์ความสอดคล้องระหว่างรายวิชาในหลักสูตร (Curriculum Mapping) กับ ELOs 1-5',
          uploaded_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          uploaded_date: new Date()
        }
      ]
    });

    // ตัวอย่างที่ 3: สถานะ returned (กรรมการส่งกลับให้อาจารย์แนบหลักฐานใหม่ ตามภาพที่ 3)
    await AunqaRecord.create({
      criteria_id: findCritId('3.1'),
      course_id: course._id,
      academic_year: currentYear,
      description: 'มีการใช้การจัดการเรียนการสอนแบบ Active Learning ในรายวิชาการพัฒนาเว็บแอปพลิเคชันและวิศวกรรมซอฟต์แวร์ โดยมอบหมายโปรเจกต์จริงให้แก่นักศึกษา',
      status: 'returned',
      created_by: {
        user_id: lecturerUser._id,
        full_name: lecturerUser.full_name
      },
      review_comment: 'ขอให้แนบหลักฐานภาพถ่ายการจัดกิจกรรมการเรียนรู้ หรือไฟล์ มคอ.3 ที่ระบุกิจกรรม Project-based Learning เพิ่มเติม เพื่อความชัดเจนในการประเมิน',
      reviewed_by: {
        user_id: reviewerUser._id,
        full_name: reviewerUser.full_name
      },
      reviewed_date: new Date(Date.now() - 12 * 3600000),
      review_history: [
        {
          action: 'submitted',
          comment: 'ส่งรายงานข้อ 3.1',
          reviewed_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          reviewed_date: new Date(Date.now() - 24 * 3600000)
        },
        {
          action: 'returned',
          comment: 'ขอให้แนบหลักฐานภาพถ่ายการจัดกิจกรรมการเรียนรู้ หรือไฟล์ มคอ.3 ที่ระบุกิจกรรม Project-based Learning เพิ่มเติม เพื่อความชัดเจนในการประเมิน',
          reviewed_by: { user_id: reviewerUser._id, full_name: reviewerUser.full_name },
          reviewed_date: new Date(Date.now() - 12 * 3600000)
        }
      ],
      evidences: [
        {
          evidence_id: 'ev-301',
          evidence_type: 'text',
          text: 'รายชื่อ 5 รายวิชาที่ใช้ Active Learning ประจำภาคการศึกษาที่ 1/2567',
          uploaded_by: { user_id: lecturerUser._id, full_name: lecturerUser.full_name },
          uploaded_date: new Date()
        }
      ]
    });

    // ตัวอย่างที่ 4: สถานะ draft (อาจารย์กำลังร่าง)
    await AunqaRecord.create({
      criteria_id: findCritId('4.1'),
      course_id: course._id,
      academic_year: currentYear,
      description: 'อยู่ระหว่างรวบรวมเกณฑ์การประเมิน (Rubrics) ของรายวิชาโครงงานคอมพิวเตอร์',
      status: 'draft',
      created_by: {
        user_id: lecturerUser._id,
        full_name: lecturerUser.full_name
      },
      evidences: []
    });

    console.log('Seed completed successfully!');
    console.log('Initial accounts created:');
    console.log(' - Admin: admin / admin123');
    console.log(' - Lecturer: lecturer / lecturer123');
    console.log(' - Reviewer: reviewer / reviewer123');

    // บันทึกสถานะเริ่มต้นลงไฟล์ฮาร์ดดิสก์
    await saveDbToFile();
  } catch (err) {
    console.error('Error during data seeding:', err);
  }
};

module.exports = seedInitialData;
