/**
 * ====================================================================================
 * ReviewList.jsx (หน้าตรวจสอบข้อมูลและยืนยันผลประเมินตนเอง สำหรับผู้รับผิดชอบ AUN-QA)
 * ====================================================================================
 * หน้ารับผิดชอบของกรรมการ/ผู้รับผิดชอบ AUN-QA มีหน้าที่สำคัญตามแผนภาพสถาปัตยกรรม:
 * 1. ตารางแสดงรายการรายงานผลที่อาจารย์ส่งเข้ามาตรวจ (Submitted, Draft, Returned, Confirmed)
 * 2. ตัวกรองค้นหาตามข้อเกณฑ์, ชื่อเกณฑ์ หรือชื่ออาจารย์ผู้รับผิดชอบ
 * 3. ตัวกรองแยกตามสถานะการประเมิน
 * 4. หน้าต่าง Modal ตรวจสอบหลักฐานอ้างอิงแต่ละรายการ (เปิดดูไฟล์/รูปภาพ/ลิงก์)
 * 5. การตัดสินใจของกรรมการ AUN-QA:
 *    - ยืนยันผลการบันทึกข้อมูล (Confirm) -> เปลี่ยนสถานะเป็น 'confirmed'
 *    - ส่งกลับเพื่อให้อาจารย์แก้ไขหลักฐานใหม่ (Return) -> เปลี่ยนสถานะเป็น 'returned' พร้อมบังคับระบุความคิดเห็น
 * 6. บันทึกประวัติการพิจารณาลงใน review_history (Audit Trail)
 * ====================================================================================
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext'; // Hook ข้อมูลผู้ใช้งานที่เข้าสู่ระบบ
import api from '../../api/axios'; // Axios instance สำหรับเรียก REST API
import {
  UserCheck,
  CheckCircle,
  AlertTriangle,
  File,
  Image as ImageIcon,
  Link as LinkIcon,
  Info,
  ExternalLink,
  MessageSquare,
  Search,
  Filter,
  FileDown
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge'; // คอมโพเนนต์ป้ายสถานะ
import ConfirmModal from '../../components/ConfirmModal';
import { downloadElementAsPDF } from '../../utils/pdfExport';
import logoImg from '../../assets/logo.png';

const ReviewList = () => {
  const { user } = useAuth(); // ข้อมูลกรรมการ AUN-QA ปัจจุบัน
  const [records, setRecords] = useState([]); // รายการข้อมูล SAR ทั้งหมดของปีการศึกษา
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all'); // ตัวกรองสถานะ
  const [search, setSearch] = useState(''); // คำค้นหา

  // State สำหรับจัดการรายการที่กำลังเปิดตรวจสอบใน Modal
  const [activeRecord, setActiveRecord] = useState(null);
  const [reviewComment, setReviewComment] = useState('');
  const [processing, setProcessing] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [pageAlert, setPageAlert] = useState({ type: '', text: '' });
  const [pendingReviewAction, setPendingReviewAction] = useState(null); // 'confirmed' | 'returned' | null

  // โหลดรายชื่อหลักสูตรและปีการศึกษาเริ่มต้น
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [cRes, yRes] = await Promise.all([
          api.get('/courses'),
          api.get('/criteria/years')
        ]);
        setCourses(cRes.data || []);
        const availableYears = yRes.data || [];
        const fallbackYear = String(new Date().getFullYear() + 543);
        const yearList = availableYears.length > 0 ? availableYears : [fallbackYear];
        setYears(yearList);
        setSelectedYear(yearList[0]);
      } catch (err) {
        console.error('Failed to load review metadata:', err);
        const fallbackYear = String(new Date().getFullYear() + 543);
        setYears([fallbackYear]);
        setSelectedYear(fallbackYear);
      }
    };
    fetchMeta();
  }, []);

  // ฟังก์ชันดึงข้อมูลรายการ SAR จาก Backend ตามปีการศึกษาและหลักสูตรที่เลือก
  const fetchRecords = async () => {
    if (!selectedYear) return;
    setLoading(true);
    try {
      const params = { academic_year: selectedYear };
      if (selectedCourse) params.course_id = selectedCourse;
      const res = await api.get('/records', { params });
      setRecords(res.data);
    } catch (err) {
      console.error('Failed to load records for review:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [selectedYear, selectedCourse]);

  // เปิดหน้าต่าง Modal เพื่อดูรายละเอียดและตรวจประเมิน
  const handleOpenReview = (record) => {
    setActiveRecord(record);
    setReviewComment(record.review_comment || '');
    setAlertMsg({ type: '', text: '' });
  };

  // เรียกหน้าต่างยืนยันซ้ำก่อนยืนยันผลหรือส่งกลับแก้ไข
  const handleRequestReviewAction = (action) => {
    if (action === 'returned' && (!reviewComment || !reviewComment.trim())) {
      setAlertMsg({ type: 'error', text: 'กรุณากรอกความคิดเห็นและระบุหลักฐานที่ต้องการให้อาจารย์แนบเพิ่มเติม' });
      return;
    }
    setAlertMsg({ type: '', text: '' });
    setPendingReviewAction(action);
  };

  // ดำเนินการยืนยันผล (confirmed) หรือส่งกลับแก้ไข (returned) หลังผู้ใช้ยืนยันแล้ว
  const handleReviewAction = async () => {
    const action = pendingReviewAction;
    if (!action || !activeRecord) return;

    setProcessing(true);
    setAlertMsg({ type: '', text: '' });

    try {
      await api.put(`/records/${activeRecord._id}/review`, {
        action,
        review_comment: reviewComment
      });

      const critNo = activeRecord.criteria_id?.criteria_no || '';
      setPendingReviewAction(null);
      setActiveRecord(null); // ปิดหน้าต่างป๊อปอัปลงอัตโนมัติ
      await fetchRecords(); // ดึงข้อมูลล่าสุดมาแสดงในตารางทันที

      setPageAlert({
        type: 'success',
        text: action === 'confirmed'
          ? `ยืนยันผลการประเมินข้อ ${critNo} เรียบร้อยแล้ว`
          : `ส่งกลับข้อ ${critNo} เพื่อให้อาจารย์แก้ไขหลักฐานใหม่เรียบร้อยแล้ว`
      });
    } catch (err) {
      setPendingReviewAction(null);
      setAlertMsg({ type: 'error', text: err.response?.data?.message || 'เกิดข้อผิดพลาดในการประเมิน' });
    } finally {
      setProcessing(false);
    }
  };

  // กรองรายการข้อมูลตามคำค้นหาและสถานะที่เลือก พร้อมเรียงลำดับตามเลขข้อเกณฑ์ (1.1, 1.2, 2.1...)
  const filteredRecords = records
    .filter(r => {
      const matchStatus = filterStatus === 'all' || r.status === filterStatus;
      const matchSearch =
        !search ||
        r.criteria_id?.criteria_no?.toLowerCase().includes(search.toLowerCase()) ||
        r.criteria_id?.criteria_name?.toLowerCase().includes(search.toLowerCase()) ||
        r.created_by?.full_name?.toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchSearch;
    })
    .sort((a, b) =>
      String(a.criteria_id?.criteria_no || '').localeCompare(
        String(b.criteria_id?.criteria_no || ''),
        undefined,
        { numeric: true }
      )
    );

  // สรุปจำนวนตามสถานะสำหรับหัวแบบฟอร์มรายงาน
  const statusSummary = filteredRecords.reduce(
    (acc, r) => {
      if (r.status === 'confirmed') acc.confirmed++;
      else if (r.status === 'submitted') acc.submitted++;
      else if (r.status === 'returned') acc.returned++;
      else acc.draft++;
      return acc;
    },
    { confirmed: 0, submitted: 0, returned: 0, draft: 0 }
  );

  // วันที่ออกรายงานภาษาไทย (พ.ศ.)
  const currentDateFormatted = (() => {
    const d = new Date();
    const months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear() + 543}`;
  })();

  return (
    <div className="space-y-6">
      {/* ==================== ส่วนที่ 1: ส่วนหัวหน้าจอและตัวกรองค้นหา ==================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            ตรวจสอบข้อมูลและยืนยันสถานะ AUN-QA
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1">
            พิจารณารายงานผลการดำเนินงาน ตรวจสอบหลักฐานอ้างอิง และยืนยันผลตามเกณฑ์
          </p>
        </div>

        {/* กล่องค้นหาและตัวกรองปีการศึกษา หลักสูตร สถานะ */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3.5 py-2 border-2 border-slate-300 rounded-xl text-xs font-black bg-white text-slate-900 shadow-xs focus:ring-2 focus:ring-purple-500 focus:border-purple-600"
          >
            {years.map(y => (
              <option key={y} value={y}>ปีการศึกษา {y}</option>
            ))}
          </select>

          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-3.5 py-2 border-2 border-slate-300 rounded-xl text-xs font-black bg-white text-slate-900 shadow-xs focus:ring-2 focus:ring-purple-500 focus:border-purple-600 max-w-[220px] truncate"
          >
            <option value="">ทุกหลักสูตร</option>
            {courses.map(c => (
              <option key={c._id} value={c._id}>
                {c.course_name}{c.status === 'inactive' ? ' (ปิดใช้งาน)' : ''}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="ค้นหาข้อเกณฑ์ / อาจารย์..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold bg-white text-slate-900 focus:outline-none focus:border-purple-600 w-44 sm:w-52 shadow-xs"
            />
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3.5 py-2 border-2 border-slate-300 rounded-xl text-xs font-black bg-white text-slate-900 shadow-xs focus:ring-2 focus:ring-purple-500 focus:border-purple-600"
          >
            <option value="all">สถานะทั้งหมด</option>
            <option value="submitted">รอตรวจ (Submitted)</option>
            <option value="returned">ส่งกลับแก้ไข (Returned)</option>
            <option value="confirmed">ยืนยันแล้ว (Confirmed)</option>
            <option value="draft">ฉบับร่าง (Draft)</option>
          </select>

          {/* ปุ่มดาวน์โหลดรายการตรวจสอบเป็นไฟล์ PDF ตรงลงเครื่อง */}
          <button
            onClick={async () => {
              setDownloadingPDF(true);
              try {
                await downloadElementAsPDF('review-list-content', `รายงานรายการตรวจประเมิน_AUN-QA_${selectedYear || 'ล่าสุด'}`);
              } finally {
                setDownloadingPDF(false);
              }
            }}
            disabled={downloadingPDF}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 text-white rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 transition hover:scale-102"
            title="คลิกเพื่อดาวน์โหลดไฟล์ PDF ลงเครื่องคอม/มือถือทันที"
          >
            <FileDown className="w-4 h-4 stroke-[2.5]" />
            <span>{downloadingPDF ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลดเป็น PDF'}</span>
          </button>
        </div>
      </div>

      {/* ==================== ส่วนที่ 2: ตารางรายการที่ต้องตรวจสอบ / แบบฟอร์มรายงานผล ==================== */}
      {pageAlert.text && (
        <div
          className={`p-4 rounded-2xl text-sm font-bold flex items-center justify-between gap-2 border-2 ${
            pageAlert.type === 'success'
              ? 'bg-emerald-100 text-emerald-950 border-emerald-500'
              : 'bg-rose-100 text-rose-950 border-rose-500'
          }`}
        >
          <div className="flex items-center gap-2">
            {pageAlert.type === 'success' ? (
              <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-700" />
            ) : (
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-700" />
            )}
            <span>{pageAlert.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageAlert({ type: '', text: '' })}
            className="text-xs font-black px-2 py-1 rounded-lg hover:bg-black/5"
          >
            ปิด
          </button>
        </div>
      )}

      <div id="review-list-content" className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm overflow-hidden">
        {/* หัวแบบฟอร์มรายงานทางการ (แสดงเฉพาะตอนสร้าง PDF / พิมพ์) */}
        <div className="pdf-only px-4 pt-3 pb-3.5 mb-3 border-b-2 border-slate-800 bg-white">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img src={logoImg} alt="โลโก้ระบบ" className="w-12 h-12 object-contain flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold text-purple-700 tracking-wide">
                  แบบฟอร์มรายงานผลการตรวจสอบข้อมูลและหลักฐานอ้างอิง • AUN-QA Version 4.0
                </div>
                <h2 className="text-[15px] font-black text-slate-900 leading-tight mt-0.5">
                  รายงานผลการตรวจประเมินรายงานตนเอง (SAR Review Report)
                </h2>
                <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                  {selectedCourse
                    ? (courses.find(c => c._id === selectedCourse)?.course_name || 'หลักสูตรที่เลือก')
                    : 'ทุกหลักสูตรในระบบ'}{' '}
                  • คณะครุศาสตร์อุตสาหกรรม / วิทยาศาสตร์และเทคโนโลยี
                </p>
              </div>
            </div>
            <div className="text-right text-[11px] font-semibold text-slate-700 flex-shrink-0 pl-3 border-l border-slate-300 leading-relaxed">
              <div>ปีการศึกษา: <strong>{selectedYear || '-'}</strong></div>
              <div>วันที่ออกรายงาน: <strong>{currentDateFormatted}</strong></div>
              <div>จำนวนรายการ: <strong>{filteredRecords.length} รายการ</strong></div>
            </div>
          </div>

          {/* แถบสรุปสถานะในหัวรายงาน PDF */}
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div className="py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-300">
              <div className="text-[10px] font-bold text-emerald-800">ยืนยันผลสำเร็จ</div>
              <div className="text-xs font-black text-emerald-700 mt-0.5">{statusSummary.confirmed} รายการ</div>
            </div>
            <div className="py-1.5 px-2 rounded-lg bg-blue-50 border border-blue-300">
              <div className="text-[10px] font-bold text-blue-800">รอตรวจสอบ</div>
              <div className="text-xs font-black text-blue-700 mt-0.5">{statusSummary.submitted} รายการ</div>
            </div>
            <div className="py-1.5 px-2 rounded-lg bg-rose-50 border border-rose-300">
              <div className="text-[10px] font-bold text-rose-800">ส่งกลับแก้ไข</div>
              <div className="text-xs font-black text-rose-700 mt-0.5">{statusSummary.returned} รายการ</div>
            </div>
            <div className="py-1.5 px-2 rounded-lg bg-amber-50 border border-amber-300">
              <div className="text-[10px] font-bold text-amber-800">ฉบับร่าง</div>
              <div className="text-xs font-black text-amber-700 mt-0.5">{statusSummary.draft} รายการ</div>
            </div>
          </div>
        </div>

        <div className="p-5 bg-slate-50 border-b-2 border-slate-200 flex items-center justify-between pdf-hide">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-purple-600 stroke-[2.5]" />
            <h2 className="text-base font-black text-slate-900">
              รายการที่ต้องตรวจสอบ ({filteredRecords.length} รายการ)
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm font-bold text-slate-400">กำลังโหลดรายการ...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center text-sm font-bold text-slate-400">ไม่พบรายการที่ตรงกับเงื่อนไข</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-200 text-xs font-black text-slate-700 tracking-wide">
                  <th className="py-3 px-2 w-[7%] text-center">ข้อ</th>
                  <th className="py-3 px-3 w-[47%]">ชื่อเกณฑ์และสาระสำคัญ</th>
                  <th className="py-3 px-2.5 w-[16%]">ผู้รายงาน</th>
                  <th className="py-3 px-2 w-[12%] text-center">หลักฐาน</th>
                  <th className="py-3 px-2 w-[18%] text-center">สถานะ</th>
                  <th className="py-3 px-4 w-32 text-right pdf-hide">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-100 text-sm">
                {filteredRecords.map((r) => (
                  <tr key={r._id} className="hover:bg-purple-50/40 transition align-top">
                    <td className="py-3 px-2 font-black text-blue-700 text-center whitespace-nowrap">
                      <span className="pdf-pill inline-block px-2 py-0.5 rounded-lg bg-blue-50 border border-blue-200">
                        {r.criteria_id?.criteria_no}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900 leading-snug">
                        {r.criteria_id?.criteria_name}
                      </div>
                      {r.review_comment && (
                        <div className="pdf-comment-box mt-1.5 text-xs font-semibold text-purple-900 bg-purple-50 border border-purple-200 rounded-lg px-2.5 py-1 leading-relaxed">
                          <strong>ความเห็นกรรมการ:</strong> {r.review_comment}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2.5 font-semibold text-slate-700 text-xs sm:text-sm">
                      {r.created_by?.full_name || '-'}
                    </td>
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      <span className="pdf-pill inline-block px-2 py-0.5 rounded-md text-xs font-black bg-blue-100 text-blue-900 border border-blue-300">
                        {r.evidences?.length || 0} รายการ
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap pdf-hide">
                      <button
                        onClick={() => handleOpenReview(r)}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition"
                      >
                        ตรวจสอบข้อมูล
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ส่วนท้ายแบบฟอร์มสำหรับลงนามรับรอง (แสดงเฉพาะตอนสร้าง PDF) */}
        <div className="pdf-only p-6 pt-8 mt-4 border-t-2 border-slate-200 bg-white pdf-avoid-break">
          <div className="grid grid-cols-2 gap-8 text-center text-xs font-semibold text-slate-800">
            <div>
              <div className="h-12 border-b border-dotted border-slate-400 mb-2 mx-6"></div>
              <div>( .............................................................. )</div>
              <div className="font-bold mt-1">ผู้จัดทำรายงาน / อาจารย์ผู้รับผิดชอบหลักสูตร</div>
              <div className="text-slate-500 mt-0.5">วันที่ ......../......../............</div>
            </div>
            <div>
              <div className="h-12 border-b border-dotted border-slate-400 mb-2 mx-6"></div>
              <div>( .............................................................. )</div>
              <div className="font-bold mt-1">ผู้รับผิดชอบ AUN-QA / ประธานกรรมการตรวจประเมิน</div>
              <div className="text-slate-500 mt-0.5">วันที่ ......../......../............</div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== ส่วนที่ 3: Modal ตรวจสอบหลักฐานและพิจารณาผล ==================== */}
      {activeRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-slate-300 w-full max-w-4xl max-h-[92vh] flex flex-col my-auto overflow-hidden">
            {/* ส่วนหัวของ Modal */}
            <div className="p-6 bg-slate-50 border-b-2 border-slate-200 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-3 py-1 rounded-lg bg-purple-600 text-white font-black text-xs shadow-xs">
                    ข้อเกณฑ์ {activeRecord.criteria_id?.criteria_no}
                  </span>
                  <StatusBadge status={activeRecord.status} size="large" />
                </div>
                <h2 className="text-lg font-black text-slate-900">
                  {activeRecord.criteria_id?.criteria_name}
                </h2>
                <p className="text-xs font-bold text-slate-600 mt-1">
                  รายงานโดย: {activeRecord.created_by?.full_name} • หลักสูตร: {activeRecord.course_id?.course_name}
                </p>
              </div>

              <button
                onClick={() => setActiveRecord(null)}
                className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-200 transition font-black text-lg"
              >
                ✕
              </button>
            </div>

            {/* ส่วนเนื้อหาของ Modal */}
            <div className="p-6 overflow-y-auto space-y-6">
              {alertMsg.text && (
                <div
                  className={`p-4 rounded-xl text-sm font-bold flex items-center gap-2 border-2 ${
                    alertMsg.type === 'success'
                      ? 'bg-emerald-100 text-emerald-950 border-emerald-500'
                      : 'bg-rose-100 text-rose-950 border-rose-500'
                  }`}
                >
                  {alertMsg.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-700" /> : <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-700" />}
                  <span>{alertMsg.text}</span>
                </div>
              )}

              {/* ข้อความรายงานผลการดำเนินงานจากอาจารย์ */}
              <div className="bg-slate-50 p-5 rounded-2xl border-2 border-slate-200">
                <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
                  รายงานผลการดำเนินงาน (Description)
                </h3>
                <p className="text-sm font-medium text-slate-900 whitespace-pre-wrap leading-relaxed">
                  {activeRecord.description || 'ไม่มีรายละเอียดผลการดำเนินงาน'}
                </p>
              </div>

              {/* รายการหลักฐานอ้างอิงที่แนบมา ให้กรรมการเปิดตรวจสอบได้ */}
              <div>
                <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-3">
                  หลักฐานอ้างอิงที่แนบ ({activeRecord.evidences?.length || 0} รายการ)
                </h3>

                {activeRecord.evidences?.length > 0 ? (
                  <div className="space-y-2.5">
                    {activeRecord.evidences.map((ev, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-white border-2 border-slate-200 rounded-xl flex items-center justify-between gap-3 text-sm shadow-xs"
                      >
                        <div className="flex items-center gap-3 truncate">
                          {ev.evidence_type === 'file' && <File className="w-5 h-5 text-blue-600 flex-shrink-0 stroke-[2.5]" />}
                          {ev.evidence_type === 'image' && <ImageIcon className="w-5 h-5 text-emerald-600 flex-shrink-0 stroke-[2.5]" />}
                          {ev.evidence_type === 'link' && <LinkIcon className="w-5 h-5 text-purple-600 flex-shrink-0 stroke-[2.5]" />}
                          {ev.evidence_type === 'text' && <Info className="w-5 h-5 text-amber-600 flex-shrink-0 stroke-[2.5]" />}

                          <div className="truncate">
                            <div className="font-black text-slate-900 truncate">
                              {ev.text || ev.url}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              ประเภท: {ev.evidence_type.toUpperCase()} • แนบโดย {ev.uploaded_by?.full_name}
                            </div>
                          </div>
                        </div>

                        {ev.url && (
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-xs font-black shadow-xs transition"
                          >
                            <span>เปิดดูหลักฐาน</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-bold text-rose-700 italic">ข้อเกณฑ์นี้ยังไม่มีการแนบหลักฐานอ้างอิง</p>
                )}
              </div>

              {/* ช่องกรอกความเห็นและข้อเสนอแนะในการประเมิน */}
              <div>
                <label className="block text-sm font-black text-slate-900 mb-1.5">
                  ความเห็นและข้อเสนอแนะของกรรมการ (Review Comment)
                </label>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="ระบุความเห็นการประเมิน หรือระบุสิ่งที่ต้องให้อาจารย์แนบหลักฐานใหม่..."
                  className="w-full p-4 border-2 border-slate-300 rounded-2xl text-sm font-medium text-slate-900 focus:outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-100"
                />
              </div>

              {/* ประวัติการพิจารณาตรวจสอบย้อนหลัง */}
              {activeRecord.review_history?.length > 0 && (
                <div className="pt-2 border-t-2 border-slate-200">
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
                    ประวัติการตรวจสอบย้อนหลัง
                  </h4>
                  <div className="space-y-1.5">
                    {activeRecord.review_history.map((h, i) => (
                      <div key={i} className="text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-700 flex justify-between">
                        <span><strong>[{h.action.toUpperCase()}]</strong> {h.comment}</span>
                        <span className="text-slate-500 font-mono">{new Date(h.reviewed_date).toLocaleString('th-TH')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ส่วนท้าย Modal ปุ่มตัดสินใจยืนยันผล หรือส่งกลับแก้ไข */}
            <div className="p-4 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveRecord(null)}
                className="px-5 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-200 rounded-xl transition border border-slate-300"
              >
                ปิด
              </button>

              <div className="flex items-center gap-3">
                {/* ปุ่มส่งกลับแก้ไข (Returned) สีแดงกุหลาบ */}
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRequestReviewAction('returned')}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl text-xs shadow-md transition flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 stroke-[2.5]" />
                  <span>ส่งกลับให้อาจารย์แก้ไขหลักฐานใหม่</span>
                </button>

                {/* ปุ่มยืนยันผลประเมิน (Confirmed) สีเขียวมรกต */}
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleRequestReviewAction('confirmed')}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow-md transition flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4 stroke-[2.5]" />
                  <span>ยืนยันผลการประเมิน (Confirm)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* หน้าต่างยืนยันซ้ำก่อนยืนยันผลหรือส่งกลับแก้ไข */}
      <ConfirmModal
        isOpen={Boolean(pendingReviewAction)}
        variant={pendingReviewAction === 'confirmed' ? 'success' : 'danger'}
        title={pendingReviewAction === 'confirmed' ? 'ยืนยันผลการประเมินตามเกณฑ์ AUN-QA' : 'ยืนยันการส่งกลับให้อาจารย์แก้ไข'}
        message={
          activeRecord
            ? pendingReviewAction === 'confirmed'
              ? `ต้องการยืนยันผลข้อเกณฑ์ ${activeRecord.criteria_id?.criteria_no} (รายงานโดย ${activeRecord.created_by?.full_name || '-'}) ใช่หรือไม่?\n\nเมื่อยืนยันแล้ว หน้าต่างจะปิดลงและอัปเดตสถานะล่าสุดทันที`
              : `ต้องการส่งกลับข้อเกณฑ์ ${activeRecord.criteria_id?.criteria_no} เพื่อให้อาจารย์แก้ไขหลักฐานตามความเห็นที่ระบุใช่หรือไม่?`
            : ''
        }
        confirmText={pendingReviewAction === 'confirmed' ? 'ยืนยันผลประเมิน' : 'ยืนยันส่งกลับแก้ไข'}
        loading={processing}
        onConfirm={handleReviewAction}
        onCancel={() => setPendingReviewAction(null)}
      />
    </div>
  );
};

export default ReviewList;
