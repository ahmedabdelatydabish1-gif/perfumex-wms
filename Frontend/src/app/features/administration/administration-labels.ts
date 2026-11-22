const MODULE_LABELS: Record<string, string> = {
  Auth: 'الحسابات وتسجيل الدخول', Company: 'الشركات', Branch: 'الفروع', Warehouse: 'المستودعات',
  User: 'المستخدمون', Role: 'الأدوار', Permission: 'الصلاحيات', Audit: 'سجل التدقيق',
  Item: 'الأصناف', Category: 'الفئات', Brand: 'العلامات التجارية', Supplier: 'الموردون', Customer: 'العملاء',
  ProductCondition: 'حالة المنتج', GiftSet: 'مجموعات الهدايا', Location: 'المواقع', Barcode: 'الباركود',
  Batch: 'الدفعات', Authenticity: 'فحص الأصالة', Receiving: 'الاستلام', QC: 'فحص الجودة',
  Putaway: 'التخزين', Inventory: 'المخزون', Transfer: 'النقل', Decanting: 'التجزئة والتعبئة',
  SalesOrder: 'طلبات البيع', Picking: 'تجهيز الطلبات', Packing: 'التعبئة', Shipping: 'الشحن',
  Return: 'المرتجعات', CycleCount: 'الجرد الدوري', Recall: 'سحب الدفعات', Report: 'التقارير',
  Allocations: 'تخصيص المخزون', Dispatch: 'الإرسال', Exceptions: 'الاستثناءات', Inbound: 'الوارد',
  Kitting: 'تجميع الطلبيات', Packaging: 'مواد التعبئة', Replenishment: 'إعادة التزويد',
  Reservations: 'الحجوزات', SalesOrders: 'طلبات البيع', Serial: 'الأرقام التسلسلية', Shipments: 'الشحنات',
  Tasks: 'المهام', Transfers: 'التحويلات', Waves: 'موجات التجهيز',
  Authentication: 'الحسابات وتسجيل الدخول', Companies: 'الشركات', Branches: 'الفروع', Warehouses: 'المستودعات',
  Users: 'المستخدمون', Roles: 'الأدوار', Permissions: 'الصلاحيات', 'Audit Trail': 'سجل التدقيق',
  Items: 'الأصناف', Categories: 'الفئات', 'Brands': 'العلامات التجارية', 'Quality Control': 'فحص الجودة',
  'Cycle Count': 'الجرد الدوري', 'Batch Recall': 'سحب الدفعات', 'Serial Numbers': 'الأرقام التسلسلية',
  'Barcode Management': 'إدارة الباركود', 'Authenticity Management': 'فحص الأصالة',
  'Sales Orders': 'طلبات البيع', 'Product Conditions': 'حالة المنتج', 'Gift Sets': 'مجموعات الهدايا',
};

const OPERATION_LABELS: Record<string, string> = {
  View: 'عرض', Create: 'إضافة', Edit: 'تعديل', Update: 'تعديل', Delete: 'حذف',
  Submit: 'إرسال', Approve: 'اعتماد', Reject: 'رفض', Execute: 'تنفيذ', Cancel: 'إلغاء',
  Reverse: 'عكس الحركة', Export: 'تصدير', Login: 'تسجيل الدخول', Logout: 'تسجيل الخروج',
  Revoke: 'إلغاء', Read: 'عرض', Search: 'بحث', Assign: 'إسناد', Terminate: 'إنهاء',
};

const ROLE_LABELS: Record<string, string> = {
  SYSTEM_ADMIN: 'مدير النظام', COMPANY_ADMIN: 'مدير الشركة', WAREHOUSE_MANAGER: 'مدير المستودع',
  WAREHOUSE_SUPERVISOR: 'مشرف المستودع', RECEIVING_OPERATOR: 'مسؤول الاستلام', QC_INSPECTOR: 'مفتش الجودة',
  PUTAWAY_OPERATOR: 'مسؤول التخزين', INVENTORY_CONTROLLER: 'مراقب المخزون', PICKER: 'مسؤول تجهيز الطلبات',
  PACKER: 'مسؤول التعبئة', SHIPPING_OPERATOR: 'مسؤول الشحن', SUPPLIER_COORDINATOR: 'منسق الموردين',
  BRAND_MANAGER: 'مدير العلامات التجارية', AUTHENTICITY_REVIEWER: 'مراجع الأصالة',
  DECANTING_OPERATOR: 'مسؤول التجزئة والتعبئة', SAFETY_OFFICER: 'مسؤول السلامة', AUDITOR: 'مراجع',
};

function findLabel(labels: Record<string, string>, value: string): string | undefined {
  const key = Object.keys(labels).find((candidate) => candidate.toLocaleLowerCase() === value.trim().toLocaleLowerCase());
  return key ? labels[key] : undefined;
}

export function arabicModuleLabel(value: string | null | undefined): string {
  if (!value) return 'غير محدد';
  return findLabel(MODULE_LABELS, value) ?? value;
}

export function arabicOperationLabel(value: string | null | undefined): string {
  if (!value) return 'غير محدد';
  const normalized = value.trim();
  return findLabel(OPERATION_LABELS, normalized) ?? normalized;
}

export function arabicRoleLabel(code: string | null | undefined, name: string | null | undefined): string {
  if (code) {
    const label = findLabel(ROLE_LABELS, code);
    if (label) return label;
  }
  return name || 'دور بدون اسم';
}
