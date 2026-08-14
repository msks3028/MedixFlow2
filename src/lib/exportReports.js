import * as XLSX from 'xlsx';

/**
 * Builds and downloads an organized multi-sheet Excel workbook from the
 * currently-scoped report data (already filtered by center_id where applicable).
 */
export function downloadReportsExcel({ patients, appointments, invoices, employees }) {
    const wb = XLSX.utils.book_new();

    // Summary sheet
    const totalRevenue = (invoices || []).filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0);
    const summary = [
        { البيان: 'إجمالي المرضى', القيمة: (patients || []).length },
        { البيان: 'إجمالي المواعيد', القيمة: (appointments || []).length },
        { البيان: 'إجمالي الفواتير', القيمة: (invoices || []).length },
        { البيان: 'إجمالي الموظفين', القيمة: (employees || []).length },
        { البيان: 'إجمالي الإيرادات (مدفوع)', القيمة: totalRevenue },
        { البيان: 'متوسط الإيراد لكل زيارة', القيمة: (appointments || []).length ? Math.round(totalRevenue / appointments.length) : 0 },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'ملخص');

    // Patients
    const pRows = (patients || []).map((p) => ({
        'الاسم': p.full_name || '',
        'الهاتف': p.phone || '',
        'الجنس': p.gender === 'female' ? 'أنثى' : 'ذكر',
        'العمر': p.age || '',
        'فصيلة الدم': p.blood_type || '',
        'الحالة': p.status || '',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pRows), 'المرضى');

    // Appointments
    const aRows = (appointments || []).map((a) => ({
        'المريض': a.patient_name || '',
        'الطبيب': a.doctor_name || '',
        'التاريخ': a.appointment_date || '',
        'الوقت': a.appointment_time || '',
        'الحالة': a.status || '',
        'حالة الدفع': a.payment_status || '',
        'المركز': a.center_name || '',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(aRows), 'المواعيد');

    // Invoices
    const iRows = (invoices || []).map((i) => ({
        'رقم الفاتورة': i.invoice_number || '',
        'المريض': i.patient_name || '',
        'الطبيب': i.doctor_name || '',
        'الإجمالي': i.total || 0,
        'طريقة الدفع': i.payment_method || '',
        'الحالة': i.status || '',
        'التاريخ': i.invoice_date || '',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(iRows), 'الفواتير');

    // Employees
    const eRows = (employees || []).map((e) => ({
        'الاسم': e.full_name || '',
        'الوظيفة': e.job_title || '',
        'القسم': e.department || '',
        'الراتب': e.salary || 0,
        'الحالة': e.status || '',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(eRows), 'الموظفون');

    const stamp = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `تقارير-المركز-${stamp}.xlsx`);
}