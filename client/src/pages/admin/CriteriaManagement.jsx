/**
 * ====================================================================================
 * CriteriaManagement.jsx (หน้าการจัดการเกณฑ์ประเมิน AUN-QA แต่ละปีการศึกษา สำหรับ Admin)
 * ====================================================================================
 * โมดูลสำคัญสำหรับผู้ดูแลระบบตามโครงสร้างของสถาปัตยกรรม (Diagram 3):
 * 1. แสดงรายการเกณฑ์ AUN-QA V4.0 ที่ผูกกับหลักสูตรและปีการศึกษาที่เลือก
 * 2. เพิ่มเกณฑ์ใหม่ กำหนดเลขข้อเกณฑ์ (criteria_no), ชื่อเกณฑ์ (criteria_name), และคำอธิบาย
 * 3. แก้ไขรายละเอียดและสาระสำคัญของเกณฑ์ในแต่ละปีการศึกษา
 * 4. ลบเกณฑ์ออกจากระบบ
 * 5. ฟังก์ชันคัดลอกเกณฑ์ข้ามปีการศึกษา (Clone Criteria) ช่วยอำนวยความสะดวกเมื่อเริ่มปีการศึกษาใหม่
 * ====================================================================================
 */

import React, { useState, useEffect } from 'react';
import api from '../../api/axios'; // Axios instance สำหรับเรียก REST API
import {
  ListOrdered,
  Plus,
  Copy,
  Edit,
  Trash2,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';

const CriteriaManagement = () => {
  // State ข้อมูลตัวกรองหลักสูตรและปีการศึกษา
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState(['2567', '2566']);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedYear, setSelectedYear] = useState('2567');
  const [criteriaList, setCriteriaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // State สำหรับ Modal เพิ่ม/แก้ไขเกณฑ์
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCriteria, setSelectedCriteria] = useState(null);
  const [form, setForm] = useState({
    criteria_no: '',
    criteria_name: '',
    description: '',
    academic_year: '2567'
  });

  // State สำหรับ Modal ดึง/คัดลอกเกณฑ์ข้ามหลักสูตรหรือข้ามปีการศึกษา
  const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);
  const [cloneFromCourse, setCloneFromCourse] = useState('');
  const [cloneToCourse, setCloneToCourse] = useState('');
  const [cloneFromYear, setCloneFromYear] = useState('2567');
  const [cloneToYear, setCloneToYear] = useState('2567');
  const [cloning, setCloning] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    message: '',
    variant: 'primary',
    confirmText: 'ยืนยัน',
    onConfirm: null
  });
  const [confirmLoading, setConfirmLoading] = useState(false);

  // โหลดรายชื่อหลักสูตรและปีการศึกษาทั้งหมดที่มีในระบบ
  const fetchMeta = async () => {
    try {
      const [cRes, yRes] = await Promise.all([
        api.get('/courses'),
        api.get('/criteria/years')
      ]);
      setCourses(cRes.data);
      if (cRes.data.length > 0) setSelectedCourse(cRes.data[0]._id);
      if (yRes.data.length > 0) {
        setYears(yRes.data);
        setSelectedYear(yRes.data[0]);
      }
    } catch (err) {
      console.error('Error fetching meta:', err);
    }
  };

  useEffect(() => {
    fetchMeta();
  }, []);

  // ดึงรายการเกณฑ์ AUN-QA ตามหลักสูตรและปีการศึกษาที่เลือก
  const fetchCriteria = async () => {
    if (!selectedCourse || !selectedYear) return;
    setLoading(true);
    try {
      const res = await api.get(`/criteria?course_id=${selectedCourse}&academic_year=${selectedYear}`);
      setCriteriaList(res.data);
    } catch (err) {
      console.error('Error fetching criteria:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCriteria();
  }, [selectedCourse, selectedYear]);

  // เปิด Modal เพิ่มเกณฑ์ข้อใหม่
  const handleOpenCreate = () => {
    setSelectedCriteria(null);
    setForm({
      criteria_no: '',
      criteria_name: '',
      description: '',
      academic_year: selectedYear
    });
    setIsModalOpen(true);
  };

  // เปิด Modal แก้ไขข้อมูลเกณฑ์ข้อที่มีอยู่แล้ว
  const handleOpenEdit = (crit) => {
    setSelectedCriteria(crit);
    setForm({
      criteria_no: crit.criteria_no,
      criteria_name: crit.criteria_name,
      description: crit.description || '',
      academic_year: crit.academic_year
    });
    setIsModalOpen(true);
  };

  // ส่งข้อมูลฟอร์มเพิ่มหรือแก้ไขเกณฑ์ (เปิดหน้าต่างยืนยันซ้ำก่อนบันทึก)
  const handleSubmit = (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setConfirmState({
      open: true,
      variant: 'primary',
      title: selectedCriteria ? `ยืนยันการแก้ไขเกณฑ์ ${form.criteria_no}` : `ยืนยันการเพิ่มเกณฑ์ ${form.criteria_no}`,
      message: `ต้องการบันทึกข้อเกณฑ์ "${form.criteria_no}: ${form.criteria_name}" สำหรับปีการศึกษา ${form.academic_year} ใช่หรือไม่?\n\nเมื่อยืนยันแล้ว หน้าต่างจะปิดลงและอัปเดตรายการล่าสุดทันที`,
      confirmText: 'ยืนยันบันทึกเกณฑ์',
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          if (selectedCriteria) {
            await api.put(`/criteria/${selectedCriteria._id}`, form);
            setMsg({ type: 'success', text: 'แก้ไขเกณฑ์สำเร็จ' });
          } else {
            await api.post('/criteria', {
              ...form,
              course_id: selectedCourse
            });
            setMsg({ type: 'success', text: 'เพิ่มเกณฑ์ AUN-QA สำเร็จ' });
          }
          setConfirmState(prev => ({ ...prev, open: false }));
          setIsModalOpen(false);
          await fetchCriteria();
        } catch (err) {
          setConfirmState(prev => ({ ...prev, open: false }));
          setMsg({ type: 'error', text: err.response?.data?.message || 'บันทึกเกณฑ์ไม่สำเร็จ' });
        } finally {
          setConfirmLoading(false);
        }
      }
    });
  };

  // ลบเกณฑ์ออกจากระบบ (ใช้ ConfirmModal แทน window.confirm)
  const handleDelete = (crit) => {
    setConfirmState({
      open: true,
      variant: 'danger',
      title: `ยืนยันการลบเกณฑ์ ${crit.criteria_no}`,
      message: `คุณแน่ใจหรือไม่ว่าต้องการลบเกณฑ์ "${crit.criteria_no}: ${crit.criteria_name}" ออกจากระบบ?`,
      confirmText: 'ยืนยันลบเกณฑ์',
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await api.delete(`/criteria/${crit._id}`);
          setConfirmState(prev => ({ ...prev, open: false }));
          setMsg({ type: 'success', text: 'ลบเกณฑ์เรียบร้อยแล้ว' });
          await fetchCriteria();
        } catch (err) {
          setConfirmState(prev => ({ ...prev, open: false }));
          setMsg({ type: 'error', text: err.response?.data?.message || 'ไม่สามารถลบเกณฑ์ได้' });
        } finally {
          setConfirmLoading(false);
        }
      }
    });
  };

  // เปิด Modal ดึง/คัดลอกเกณฑ์ข้ามหลักสูตรหรือข้ามปี
  const handleOpenCloneModal = () => {
    const otherCourse = courses.find(c => c._id !== selectedCourse);
    setCloneFromCourse(otherCourse ? otherCourse._id : selectedCourse);
    setCloneToCourse(selectedCourse);
    setCloneFromYear(selectedYear || years[0] || '2567');
    setCloneToYear(selectedYear || years[0] || '2567');
    setIsCloneModalOpen(true);
  };

  // ดำเนินการคัดลอกเกณฑ์ข้ามหลักสูตร หรือข้ามปีการศึกษา (ยืนยันซ้ำก่อนคัดลอก)
  const handleCloneCriteria = (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    const fromName = courses.find(c => c._id === cloneFromCourse)?.course_name || 'หลักสูตรต้นทาง';
    const toName = courses.find(c => c._id === cloneToCourse)?.course_name || 'หลักสูตรปลายทาง';

    setConfirmState({
      open: true,
      variant: 'primary',
      title: 'ยืนยันการดึง / คัดลอกเกณฑ์',
      message: `ต้องการคัดลอกเกณฑ์จาก "${fromName}" (ปี ${cloneFromYear}) ไปยัง "${toName}" (ปี ${cloneToYear}) ใช่หรือไม่?\n\nเมื่อยืนยันแล้ว หน้าต่างจะปิดลงและโหลดเกณฑ์ล่าสุดมาแสดงทันที`,
      confirmText: 'ยืนยันดึง/คัดลอก',
      onConfirm: async () => {
        setConfirmLoading(true);
        setCloning(true);
        try {
          const res = await api.post('/criteria/clone', {
            from_course_id: cloneFromCourse,
            to_course_id: cloneToCourse,
            from_year: cloneFromYear,
            to_year: cloneToYear
          });
          setMsg({ type: 'success', text: res.data.message });
          setConfirmState(prev => ({ ...prev, open: false }));
          setIsCloneModalOpen(false);
          if (!years.includes(cloneToYear)) {
            setYears([...years, cloneToYear].sort().reverse());
          }
          if (cloneToCourse === selectedCourse && cloneToYear === selectedYear) {
            await fetchCriteria();
          } else {
            setSelectedCourse(cloneToCourse);
            setSelectedYear(cloneToYear);
          }
        } catch (err) {
          setConfirmState(prev => ({ ...prev, open: false }));
          setMsg({ type: 'error', text: err.response?.data?.message || 'คัดลอกเกณฑ์ไม่สำเร็จ' });
        } finally {
          setCloning(false);
          setConfirmLoading(false);
        }
      }
    });
  };

  // นำเข้าเกณฑ์มาตรฐาน AUN-QA V4.0 (53 ข้อ) เข้าสู่หลักสูตรและปีที่เลือก (ยืนยันซ้ำก่อนนำเข้า)
  const handleSeedStandard = () => {
    if (!selectedCourse || !selectedYear) return;
    const courseName = courses.find(c => c._id === selectedCourse)?.course_name || 'หลักสูตรที่เลือก';
    setConfirmState({
      open: true,
      variant: 'success',
      title: 'ยืนยันการนำเข้าเกณฑ์มาตรฐาน 53 ข้อ',
      message: `ต้องการนำเข้าเกณฑ์มาตรฐาน AUN-QA Version 4.0 ทั้ง 8 หมวด (53 ข้อ) เข้าสู่ "${courseName}" ปีการศึกษา ${selectedYear} ใช่หรือไม่?`,
      confirmText: 'ยืนยันนำเข้า 53 ข้อ',
      onConfirm: async () => {
        setConfirmLoading(true);
        setMsg({ type: '', text: '' });
        setSeeding(true);
        try {
          const res = await api.post('/criteria/seed-standard', {
            course_id: selectedCourse,
            academic_year: selectedYear
          });
          setConfirmState(prev => ({ ...prev, open: false }));
          setMsg({ type: 'success', text: res.data.message });
          await fetchCriteria();
        } catch (err) {
          setConfirmState(prev => ({ ...prev, open: false }));
          setMsg({ type: 'error', text: err.response?.data?.message || 'ไม่สามารถนำเข้าเกณฑ์มาตรฐานได้' });
        } finally {
          setSeeding(false);
          setConfirmLoading(false);
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* ==================== ส่วนที่ 1: ส่วนหัวหน้าจอ ตัวกรอง และปุ่มจัดการ ==================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            แก้ไขเกณฑ์ในแต่ละปีการศึกษา (Criteria Management)
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1">
            กำหนดและปรับปรุงหัวข้อเกณฑ์มาตรฐาน AUN-QA Version 4.0 ประจำแต่ละปีการศึกษา
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-4 py-2 border-2 border-slate-300 rounded-xl text-xs font-black bg-white text-slate-900 shadow-xs focus:ring-2 focus:ring-blue-500"
          >
            {years.map(y => (
              <option key={y} value={y}>ปีการศึกษา {y}</option>
            ))}
          </select>

          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-4 py-2 border-2 border-slate-300 rounded-xl text-xs font-black bg-white text-slate-900 shadow-xs focus:ring-2 focus:ring-blue-500 max-w-xs truncate"
          >
            {courses.map(c => (
              <option key={c._id} value={c._id}>
                {c.course_name}{c.status === 'inactive' ? ' (ปิดใช้งาน)' : ''}
              </option>
            ))}
          </select>

          <button
            onClick={handleOpenCloneModal}
            className="px-3.5 py-2 bg-white border-2 border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 transition"
            title="ดึงเกณฑ์จากหลักสูตรอื่น หรือคัดลอกข้ามปีการศึกษา"
          >
            <Copy className="w-4 h-4 text-slate-600 stroke-[2.5]" />
            <span>ดึงจากหลักสูตรอื่น / คัดลอกปี</span>
          </button>

          {criteriaList.length < 53 && (
            <button
              onClick={handleSeedStandard}
              disabled={seeding}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 transition"
              title="นำเข้าเกณฑ์มาตรฐาน AUN-QA Version 4.0 ครบ 8 หมวด (53 ข้อ) เข้าสู่หลักสูตรนี้"
            >
              <ListOrdered className="w-4 h-4 stroke-[2.5]" />
              <span>{seeding ? 'กำลังนำเข้า...' : 'นำเข้าเกณฑ์มาตรฐาน 53 ข้อ'}</span>
            </button>
          )}

          <button
            onClick={handleOpenCreate}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>เพิ่มเกณฑ์</span>
          </button>
        </div>
      </div>

      {/* ข้อความแจ้งเตือนผลการดำเนินงาน */}
      {msg.text && (
        <div
          className={`p-3.5 rounded-xl text-sm font-bold flex items-center gap-2 border-2 ${
            msg.type === 'success'
              ? 'bg-emerald-100 text-emerald-950 border-emerald-500'
              : 'bg-rose-100 text-rose-950 border-rose-500'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-700" /> : <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-700" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* ==================== ส่วนที่ 2: ตารางแสดงรายการเกณฑ์ AUN-QA ทั้งหมด ==================== */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 bg-slate-50 border-b-2 border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <ListOrdered className="w-5 h-5 text-blue-600 stroke-[2.5]" />
            รายการเกณฑ์ AUN-QA Version 4.0 ปีการศึกษา {selectedYear} ({criteriaList.length} ข้อ)
          </h2>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm font-bold text-slate-400">กำลังโหลดเกณฑ์...</div>
        ) : criteriaList.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-bold text-slate-500">
              ยังไม่มีเกณฑ์ AUN-QA ในหลักสูตรและปีการศึกษาที่เลือก ({selectedYear})
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                onClick={handleOpenCloneModal}
                className="px-4 py-2 bg-white border-2 border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-black shadow-xs inline-flex items-center gap-1.5 transition"
              >
                <Copy className="w-4 h-4 text-blue-600 stroke-[2.5]" />
                <span>ดึงเกณฑ์จากหลักสูตรอื่น</span>
              </button>
              <button
                onClick={handleSeedStandard}
                disabled={seeding}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-xs inline-flex items-center gap-1.5 transition"
              >
                <ListOrdered className="w-4 h-4 stroke-[2.5]" />
                <span>นำเข้าเกณฑ์มาตรฐาน AUN-QA 53 ข้อ</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b-2 border-slate-200 text-xs font-black text-slate-700 uppercase">
                  <th className="py-3 px-4 w-24">ข้อเกณฑ์</th>
                  <th className="py-3 px-4">ชื่อเกณฑ์</th>
                  <th className="py-3 px-4">รายละเอียด / สาระสำคัญ</th>
                  <th className="py-3 px-4 text-right w-24">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-100 text-sm">
                {criteriaList.map((crit) => (
                  <tr key={crit._id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4 font-black text-blue-700 whitespace-nowrap">
                      {crit.criteria_no}
                    </td>
                    <td className="py-3.5 px-4 font-black text-slate-900">
                      {crit.criteria_name}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700 leading-relaxed">
                      {crit.description || '-'}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        onClick={() => handleOpenEdit(crit)}
                        title="แก้ไขเกณฑ์"
                        className="p-1.5 text-blue-800 bg-blue-100 hover:bg-blue-200 border border-blue-400 rounded-lg transition"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(crit)}
                        title="ลบเกณฑ์"
                        className="p-1.5 text-rose-800 bg-rose-100 hover:bg-rose-200 border border-rose-400 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================== ส่วนที่ 3: Modal เพิ่ม/แก้ไขเกณฑ์ ==================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-slate-300 w-full max-w-lg p-6 space-y-4">
            <h2 className="text-base font-black text-slate-900">
              {selectedCriteria ? `แก้ไขเกณฑ์: ${selectedCriteria.criteria_no}` : 'เพิ่มเกณฑ์ AUN-QA ใหม่'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-800 mb-1">
                    ข้อเกณฑ์ (เช่น 1.1, 2.1) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น 1.1"
                    value={form.criteria_no}
                    onChange={(e) => setForm({ ...form, criteria_no: e.target.value })}
                    className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-800 mb-1">
                    ปีการศึกษา <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.academic_year}
                    onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                    className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  ชื่อเกณฑ์ (Criteria Name) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ผลการเรียนรู้ที่คาดหวังของหลักสูตร..."
                  value={form.criteria_name}
                  onChange={(e) => setForm({ ...form, criteria_name: e.target.value })}
                  className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  รายละเอียด / สาระสำคัญของเกณฑ์
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="อธิบายตัวชี้วัดหรือข้อกำหนดตามคู่มือ AUN-QA V4.0..."
                  className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-medium"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t-2 border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-300"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-xs"
                >
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== ส่วนที่ 4: Modal ดึงเกณฑ์จากหลักสูตรอื่น / คัดลอกข้ามปี ==================== */}
      {isCloneModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-slate-300 w-full max-w-md p-6 space-y-4">
            <h2 className="text-base font-black text-slate-900">
              ดึงเกณฑ์จากหลักสูตรอื่น / คัดลอกข้ามปี
            </h2>
            <p className="text-xs font-medium text-slate-600">
              เลือกหลักสูตรและปีการศึกษาต้นทาง เพื่อคัดลอกหัวข้อเกณฑ์ไปยังหลักสูตรปลายทางที่ต้องการ
            </p>
            <form onSubmit={handleCloneCriteria} className="space-y-3.5">
              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  หลักสูตรต้นทาง (ดึงเกณฑ์มาจาก)
                </label>
                <select
                  value={cloneFromCourse}
                  onChange={(e) => setCloneFromCourse(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold bg-white"
                >
                  {courses.map(c => (
                    <option key={c._id} value={c._id}>
                      {c.course_name}{c.status === 'inactive' ? ' (ปิดใช้งาน)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  ปีการศึกษาต้นทาง
                </label>
                <select
                  value={cloneFromYear}
                  onChange={(e) => setCloneFromYear(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold bg-white"
                >
                  {years.map(y => (
                    <option key={y} value={y}>ปีการศึกษา {y}</option>
                  ))}
                </select>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <label className="block text-xs font-black text-slate-800 mb-1">
                  หลักสูตรปลายทาง (นำไปใส่ที่)
                </label>
                <select
                  value={cloneToCourse}
                  onChange={(e) => setCloneToCourse(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold bg-white"
                >
                  {courses.map(c => (
                    <option key={c._id} value={c._id}>
                      {c.course_name}{c.status === 'inactive' ? ' (ปิดใช้งาน)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1">
                  ปีการศึกษาปลายทาง
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น 2567, 2568, 2569"
                  value={cloneToYear}
                  onChange={(e) => setCloneToYear(e.target.value)}
                  className="w-full px-3 py-2 border-2 border-slate-300 rounded-xl text-xs font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCloneModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-300"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={cloning}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl text-xs font-black"
                >
                  {cloning ? 'กำลังคัดลอก...' : 'เริ่มดึง / คัดลอกเกณฑ์'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmState.open}
        variant={confirmState.variant}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        loading={confirmLoading}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, open: false }))}
      />
    </div>
  );
};

export default CriteriaManagement;
